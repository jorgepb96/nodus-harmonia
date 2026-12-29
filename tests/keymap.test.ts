import test from "node:test";
import assert from "node:assert/strict";
import { codeOf, OctaveWatch, readKeys, whitesOf, type Strike } from "../src/engine/keymap";
import { PIANOS } from "../src/engine/fit";
import { MidiHub, type MidiMessage } from "../src/engine/midi";
import { midiAccess } from "../src/web/midi";

type Send = (key: number) => Strike[];
const plain: Send = (midi) => [{ channel: 1, midi }], piano = { id: "-7", name: "Digital Keyboard", maker: "X" };
/** Left of the split goes out on its own channel, or not, some octaves away. */
const split = (at: number, by: number, channel = 3): Send => (k) => [k <= at ? { channel, midi: k + by } : { channel: 1, midi: k }];
const pass = (send: Send, range: readonly [number, number]) => whitesOf(range).map((k) => send(k)[0]);
async function played(send: Send, range: readonly [number, number], keys: Record<string, number>) {
  let t = 1000; const b = midiAccess(async () => {}, () => t), hub = new MidiHub(async () => b.access as unknown as MIDIAccess, () => t), got: MidiMessage[] = [], wrong: number[] = []; hub.onMessage((m) => got.push(m));
  await hub.start({ input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1, fix: { name: piano.name, keys } }); b.ports({ inputs: [piano], outputs: [] });
  for (let k = range[0]; k <= range[1]; k++) { got.length = 0; t += 400; for (const s of send(k)) b.notes([["-7", 0x8f + s.channel, s.midi, 70, 0]]); t += 100; for (const s of send(k)) b.notes([["-7", 0x7f + s.channel, s.midi, 0, 0]]); if (JSON.stringify(got.map((m) => [m.type, "midi" in m ? m.midi : 0])) !== JSON.stringify([["on", k], ["off", k]])) wrong.push(k); }
  return wrong;
}

for (const [size, range] of Object.entries(PIANOS)) test(`keys: a piano of ${size} keys, whatever it sends, ends up with each key in its place`, async () => {
  assert.deepEqual(await played(plain, range, {}), [], "as it comes");
  const ways: [string, Send][] = [["split an octave down", split(54, -12)], ["split an octave up", split(54, 12)], ["split on the same channel", split(54, -12, 1)], ["split at another key", split(59, -12)], ["all an octave down", split(127, -12, 1)], ["transposed", split(127, 2, 1)], ["both parts moved", (k) => [k <= 54 ? { channel: 3, midi: k + 12 } : { channel: 1, midi: k - 12 }]]];
  for (const [name, send] of ways) { const r = readKeys(pass(send, range), range); assert.ok(r.ok, `${name}: ${JSON.stringify(r)}`); assert.deepEqual(await played(send, range, r.map), [], name); }
});
test("keys: the F of an octave that the piano sends an octave lower is that F again", async () => {
  const send = split(54, -12), range = PIANOS[61], r = readKeys(pass(send, range), range); assert.ok(r.ok); assert.equal(r.map[codeOf(3, 41)], 53); assert.ok((await played(send, range, {})).includes(53), "before"); assert.ok(!(await played(send, range, r.map)).includes(53), "after");
});
test("keys: a second voice on the same key is not another note, and an octave played with two fingers is two", async () => {
  assert.deepEqual(await played((k) => [{ channel: 1, midi: k }, { channel: 2, midi: k - 12 }], PIANOS[61], {}), []); assert.deepEqual(await played((k) => [{ channel: 1, midi: k }, { channel: 2, midi: k }], PIANOS[61], {}), []);
  const b = midiAccess(async () => {}, () => 1000), hub = new MidiHub(async () => b.access as unknown as MIDIAccess, () => 1000), on: number[] = []; hub.onMessage((m) => { if (m.type === "on") on.push(m.midi); }); await hub.start({ input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1 }); b.ports({ inputs: [piano], outputs: [] });
  b.notes([["-7", 0x90, 60, 70, 0], ["-7", 0x90, 48, 70, 0], ["-7", 0x92, 36, 64, 0]]); assert.deepEqual(on, [60, 48, 36]);
});
test("keys: what cannot be put right is said, and nothing is made up", () => {
  const range = PIANOS[61], all = pass(plain, range); assert.deepEqual(readKeys(all, range), { ok: true, map: {}, moved: 0 });
  assert.deepEqual(readKeys(all.slice(1), range), { ok: false, why: "count" }); assert.deepEqual(readKeys([...all].reverse(), range), { ok: false, why: "order" }); assert.deepEqual(readKeys(pass(split(54, 12, 1), range), range), { ok: false, why: "same" });
});
test("keys: three right notes in another octave in a row are the piano; one is a slip", () => {
  const w = new OctaveWatch(); assert.equal(w.saw(41, [53]), false); assert.equal(w.saw(53, [53]), false); assert.equal(w.saw(41, [53]), false); assert.equal(w.saw(40, [52]), false); assert.equal(w.saw(38, [50]), true); assert.equal(w.saw(38, [50]), false); w.saw(39, [50]); assert.equal(w.saw(41, [53]), false);
});
