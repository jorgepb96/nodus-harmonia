import test from "node:test";
import assert from "node:assert/strict";
import { MidiHub, parseMidi, type MidiMessage, type MidiSettings } from "../src/engine/midi";

type State = "connected" | "disconnected";
class Port {
  state: State = "connected"; onmidimessage: ((e: { data: Uint8Array; timeStamp: number }) => void) | null = null;
  sent: { bytes: number[]; at?: number }[] = [];
  constructor(readonly id: string, readonly name: string, readonly type: "input" | "output") {}
  manufacturer = "Test";
  send(b: number[], at?: number) { if (this.state !== "connected") throw new Error("InvalidStateError"); this.sent.push({ bytes: [...b], at }); }
}
class Access {
  inputs = new Map<string, Port>(); outputs = new Map<string, Port>(); onstatechange: (() => void) | null = null;
  add(p: Port) { (p.type === "input" ? this.inputs : this.outputs).set(p.id, p); this.onstatechange?.(); return p; }
  unplug(p: Port) { p.state = "disconnected"; this.onstatechange?.(); }
  plug(p: Port) { p.state = "connected"; this.onstatechange?.(); }
}
const AUTO: MidiSettings = { input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1 };
async function setup(settings: Partial<MidiSettings> = {}, ports: Port[] = [new Port("i1", "Piano", "input"), new Port("o1", "Piano", "output")]) {
  const access = new Access(); let now = 1000; const got: MidiMessage[] = [];
  for (const p of ports) access.add(p);
  const hub = new MidiHub(async () => access as unknown as MIDIAccess, () => now);
  hub.onMessage((m) => got.push(m));
  await hub.start({ ...AUTO, ...settings });
  got.length = 0;
  return { access, hub, got, at: (t: number) => { now = t; }, play: (p: Port, bytes: number[], t = now) => p.onmidimessage?.({ data: Uint8Array.from(bytes), timeStamp: t }) };
}

