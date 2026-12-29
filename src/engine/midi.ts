/**
 * MIDI in and out over the Web MIDI API: USB-MIDI, DIN-USB adapters and
 * Bluetooth MIDI all show up here once the operating system knows them.
 */
import { codeOf, type KeyMap, type Strike } from "./keymap.ts";
export interface MidiPortInfo { id: string; name: string; maker: string; connected: boolean }
export interface MidiState { supported: boolean; error: string | null; inputs: MidiPortInfo[]; outputs: MidiPortInfo[]; input: string | null; output: string | null }
export interface MidiSettings {
  /** Remembered port, by name as well as id: the id changes on some systems. "" is automatic, "none" is off. */
  input: string; inputName: string; output: string; outputName: string;
  /** 0 listens to every channel; 1–16 to just one. */
  inChannel: number; outChannel: number;
  /** What the keys of one piano send, when it is not their own number. */
  fix?: { name: string; keys: KeyMap };
}
export type MidiMessage =
  | { type: "on"; midi: number; vel: number; time: number; channel: number }
  | { type: "off"; midi: number; time: number; channel: number }
  | { type: "sustain"; down: boolean; value: number; time: number; channel: number };

/** Reads one channel message. Note On with velocity 0 is a Note Off. */
export function parseMidi(data: ArrayLike<number>, time: number): MidiMessage | null {
  const s = data[0];
  if (s === undefined || s < 0x80 || s >= 0xf0) return null;
  const channel = (s & 15) + 1, a = data[1] & 127, b = (data[2] ?? 0) & 127;
  switch (s & 0xf0) {
    case 0x90: return b ? { type: "on", midi: a, vel: b, time, channel } : { type: "off", midi: a, time, channel };
    case 0x80: return { type: "off", midi: a, time, channel };
    case 0xb0:
      if (a === 64) return { type: "sustain", down: b >= 64, value: b, time, channel };
      return null;
    default: return null;
  }
}

/** Ports of the system with no piano behind: they send back what they receive, or wait for another computer on the network. */
const LOOP = /through|loopback|iac driver|iac bus|virtual raw|\bsession \d+$/i;
const ECHO_MS = 60;
/** Two voices on one key leave together, and with the same force. Two fingers do not. */
const LAYER_MS = 2;

export class MidiHub {
  private access: MIDIAccess | null = null;
  private inPort: MIDIInput | null = null;
  private outPort: MIDIOutput | null = null;
  private settings: MidiSettings = { input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1 };
  /** The keys that are down, by what the piano sent for them. */
  private held = new Map<string, { midi: number; channel: number }>();
  private latest: { midi: number; channel: number; vel: number; time: number }[] = [];
  private strikes = new Set<(s: Strike) => void>();
  /** Each key as the piano sends it, before putting it right. */
  onStrike(f: (s: Strike) => void) { this.strikes.add(f); return () => void this.strikes.delete(f); }
  /** Each note sent whose echo may still come back. */
  private sent = new Map<number, { at: number; vel: number }[]>();
  private sounding = new Set<number>();
  private sustainOut = false;
  /** The piano whose keys have been told not to sound by themselves. */
  private hushed: MIDIOutput | null = null;
  private hush = false; private resting = false;
  private listeners = new Set<(m: MidiMessage) => void>();
  private watchers = new Set<() => void>();
  private error: string | null = null;
  private probe: ((t: number) => void) | null = null;
  constructor(private request: () => Promise<MIDIAccess> = () => navigator.requestMIDIAccess({ sysex: false }), private now = () => performance.now()) {}
  onMessage(f: (m: MidiMessage) => void) { this.listeners.add(f); return () => void this.listeners.delete(f); }
  onState(f: () => void) { this.watchers.add(f); return () => void this.watchers.delete(f); }
  async start(settings: MidiSettings) {
    this.settings = { ...settings };
    try {
      this.access = await this.request();
      this.error = null;
      this.access.onstatechange = () => this.bind();
    } catch (e) { this.error = e instanceof Error ? e.message : String(e); this.access = null; }
    this.bind();
  }
  configure(settings: MidiSettings) { this.settings = { ...settings }; this.bind(); }
  state(): MidiState {
    const list = (m?: { forEach(f: (p: MIDIPort) => void): void }) => {
      const out: MidiPortInfo[] = [];
      m?.forEach((p) => { if (p.state === "connected") out.push({ id: p.id, name: p.name || "MIDI", maker: p.manufacturer || "", connected: true }); });
      return out;
    };
    return { supported: Boolean(this.access), error: this.error, inputs: list(this.access?.inputs), outputs: list(this.access?.outputs), input: this.inPort?.id ?? null, output: this.outPort?.id ?? null };
  }
  get connected() { return Boolean(this.inPort); }
  get canSend() { return Boolean(this.outPort); }
  get inputName() { return this.inPort?.name ?? null; }

