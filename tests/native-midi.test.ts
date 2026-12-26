import assert from "node:assert/strict";
import { test } from "node:test";
import { MidiHub, type MidiMessage } from "../src/engine/midi";
import { midiAccess } from "../src/web/midi";

test("the pianos of an iPhone or iPad arrive as those of a browser do", async () => {
  let t = 1000; const sent: Record<string, unknown>[] = [], got: MidiMessage[] = [], piano = { id: "-7", name: "Digital Keyboard", maker: "X" }, b = midiAccess(async (m) => { sent.push(m); }, () => t);
  const hub = new MidiHub(async () => b.access as unknown as MIDIAccess, () => t); hub.onMessage((m) => got.push(m));
  await hub.start({ input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1 }); assert.equal(hub.connected, false);
  b.ports({ inputs: [piano], outputs: [piano] }); assert.equal(hub.inputName, "Digital Keyboard"); assert.ok(hub.canSend);
  b.notes([["-7", 0x90, 60, 80, 4], ["-7", 0x90, 60, 0, 1], ["9", 0x90, 61, 80, 0]]); assert.deepEqual(got.filter((m) => m.type !== "sustain"), [{ type: "on", midi: 60, vel: 80, time: 996, channel: 1 }, { type: "off", midi: 60, time: 999, channel: 1 }]);
  sent.length = 0; hub.noteOn(64, 90); hub.noteOff(64, t + 250); assert.deepEqual(sent, [{ do: "send", id: "-7", data: [0x90, 64, 90], wait: 0 }, { do: "send", id: "-7", data: [0x80, 64, 0], wait: 250 }]);
  t = 2000; b.notes([["-7", 0x90, 62, 80, 0]]); b.ports({ inputs: [], outputs: [] }); assert.equal(hub.connected, false); assert.deepEqual(got.filter((m) => m.type === "off").map((m) => m.midi), [60, 62], "nothing keeps sounding when the cable goes out");
  b.ports({ inputs: [piano], outputs: [piano] }); assert.ok(hub.connected, "and it is picked up again by itself");
});
