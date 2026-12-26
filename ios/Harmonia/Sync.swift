import CryptoKit
import Foundation
import Network
import UIKit
import WebKit

/// The phone's half of joining data with a computer on the same network: finds it, links with it and carries the messages, encrypted.
/// What is joined, and how, is decided by the page; the keys never leave the keychain.
@MainActor
final class SyncBridge: NSObject, WKScriptMessageHandlerWithReply {
  static let name = "sync"
  weak var view: WKWebView?
  private var browser: NWBrowser?
  private var found: [String: NWEndpoint] = [:]
  private var waiting: [String: Wire] = [:]
  private var pending: (wire: Wire, key: SymmetricKey, account: String)?

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
    guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == Files.scheme, let x = message.body as? [String: Any], let action = x["do"] as? String else { return (nil, "odd") }
    let text = { (key: String) in x[key] as? String ?? "" }
    do {
      switch action {
      case "name": return (UIDevice.current.name, nil)
      case "look": look(); return (true, nil)
      case "pair": return (try await pair(id: text("id"), device: text("device"), profile: text("profile")), nil)
      case "confirm": return (try await confirm(x["ok"] as? Bool == true), nil)
      case "send": return (try await send(id: text("id"), device: text("device"), profile: text("profile"), body: text("body")), nil)
      case "wait": return (try await wait(id: text("id"), device: text("device"), profile: text("profile")), nil)
      case "forget": Keychain.remove("\(text("profile"))|\(text("id"))"); return (true, nil)
      case "give": return (try await give(text("name"), text("data")), nil)
      default: return (nil, "odd")
      }
    } catch let error as SyncError { return (nil, error.rawValue) } catch { return (nil, "network") }
  }

  /// Hands a file to the system, which asks where it should go.
  private func give(_ name: String, _ data: String) async throws -> Bool {
    guard let bytes = Data(base64Encoded: data), let over = view?.window?.rootViewController else { throw SyncError.odd }
    let file = FileManager.default.temporaryDirectory.appendingPathComponent((name as NSString).lastPathComponent)
    try bytes.write(to: file, options: .atomic)
    let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
    sheet.popoverPresentationController?.sourceView = view
    sheet.popoverPresentationController?.sourceRect = CGRect(x: view!.bounds.midX, y: view!.bounds.midY, width: 1, height: 1)
    sheet.popoverPresentationController?.permittedArrowDirections = []
    return await withCheckedContinuation { k in
      sheet.completionWithItemsHandler = { _, done, _, _ in try? FileManager.default.removeItem(at: file); k.resume(returning: done) }
      over.present(sheet, animated: true)
    }
  }

  /// Looks for computers. Asking again after coming back from the background starts afresh.
  private func look() {
    if let browser, case .ready = browser.state { tell(); return }
    browser?.cancel()
    let b = NWBrowser(for: .bonjourWithTXTRecord(type: "_nodusharmonia._tcp", domain: nil), using: .tcp)
    b.browseResultsChangedHandler = { [weak self] results, _ in
      let list = results.compactMap { r -> (String, NWEndpoint)? in
        if case .bonjour(let txt) = r.metadata, let id = txt["id"] { return (id, r.endpoint) }
        return nil
      }
      MainActor.assumeIsolated { self?.found = Dictionary(list, uniquingKeysWith: { a, _ in a }); self?.tell() }
    }
    b.stateUpdateHandler = { [weak self] state in
      if case .waiting = state { MainActor.assumeIsolated { self?.tell(blocked: true) } }
      if case .failed = state { MainActor.assumeIsolated { self?.browser = nil } }
    }
    b.start(queue: .main)
    browser = b
  }

  private func tell(blocked: Bool = false) {
    let list = found.map { id, endpoint -> [String: String] in
      if case .service(let name, _, _, _) = endpoint { return ["id": id, "name": name] }
      return ["id": id, "name": "Harmonia"]
    }
    guard let data = try? JSONSerialization.data(withJSONObject: ["found": list, "blocked": blocked]), let json = String(data: data, encoding: .utf8) else { return }
    view?.evaluateJavaScript("dispatchEvent(new CustomEvent('harmonia-sync', { detail: \(json) }))")
  }

  private func connect(_ id: String) async throws -> Wire {
    if let endpoint = found[id] { return try await Wire(endpoint) }
    guard let endpoint = Self.written(UserDefaults.standard.string(forKey: "sync-at-\(id)") ?? "") else { throw SyncError.away }
    do { return try await Wire(endpoint) } catch { throw SyncError.away }
  }
  /// An address written by hand, for networks where devices cannot find each other: 192.168.1.20:50123
  private static func written(_ text: String) -> NWEndpoint? {
    let parts = text.split(separator: ":")
    guard parts.count == 2, let ip = IPv4Address(String(parts[0])), let number = UInt16(parts[1]), number > 0, let port = NWEndpoint.Port(rawValue: number) else { return nil }
    return .hostPort(host: .ipv4(ip), port: port)
  }

  /// First half: both make their keys and work out the same six figures. The computer sends its own only after we have promised ours.
  private func pair(id asked: String, device: String, profile: String) async throws -> [String: String] {
    pending?.wire.close(); pending = nil
    let byHand = Self.written(asked), wire: Wire
    if let byHand { do { wire = try await Wire(byHand) } catch { throw SyncError.away } } else { wire = try await connect(asked) }
    let mine = Curve25519.KeyAgreement.PrivateKey(), nonce = Data((0..<32).map { _ in UInt8.random(in: .min ... .max) }), key = mine.publicKey.rawRepresentation
    do {
      try await wire.send(json: ["v": 1, "do": "pair", "device": device, "name": UIDevice.current.name, "commit": digest(Data("harmonia-commit-1".utf8), key, nonce).base64EncodedString()])
      let mac = try await wire.ask()
      guard let theirs = Data(base64Encoded: mac["key"] ?? ""), theirs.count == 32, let salt = Data(base64Encoded: mac["nonce"] ?? ""), salt.count == 32, let id = mac["device"], id.count == 16, byHand != nil || id == asked else { throw SyncError.odd }
      try await wire.send(json: ["key": key.base64EncodedString(), "nonce": nonce.base64EncodedString()])
      let secret = try mine.sharedSecretFromKeyAgreement(with: .init(rawRepresentation: theirs)).hkdfDerivedSymmetricKey(using: SHA256.self, salt: salt + nonce, sharedInfo: Data("harmonia-sync-1|\(id)|\(device)".utf8), outputByteCount: 32)
      let number = digest(Data("harmonia-pair-1".utf8), Data(id.utf8), Data(device.utf8), theirs, key, salt, nonce).prefix(4).reduce(UInt32(0)) { $0 << 8 | UInt32($1) } % 1_000_000
      pending = (wire, secret, "\(profile)|\(id)")
      if byHand != nil { UserDefaults.standard.set(asked, forKey: "sync-at-\(id)") }
      return ["id": id, "code": String(format: "%06d", number), "name": mac["name"] ?? "Harmonia"]
    } catch { wire.close(); throw error }
  }

  /// Second half: both have said that the figures match.
  private func confirm(_ ok: Bool) async throws -> Bool {
    guard let p = pending else { throw SyncError.away }
    pending = nil
    defer { p.wire.close() }
    guard ok else { return false }
    try await p.wire.send(seal(Data("yes".utf8), p.key, "pair-phone"))
    let reply = try await p.wire.read(seconds: 200)
    guard let yes = try? open(reply, p.key, "pair-mac"), yes == Data("yes".utf8) else { throw SyncError.refused }
    try Keychain.set(p.key.withUnsafeBytes { Data($0) }, for: p.account)
    return true
  }

  /// Says who we are and proves it. What follows on that line is sealed with `about`.
  private func greet(_ action: String, id: String, device: String, profile: String) async throws -> (wire: Wire, key: SymmetricKey, about: String) {
    guard let saved = Keychain.get("\(profile)|\(id)") else { throw SyncError.unknown }
    let key = SymmetricKey(data: saved), wire = try await connect(id), n = Data((0..<16).map { _ in UInt8.random(in: .min ... .max) }).base64EncodedString()
    do {
      let which = SHA256.hash(data: Data(saved.base64EncodedString().utf8)).map { String(format: "%02x", $0) }.joined().prefix(16)
      try await wire.send(json: ["v": 1, "do": action, "device": device, "which": String(which), "n": n])
      let hello = try await wire.ask()
      guard let theirs = hello["n"] else { throw SyncError.odd }
      let about = "\(n)|\(theirs)"
      try await wire.send(seal(Data("hello".utf8), key, "hello|\(about)"))
      guard try open(await wire.read(), key, "welcome|\(about)") == Data("hello".utf8) else { throw SyncError.odd }
      return (wire, key, about)
    } catch { wire.close(); throw error }
  }

  /// Until the computer has something new. Coming back from the background, the old line is dead: the new one takes its place.
  private func wait(id: String, device: String, profile: String) async throws -> Bool {
    waiting.removeValue(forKey: id)?.close()
    let (wire, key, about) = try await greet("wait", id: id, device: device, profile: profile)
    waiting[id]?.close()
    waiting[id] = wire
    defer { wire.close(); if waiting[id] === wire { waiting[id] = nil } }
    return try open(await wire.read(seconds: 3600), key, "poke|\(about)") == Data("now".utf8)
  }

  private func send(id: String, device: String, profile: String, body: String) async throws -> String {
    let (wire, key, about) = try await greet("sync", id: id, device: device, profile: profile)
    defer { wire.close() }
    try await wire.send(seal(Data(body.utf8), key, "phone|\(about)"))
    guard let text = String(data: try open(await wire.read(seconds: 120), key, "mac|\(about)"), encoding: .utf8) else { throw SyncError.odd }
    return text
  }

  private func seal(_ data: Data, _ key: SymmetricKey, _ about: String) throws -> Data { try AES.GCM.seal(data, using: key, authenticating: Data(about.utf8)).combined! }
  private func open(_ data: Data, _ key: SymmetricKey, _ about: String) throws -> Data { try AES.GCM.open(.init(combined: data), using: key, authenticating: Data(about.utf8)) }
  private func digest(_ parts: Data...) -> Data {
    var h = SHA256()
    for p in parts { withUnsafeBytes(of: UInt32(p.count).bigEndian) { h.update(bufferPointer: $0) }; h.update(data: p) }
    return Data(h.finalize())
  }
}

