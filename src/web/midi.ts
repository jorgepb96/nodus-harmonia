/** Web MIDI for the app on iPhone and iPad, whose web view has none: the system's MIDI, through ios/Harmonia/Midi.swift. */
type Port = { id: string; name: string; maker: string };
type Ports = { inputs: Port[]; outputs: Port[] };
type Note = [id: string, status: number, a: number, b: number, age: number];
interface In { id: string; name: string; manufacturer: string; state: "connected" | "disconnected"; type: string; onmidimessage: ((e: { data: Uint8Array; timeStamp: number }) => void) | null }
interface Out { id: string; name: string; manufacturer: string; state: "connected" | "disconnected"; type: string; send(data: number[], at?: number): void }
type Post = (message: Record<string, unknown>) => Promise<unknown>;

/** The same shape a browser gives, over a way to ask and to be told. */
export function midiAccess(post: Post, now = () => performance.now()) {
  const inputs = new Map<string, In>(), outputs = new Map<string, Out>(), access = { inputs, outputs, sysexEnabled: false, onstatechange: null as (() => void) | null };
  const keep = <T extends { id: string; state: string }>(have: Map<string, T>, list: Port[], make: (p: Port) => T) => {
    for (const p of have.values()) if (!list.some((x) => x.id === p.id)) { p.state = "disconnected"; have.delete(p.id); }
    for (const p of list) if (!have.has(p.id)) have.set(p.id, make(p));
  };
  const ports = (x: Ports) => {
    keep(inputs, x.inputs, (p) => ({ id: p.id, name: p.name, manufacturer: p.maker, state: "connected", type: "input", onmidimessage: null }) as In);
    keep(outputs, x.outputs, (p) => ({ id: p.id, name: p.name, manufacturer: p.maker, state: "connected", type: "output", send: (data, at) => void post({ do: "send", id: p.id, data: [data[0], data[1] ?? 0, data[2] ?? 0], wait: at === undefined ? 0 : Math.max(0, at - now()) }).catch(() => {}) }) as Out);
    access.onstatechange?.();
  };
  const notes = (list: Note[]) => { const t = now(); for (const [id, status, a, b, age] of list) inputs.get(id)?.onmidimessage?.({ data: new Uint8Array([status, a, b]), timeStamp: t - age }); };
  return { access, ports, notes };
}

type Handlers = { midi?: { postMessage: Post } };
const handler = () => (window as { webkit?: { messageHandlers?: Handlers } }).webkit?.messageHandlers?.midi;
/** Shows the system's list of Bluetooth pianos. */
export const bluetoothPianos = (done: string) => void handler()?.postMessage({ do: "bluetooth", done }).catch(() => {});
/**
 * A piano with a USB cable is also a sound card, and the system sends it everything that sounds.
 * When the person wants to hear this device, it has to be asked for.
 */
export const throughSpeaker = (on: boolean) => void handler()?.postMessage({ do: "speaker", on }).catch(() => {});
/** With a piano on a cable, the app around the page reads a recording aloud and tells when it has ended. False if there is no such piano: then the page plays it. */
export const speakAside = async (path: string, rate: number, volume: number) => { try { return (await handler()?.postMessage({ do: "speak", path, rate, volume })) === true; } catch { return false; } };
/** The name of what is sounding now, as the system gives it, and whether it is a piano on a cable. */
export const wayOut = async () => { try { return (await handler()?.postMessage({ do: "way" })) as { name: string; piano: boolean } | undefined; } catch { return undefined; } };
export const hushAside = () => void handler()?.postMessage({ do: "hush" }).catch(() => {});
let routed = () => {};
/** The sound has changed its way out. */
export const onRoute = (f: () => void) => { routed = f; };
/** While playing a real piano nobody touches the screen, and it must not go dark. */
export const keepAwake = (on: boolean) => void handler()?.postMessage({ do: "awake", on }).catch(() => {});

let look: () => Promise<unknown> = () => Promise.resolve();
/** Asks again which pianos there are, in case the system was late to say so. */
export const lookForPianos = () => look().catch(() => {});

const native = typeof window === "undefined" ? undefined : handler();
if (native) {
  const bridge = midiAccess((m) => native.postMessage(m)); let asked: Promise<unknown> | null = null;
  look = async () => { if (asked) bridge.ports(await native.postMessage({ do: "start" }) as Ports); };
  Object.assign(window, { __midi: { ports: bridge.ports, notes: bridge.notes, route: () => routed() } });
  Object.defineProperty(navigator, "requestMIDIAccess", { configurable: true, value: () => (asked ??= native.postMessage({ do: "start" }).then((x) => { bridge.ports(x as Ports); return bridge.access; }, (e) => { asked = null; throw e; })) });
}
/** Music sounds even with the ringer off; the microphone needs its own kind of session. */
export function audioSession(listening: boolean) { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s && native) s.type = listening ? "play-and-record" : "playback"; }
audioSession(false);