test("Note On, Note Off, silent Note On and pedal are read as they should", () => {
  assert.deepEqual(parseMidi([0x93, 60, 90], 5), { type: "on", midi: 60, vel: 90, time: 5, channel: 4 });
  assert.deepEqual(parseMidi([0x90, 60, 0], 5), { type: "off", midi: 60, time: 5, channel: 1 });
  assert.deepEqual(parseMidi([0x80, 60, 64], 5), { type: "off", midi: 60, time: 5, channel: 1 });
  assert.deepEqual(parseMidi([0xb0, 64, 127], 5), { type: "sustain", down: true, value: 127, time: 5, channel: 1 });
  assert.equal((parseMidi([0xb0, 64, 63], 5) as { down: boolean }).down, false);
  for (const noise of [[0xf8], [0xfe], [0xb0, 1, 40], [0xe0, 0, 64], [0xc0, 5], [], [60, 90], [0xf0, 1, 2, 0xf7]]) assert.equal(parseMidi(noise, 0), null);
});
test("the piano is found by itself, ignoring the system's loopback ports", async () => {
  const { hub } = await setup({}, [new Port("a", "IAC Driver Bus 1", "input"), new Port("b", "Midi Through Port-0", "input"), new Port("c", "Yamaha P-125", "input"), new Port("d", "IAC Driver Bus 1", "output")]);
  assert.equal(hub.inputName, "Yamaha P-125"); assert.equal(hub.canSend, false);
});
test("a network session with nobody behind is never taken for the piano, as happens on an iPhone", async () => {
  const { hub } = await setup({}, [new Port("n", "Red Session 1", "input"), new Port("c", "Digital Keyboard", "input"), new Port("m", "Red Session 1", "output"), new Port("d", "Digital Keyboard", "output")]);
  assert.equal(hub.inputName, "Digital Keyboard"); assert.equal(hub.state().output, "d");
  const alone = await setup({}, [new Port("n", "Network Session 1", "input"), new Port("m", "Network Session 1", "output")]);
  assert.equal(alone.hub.connected, false); assert.equal(alone.hub.canSend, false, "or the app would send it the music and stay silent");
});
test("the piano keeps quiet when only the app is to be heard, and always gets its sound back", async () => {
  const o = new Port("o", "Piano", "output"), { access, hub } = await setup({}, [new Port("i", "Piano", "input"), o]), told = () => { const x = o.sent.filter((s) => s.bytes[1] === 122); o.sent = []; assert.ok(x.length === 0 || (x.length === 16 && new Set(x.map((s) => s.bytes[2])).size === 1 && x.every((s, c) => s.bytes[0] === 0xb0 + c)), "every channel, once"); return x[0]?.bytes[2]; };
  hub.local(true); assert.equal(told(), undefined, "a piano nobody has silenced is left alone");
  hub.local(false); assert.equal(told(), 0); hub.local(false); assert.equal(told(), undefined);
  hub.rest(true); assert.equal(told(), 127, "the app goes away"); hub.rest(false); assert.equal(told(), 0);
  access.unplug(o); access.plug(o); assert.equal(told(), 0, "a piano that has been switched off and on has forgotten");
  hub.configure({ ...AUTO, output: "none" }); assert.equal(told(), 127); hub.configure(AUTO); assert.equal(told(), 0);
  hub.local(true); assert.equal(told(), 127);
});
test("a piano connected later is picked up, and one that comes back too", async () => {
  const { access, hub, got, play } = await setup({}, []);
  assert.equal(hub.connected, false);
  const p = access.add(new Port("x", "Roland", "input")); assert.equal(hub.connected, true);
  play(p, [0x90, 60, 80]); assert.equal(got.at(-1)!.type, "on");
  access.unplug(p); assert.equal(hub.connected, false);
  assert.deepEqual(got.slice(-2).map((m) => m.type), ["off", "sustain"], "the key that was down is released");
  access.plug(p); assert.equal(hub.connected, true); play(p, [0x90, 62, 80]); assert.equal((got.at(-1) as { midi: number }).midi, 62);
});
test("a chosen piano is remembered by name when its id changes, and no other takes its place", async () => {
  const { access, hub } = await setup({ input: "old-id", inputName: "Kawai" }, [new Port("a", "Other", "input")]);
  assert.equal(hub.connected, false);
  access.add(new Port("new-id", "Kawai", "input")); assert.equal(hub.inputName, "Kawai");
});
test("turned off means off", async () => { const { hub } = await setup({ input: "none", output: "none" }); assert.equal(hub.connected, false); assert.equal(hub.canSend, false); });
test("only the chosen channel is heard", async () => {
  const i = new Port("i", "P", "input"), { got, play } = await setup({ inChannel: 3 }, [i]);
  play(i, [0x90, 60, 80]); play(i, [0x92, 61, 80]); assert.deepEqual(got.map((m) => (m as { midi: number }).midi), [61]);
});
test("notes go out on the chosen channel, retriggered cleanly, each with its Note Off", async () => {
  const i = new Port("i", "P", "input"), o = new Port("o", "P", "output"), { hub } = await setup({ outChannel: 5 }, [i, o]);
  o.sent.length = 0;
  hub.noteOn(60, 200); hub.noteOn(60, 50); hub.noteOff(60); hub.noteOff(60);
  assert.deepEqual(o.sent.map((s) => s.bytes), [[0x94, 60, 127], [0x84, 60, 0], [0x94, 60, 50], [0x84, 60, 0]]);
});
test("silence releases every note and the pedal", async () => {
  const o = new Port("o", "P", "output"), { hub } = await setup({}, [o]);
  hub.noteOn(60, 80); hub.noteOn(64, 80); hub.sustain(true); o.sent.length = 0; hub.silence();
  assert.deepEqual(o.sent.map((s) => s.bytes), [[0x80, 60, 0], [0x80, 64, 0], [0xb0, 64, 0], [0xb0, 123, 0]]);
});
test("a piano that sends back what it receives does not play by itself", async () => {
  const i = new Port("i", "P", "input"), o = new Port("o", "P", "output"), { hub, got, play, at } = await setup({}, [i, o]);
  at(2000); hub.noteOn(60, 80); play(i, [0x90, 60, 80], 2012); play(i, [0x80, 60, 0], 2300);
  assert.equal(got.length, 0);
  play(i, [0x90, 60, 70], 2600); assert.equal(got.length, 1, "the same key played by a person counts");
  at(3000); hub.noteOn(62, 80); play(i, [0x90, 64, 80], 3010); assert.equal(got.length, 2, "another key at that moment also counts");
});
test("two quick sends of one note have two echoes, and a third press is somebody playing", async () => {
  const i = new Port("i", "P", "input"), { hub, got, at, play } = await setup({}, [i, new Port("o", "P", "output")]);
  at(2000); hub.noteOn(60, 56); at(2003); hub.noteOn(60, 56); at(2010); play(i, [0x90, 60, 56]); play(i, [0x90, 60, 56]); assert.equal(got.length, 0);
  play(i, [0x90, 60, 56]); assert.equal(got.filter((m) => m.type === "on").length, 1);
});
test("a Note Off without its Note On is ignored", async () => { const i = new Port("i", "P", "input"), { got, play } = await setup({}, [i]); play(i, [0x80, 60, 0]); assert.equal(got.length, 0); });
test("sending to a port that has just gone does not throw", async () => { const o = new Port("o", "P", "output"), { hub } = await setup({}, [o]); o.state = "disconnected"; assert.doesNotThrow(() => { hub.noteOn(60, 80); hub.silence(); }); });
test("permission denied is told, not thrown", async () => {
  const hub = new MidiHub(async () => { throw new Error("denied"); }, () => 0); await hub.start(AUTO);
  assert.equal(hub.state().supported, false); assert.equal(hub.state().error, "denied");
});
test("the round trip is measured when the piano answers, and is null when not", async () => {
  const i = new Port("i", "P", "input"), o = new Port("o", "P", "output"), access = new Access(); access.add(i); access.add(o);
  const hub = new MidiHub(async () => access as unknown as MIDIAccess, () => performance.now()); await hub.start(AUTO);
  assert.equal(await hub.roundTrip(1), null);
  const send = o.send.bind(o); o.send = (b, at) => { send(b, at); if ((b[0] & 0xf0) === 0x90) setTimeout(() => i.onmidimessage?.({ data: Uint8Array.from(b), timeStamp: performance.now() }), 12); };
  const ms = await hub.roundTrip(5); assert.ok(ms !== null && ms >= 10 && ms < 60, String(ms));
});
test("ten thousand random events never leave a key stuck", async () => {
  const i = new Port("i", "P", "input"), { access, got, play } = await setup({}, [i]), down = new Set<number>();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 10000; k++) { const n = 21 + Math.floor(rnd() * 88), x = rnd(); if (x < 0.5) play(i, [0x90, n, 1 + Math.floor(rnd() * 127)]); else if (x < 0.95) play(i, [0x80, n, 0]); else if (x < 0.96) { access.unplug(i); access.plug(i); } else play(i, [Math.floor(rnd() * 256), n, 5]); }
  access.unplug(i);
  for (const m of got) if (m.type === "on") down.add(m.midi); else if (m.type === "off") down.delete(m.midi);
  assert.equal(down.size, 0);
});