enum SyncError: String, Error { case away, odd, refused, unknown, version, closed, busy, network }

/// Messages over TCP with their length in front.
final class Wire: Sendable {
  private let link: NWConnection
  init(_ endpoint: NWEndpoint) async throws {
    let tcp = NWProtocolTCP.Options(); tcp.connectionTimeout = 8; tcp.noDelay = true
    let link = NWConnection(to: endpoint, using: NWParameters(tls: nil, tcp: tcp)); self.link = link
    let once = Once()
    try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in
      link.stateUpdateHandler = { state in
        switch state {
        case .ready: once.run { k.resume() }
        case .failed(let e): once.run { k.resume(throwing: e) }
        case .waiting: once.run { link.cancel(); k.resume(throwing: SyncError.network) }
        case .cancelled: once.run { k.resume(throwing: SyncError.network) }
        default: break
        }
      }
      link.start(queue: .main)
    }
  }
  func close() { link.cancel() }
  func send(_ data: Data) async throws {
    let head = withUnsafeBytes(of: UInt32(data.count).bigEndian) { Data($0) }
    try await withCheckedThrowingContinuation { (k: CheckedContinuation<Void, Error>) in link.send(content: head + data, completion: .contentProcessed { e in if let e { k.resume(throwing: e) } else { k.resume() } }) }
  }
  func send(json: [String: Any]) async throws { try await send(JSONSerialization.data(withJSONObject: json)) }
  func read(seconds: Double = 20) async throws -> Data {
    let link = self.link, late = Task { try await Task.sleep(for: .seconds(seconds)); link.cancel() }
    defer { late.cancel() }
    let n = try await take(4).reduce(0) { $0 << 8 | Int($1) }
    guard n <= 256 * 1024 * 1024 else { throw SyncError.odd }
    return n == 0 ? Data() : try await take(n)
  }
  private func take(_ n: Int) async throws -> Data {
    try await withCheckedThrowingContinuation { k in link.receive(minimumIncompleteLength: n, maximumLength: n) { data, _, _, e in if let data, data.count == n { k.resume(returning: data) } else { k.resume(throwing: e ?? SyncError.closed) } } }
  }
  /// A plain answer, or the reason there is none.
  func ask() async throws -> [String: String] {
    guard let x = try JSONSerialization.jsonObject(with: await read()) as? [String: Any] else { throw SyncError.odd }
    if let why = x["error"] as? String { throw SyncError(rawValue: why) ?? .refused }
    return x.compactMapValues { $0 as? String }
  }
}

private final class Once: @unchecked Sendable {
  private var done = false // Only touched from the main queue.
  func run(_ f: () -> Void) { if !done { done = true; f() } }
}

private enum Keychain {
  private static func query(_ account: String) -> [String: Any] { [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "nodus-harmonia-sync", kSecAttrAccount as String: account] }
  static func get(_ account: String) -> Data? {
    var out: CFTypeRef?
    return SecItemCopyMatching(query(account).merging([kSecReturnData as String: true]) { a, _ in a } as CFDictionary, &out) == errSecSuccess ? out as? Data : nil
  }
  static func set(_ data: Data, for account: String) throws {
    remove(account)
    guard SecItemAdd(query(account).merging([kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly]) { a, _ in a } as CFDictionary, nil) == errSecSuccess else { throw SyncError.unknown }
  }
  static func remove(_ account: String) { SecItemDelete(query(account) as CFDictionary) }
}