  private pick<T extends MIDIPort>(ports: T[], id: string, name: string): T | null {
    if (id === "none") return null;
    const live = ports.filter((p) => p.state === "connected");
    if (id) return live.find((p) => p.id === id) ?? live.find((p) => p.name === name) ?? null;
    return live.find((p) => !LOOP.test(p.name ?? "")) ?? null;
  }
  /** Runs on every plug and unplug: a piano that comes back is picked up by itself. */
  private bind() {
    const ins: MIDIInput[] = [], outs: MIDIOutput[] = [];
    this.access?.inputs.forEach((p) => ins.push(p)); this.access?.outputs.forEach((p) => outs.push(p));
    const i = this.pick(ins, this.settings.input, this.settings.inputName), o = this.pick(outs, this.settings.output, this.settings.outputName);
    if (i !== this.inPort) {
      if (this.inPort) this.inPort.onmidimessage = null;
      this.releaseHeld();
      this.inPort = i;
      if (i) i.onmidimessage = (e) => { if (e.data) this.receive(e.data, e.timeStamp || this.now()); };
    }
    if (o !== this.outPort) {
      if (this.outPort?.state === "connected") this.silence();
      this.outPort = o; this.sounding.clear(); this.sustainOut = false;
    }
    this.tune();
    for (const f of this.watchers) f();
  }
  /** Whether the keys of the piano sound in the piano itself ("Local Control"). When it is quiet, only the app is heard. */
  local(on: boolean) { this.hush = !on; this.tune(); }
  /** While the app is away or closing, the piano gets its own sound back. */
  rest(on: boolean) { this.resting = on; this.tune(); }
  private tune() {
    const o = this.hush && !this.resting ? this.outPort : null, was = this.hushed;
    if (o === was) return; this.hushed = o;
    const tell = (p: MIDIOutput, value: number) => { for (let c = 0; c < 16; c++) try { p.send([0xb0 + c, 122, value]); } catch { return; /* It was unplugged this instant. */ } };
    if (was?.state === "connected") tell(was, 127);
    if (o) tell(o, 0);
  }
  /** The cable went out with keys down: nothing may keep sounding. */
  private releaseHeld() {
    const time = this.now();
    for (const { midi, channel } of this.held.values()) this.emit({ type: "off", midi, time, channel });
    this.held.clear(); this.latest = [];
    this.emit({ type: "sustain", down: false, value: 0, time, channel: 1 });
  }
  private emit(m: MidiMessage) { for (const f of this.listeners) f(m); }
  receive(data: ArrayLike<number>, time: number) {
    const m = parseMidi(data, time);
    if (!m || (this.settings.inChannel && m.channel !== this.settings.inChannel)) return;
    if (m.type === "on") {
      if (this.probe) { this.probe(time); return; }
      // What we have just sent comes back with the same force: that is an echo, not somebody playing.
      const out = this.sent.get(m.midi), k = out?.findIndex((t) => t.vel === m.vel && time - t.at >= -5 && time - t.at < ECHO_MS) ?? -1;
      if (k >= 0) { out!.splice(k, 1); return; }
      // One key with two voices on it is still one key: the voice that arrives second is not another note.
      this.latest = this.latest.filter((x) => Math.abs(time - x.time) <= LAYER_MS);
      if (this.latest.some((x) => x.channel !== m.channel && x.vel === m.vel && (x.midi - m.midi) % 12 === 0)) return;
      this.latest.push({ midi: m.midi, channel: m.channel, vel: m.vel, time });
      for (const f of this.strikes) f({ channel: m.channel, midi: m.midi });
      const code = codeOf(m.channel, m.midi), fix = this.settings.fix; if (fix && fix.name === this.inPort?.name) m.midi = fix.keys[code] ?? m.midi;
      this.held.set(code, { midi: m.midi, channel: m.channel });
    } else if (m.type === "off") {
      const code = codeOf(m.channel, m.midi), was = this.held.get(code); if (!was) return;
      this.held.delete(code); m.midi = was.midi;
    }
    this.emit(m);
  }
  noteOn(midi: number, vel: number, at?: number) {
    if (!this.outPort) return;
    const t = at ?? this.now();
    if (this.sounding.has(midi)) this.send([0x80, midi, 0], t);
    const v = Math.max(1, Math.min(127, Math.round(vel)));
    this.sent.set(midi, [...(this.sent.get(midi) ?? []).filter((x) => t - x.at < ECHO_MS), { at: t, vel: v }]); this.sounding.add(midi);
    this.send([0x90, midi, v], t);
  }
  noteOff(midi: number, at?: number) {
    if (!this.outPort || !this.sounding.has(midi)) return;
    this.sounding.delete(midi); this.send([0x80, midi, 0], at);
  }
  sustain(down: boolean, at?: number) {
    if (!this.outPort || down === this.sustainOut) return;
    this.sustainOut = down; this.send([0xb0, 64, down ? 127 : 0], at);
  }
  /** Releases everything: each note, the pedal, and the controllers that do the same. */
  silence() {
    if (!this.outPort) return;
    for (const m of this.sounding) this.send([0x80, m, 0]);
    this.sounding.clear(); this.sustainOut = false;
    this.send([0xb0, 64, 0]); this.send([0xb0, 123, 0]);
  }
  private send(bytes: number[], at?: number) {
    const o = this.outPort;
    if (!o || o.state !== "connected") return;
    bytes[0] = (bytes[0] & 0xf0) | (Math.max(1, Math.min(16, this.settings.outChannel || 1)) - 1);
    try { if (at !== undefined && at > this.now() + 1) o.send(bytes, at); else o.send(bytes); } catch { /* It was unplugged this instant; the state event follows. */ }
  }
  /** Round trip out and back, for pianos and cables that return what they get. Null when nothing answers. */
  async roundTrip(times = 5): Promise<number | null> {
    if (!this.outPort || !this.inPort) return null;
    const got: number[] = [];
    for (let i = 0; i < times; i++) {
      const t0 = this.now();
      const t = await new Promise<number | null>((ok) => {
        const timer = setTimeout(() => ok(null), 250);
        this.probe = (at) => { clearTimeout(timer); ok(at); };
        this.send([0x90, 60, 1]);
      });
      this.probe = null; this.send([0x80, 60, 0]);
      if (t === null) return null;
      got.push(t - t0);
    }
    got.sort((a, b) => a - b);
    return got[Math.floor(got.length / 2)];
  }
}
