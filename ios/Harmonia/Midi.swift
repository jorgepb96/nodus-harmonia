import AVFoundation
import CoreAudioKit
import CoreMIDI
import UIKit
import WebKit

/// Pianos connected over USB or Bluetooth. The page asks for them as it would in a browser that has Web MIDI (see src/web/midi.ts).
@MainActor
final class MidiBridge: NSObject, WKScriptMessageHandlerWithReply, AVAudioPlayerDelegate {
  static let name = "midi"
  weak var view: WKWebView?
  private var client = MIDIClientRef(), input = MIDIPortRef(), output = MIDIPortRef()
  private var joined: Set<MIDIEndpointRef> = []
  private var started = false
  private var player: AVAudioPlayer?, spoken: CheckedContinuation<Bool, Never>?
  /// Which reading is the latest, for one that is cut short before it starts.
  private var turns = 0
  private var speaker = false, forced = false, watching = false

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
    guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == Files.scheme, let x = message.body as? [String: Any], let action = x["do"] as? String else { return (nil, "odd") }
    switch action {
    case "start": return start() ? (ports(), nil) : (nil, "midi")
    case "send":
      if let id = x["id"] as? String, let bytes = x["data"] as? [Int] { send(bytes, to: id, after: x["wait"] as? Double ?? 0) }
      return (true, nil)
    case "speaker": speaker = x["on"] as? Bool == true; watch(); route(); return (true, nil)
    case "speak": return (await speak(x["path"] as? String ?? "", rate: x["rate"] as? Double ?? 1, volume: x["volume"] as? Double ?? 1), nil)
    case "way":
      let ports = AVAudioSession.sharedInstance().currentRoute.outputs
      return (["name": ports.map(\.portName).joined(separator: ", "), "piano": onPiano], nil)
    case "hush": hush(); return (true, nil)
    case "bluetooth": bluetooth(x["done"] as? String ?? "OK"); return (true, nil)
    case "awake": UIApplication.shared.isIdleTimerDisabled = x["on"] as? Bool == true; return (true, nil)
    default: return (nil, "odd")
    }
  }

  private func start() -> Bool {
    if started { join(again: true); return true }
    let changed = MIDIClientCreateWithBlock("Harmonia" as CFString, &client) { @Sendable [weak self] note in
      let kind = note.pointee.messageID
      guard [.msgSetupChanged, .msgObjectAdded, .msgObjectRemoved, .msgPropertyChanged].contains(kind) else { return }
      DispatchQueue.main.async { self?.changed() }
    }
    guard changed == noErr, MIDIOutputPortCreate(client, "out" as CFString, &output) == noErr else { return false }
    let read = MIDIInputPortCreateWithProtocol(client, "in" as CFString, ._1_0, &input) { @Sendable [weak self] list, source in
      // This runs on the system's MIDI thread; the main queue keeps the notes in their order.
      // Which piano it came from travels with its connection. Its number is asked for when the note arrives: the system may give it, or change it, after the piano appears.
      let from = MIDIEndpointRef(truncatingIfNeeded: Int(bitPattern: source))
      var notes: [(bytes: [UInt32], at: MIDITimeStamp)] = []
      for packet in list.unsafeSequence() {
        for word in packet.words() where word >> 28 == 2 { notes.append(([(word >> 16) & 0xff, (word >> 8) & 0xff, word & 0xff], packet.pointee.timeStamp)) }
      }
      guard !notes.isEmpty else { return }
      let got = notes
      DispatchQueue.main.async { self?.arrived(got, from: from) }
    }
    guard read == noErr else { return false }
    #if DEBUG
    VirtualPiano.start(client)
    #endif
    started = true
    join()
    return true
  }

  private func arrived(_ notes: [(bytes: [UInt32], at: MIDITimeStamp)], from endpoint: MIDIEndpointRef) {
    let from = number(endpoint)
    let now = AVAudioTime.seconds(forHostTime: mach_absolute_time())
    let list = notes.map { note in
      let age = note.at == 0 ? 0 : max(0, now - AVAudioTime.seconds(forHostTime: note.at)) * 1000
      return "[\"\(from)\",\(note.bytes[0]),\(note.bytes[1]),\(note.bytes[2]),\(String(format: "%.2f", age))]"
    }
    view?.evaluateJavaScript("window.__midi?.notes([\(list.joined(separator: ","))])")
  }

  private func changed() {
    join()
    if watching { route() }
    guard let data = try? JSONSerialization.data(withJSONObject: ports()), let text = String(data: data, encoding: .utf8) else { return }
    view?.evaluateJavaScript("window.__midi?.ports(\(text))")
  }

  private var sources: [MIDIEndpointRef] { (0..<MIDIGetNumberOfSources()).map(MIDIGetSource).filter(real) }
  private var destinations: [MIDIEndpointRef] { (0..<MIDIGetNumberOfDestinations()).map(MIDIGetDestination).filter(real) }

  /// The system always offers a session for MIDI over the network, first in the list and with nobody at the other end: that is not a piano.
  private func real(_ endpoint: MIDIEndpointRef) -> Bool { endpoint != 0 && text(endpoint, kMIDIPropertyDriverOwner) != "com.apple.AppleMIDINetworkDriver" }

  private func watch() {
    guard !watching else { return }
    watching = true
    let center = NotificationCenter.default
    center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
      MainActor.assumeIsolated { self?.route(); self?.view?.evaluateJavaScript("window.__midi?.route()") }
    }
    for name in [AVAudioSession.mediaServicesWereResetNotification, UIApplication.didBecomeActiveNotification] {
      center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
        let lost = note.name == AVAudioSession.mediaServicesWereResetNotification
        MainActor.assumeIsolated { if lost { self?.forced = false }; self?.route(); if !lost { self?.changed() } }
      }
    }
  }

  /// The words of a name that say whose it is: not those any device could have, which a pair of headphones may have too.
  private func words(_ name: String) -> [String] {
    let common: Set = ["usb", "midi", "audio", "device", "digital", "piano", "keyboard", "port", "interface", "class", "compliant", "adapter", "headphones", "headset", "inc", "ltd", "corp", "corporation", "generic", "the", "and", "output", "input", "out", "in", "session", "bluetooth"]
    return name.lowercased().split { !$0.isLetter && !$0.isNumber }.map(String.init).filter { $0.count > 2 && !common.contains($0) }
  }

  /// Reads a recording aloud from here, with a piano on a cable. What the page plays comes out of a process of WebKit with a sound session of its own,
  /// which this app cannot send to the speaker: only what the app plays itself. Without such a piano it says no, and the page plays it as always.
  private func speak(_ path: String, rate: Double, volume: Double) async -> Bool {
    hush()
    guard forced || onPiano, let file = Files.local(path), let p = try? AVAudioPlayer(contentsOf: file) else { return false }
    turns += 1
    let turn = turns, session = AVAudioSession.sharedInstance()
    if speaker { route() } else { try? session.setCategory(.playback, options: [.mixWithOthers]); try? session.setActive(true) }
    // The change of way takes a moment: until then the first words would still go to the piano.
    if speaker, onPiano {
      for _ in 0..<6 where onPiano { try? await Task.sleep(for: .milliseconds(80)) }
      if onPiano { route() }
    }
    guard turn == turns else { return true }
    p.enableRate = true
    p.rate = Float(min(max(rate, 0.5), 2))
    p.delegate = self
    p.prepareToPlay()
    // Through the piano, a recording is much louder than its own strings at the same volume.
    p.volume = Float(min(max(volume, 0), 1)) * (onPiano ? 0.35 : 1)
    player = p
    return await withCheckedContinuation { k in
      spoken = k
      if !p.play() { finished(false) }
    }
  }
  private func hush() { turns += 1; player?.stop(); finished(true) }
  private func finished(_ ok: Bool) { player = nil; let k = spoken; spoken = nil; k?.resume(returning: ok) }
  nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    let which = ObjectIdentifier(player)
    MainActor.assumeIsolated { if let now = self.player, ObjectIdentifier(now) == which { finished(true) } }
  }

  /// A piano with a USB cable is a sound card too, and iOS sends it everything. Whether the sound is going there now.
  private var onPiano: Bool {
    let session = AVAudioSession.sharedInstance(), pianos = destinations.map { end in Set([kMIDIPropertyDisplayName, kMIDIPropertyName, kMIDIPropertyModel, kMIDIPropertyManufacturer].flatMap { words(text(end, $0)) }) }
    let names = Set(destinations.flatMap { [text($0, kMIDIPropertyDisplayName), text($0, kMIDIPropertyModel)] }).subtracting([""])
    // The two halves of the same piano do not always have the same name, so with a piano there any sound card on the cable is taken for it, unless it says that it goes on the head.
    let ears = ["headphone", "headset", "earphone", "earpod", "airpod", "buds"]
    let isPiano = { [self] (port: AVAudioSessionPortDescription) in [.usbAudio, .lineOut].contains(port.portType) && (!ears.contains { port.portName.lowercased().contains($0) } || names.contains { port.portName.contains($0) || $0.contains(port.portName) } || pianos.contains { !$0.isDisjoint(with: words(port.portName)) }) }
    return !(destinations.isEmpty && sources.isEmpty) && session.currentRoute.outputs.contains(where: isPiano)
  }

  /// Brings what this app plays back to this device's own speaker when the person wants it here; with headphones or any other way out, nothing is touched.
  private func route() {
    let session = AVAudioSession.sharedInstance()
    if speaker, onPiano {
      do {
        if !forced || session.category != .playAndRecord { try session.setCategory(.playAndRecord, options: [.defaultToSpeaker, .mixWithOthers]) }
        try session.setActive(true)
        forced = true
        try session.overrideOutputAudioPort(.speaker)
        // A piano that also brings sound in may hold on to the way out: the microphone of this device and its speaker go together.
        if onPiano, let own = session.availableInputs?.first(where: { $0.portType == .builtInMic }) {
          try session.setPreferredInput(own)
          try session.overrideOutputAudioPort(.speaker)
        }
      } catch { /* It keeps sounding through the piano. */ }
    } else if forced, !speaker || (destinations.isEmpty && sources.isEmpty) { // Not by its inputs: many pianos have none.
      forced = false
      try? session.overrideOutputAudioPort(.none)
      try? session.setPreferredInput(nil)
      try? session.setCategory(.playback, options: [.mixWithOthers])
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
    }
  }

  /// Listens to every piano there is; the page chooses which one counts.
  /// `again` drops every connection and makes it anew, for one that has stopped bringing notes while the piano still seems to be there.
  private func join(again: Bool = false) {
    let now = Set(sources)
    for source in joined where again || !now.contains(source) { MIDIPortDisconnectSource(input, source) }
    if again { joined = [] }
    for source in now.subtracting(joined) { MIDIPortConnectSource(input, source, UnsafeMutableRawPointer(bitPattern: Int(source))) }
    joined = now
  }

  private func number(_ endpoint: MIDIEndpointRef) -> Int32 {
    var id: Int32 = 0
    MIDIObjectGetIntegerProperty(endpoint, kMIDIPropertyUniqueID, &id)
    return id
  }

  private func text(_ endpoint: MIDIEndpointRef, _ key: CFString) -> String {
    var value: Unmanaged<CFString>?
    guard MIDIObjectGetStringProperty(endpoint, key, &value) == noErr, let value else { return "" }
    return value.takeRetainedValue() as String
  }

  private func ports() -> [String: Any] {
    let list = { (all: [MIDIEndpointRef]) in all.map { ["id": "\(self.number($0))", "name": self.text($0, kMIDIPropertyDisplayName), "maker": self.text($0, kMIDIPropertyManufacturer)] } }
    return ["inputs": list(sources), "outputs": list(destinations)]
  }

  private func send(_ bytes: [Int], to id: String, after wait: Double) {
    guard bytes.count == 3, bytes.allSatisfy({ 0...255 ~= $0 }), let to = destinations.first(where: { "\(number($0))" == id }) else { return }
    let word = 0x2000_0000 | UInt32(bytes[0]) << 16 | UInt32(bytes[1]) << 8 | UInt32(bytes[2])
    let at = wait > 0 ? mach_absolute_time() + AVAudioTime.hostTime(forSeconds: min(wait, 10000) / 1000) : 0
    var list = MIDIEventList()
    let packet = MIDIEventListInit(&list, ._1_0)
    _ = MIDIEventListAdd(&list, MemoryLayout<MIDIEventList>.size, packet, at, 1, [word])
    MIDISendEventList(output, to, &list)
  }

  /// The system's own list of Bluetooth pianos, where they are paired.
  private func bluetooth(_ done: String) {
    guard let over = view?.window?.rootViewController else { return }
    let list = CABTMIDICentralViewController()
    list.navigationItem.rightBarButtonItem = UIBarButtonItem(title: done, primaryAction: UIAction { [weak over] _ in over?.dismiss(animated: true) })
    let sheet = UINavigationController(rootViewController: list)
    sheet.modalPresentationStyle = .formSheet
    over.present(sheet, animated: true)
  }
}

#if DEBUG
/// A pretend piano, to check the way in and out in the simulator: `HARMONIA_PIANO=1`. What it is sent comes back an octave higher.
enum VirtualPiano {
  nonisolated(unsafe) private static var source = MIDIEndpointRef()
  nonisolated(unsafe) private static var destination = MIDIEndpointRef()
  static func start(_ client: MIDIClientRef) {
    guard ProcessInfo.processInfo.environment["HARMONIA_PIANO"] != nil else { return }
    MIDISourceCreateWithProtocol(client, "Test Piano" as CFString, ._1_0, &source)
    MIDIDestinationCreateWithProtocol(client, "Test Piano" as CFString, ._1_0, &destination) { @Sendable list, _ in
      for packet in list.unsafeSequence() { for word in packet.words() {
        var back = MIDIEventList()
        let start = MIDIEventListInit(&back, ._1_0)
        _ = MIDIEventListAdd(&back, MemoryLayout<MIDIEventList>.size, start, mach_absolute_time(), 1, [(word >> 16) & 0xf0 == 0xb0 ? word : word + 0x0c00])
        MIDIReceivedEventList(source, &back)
      } }
    }
  }
}
#endif
