import test from "node:test";
import assert from "node:assert/strict";
import { backing, beatsOf, chordsOf, JAMS } from "../src/music/jams";
import { JamPlayer } from "../src/engine/jam";
import { studyXml } from "../src/music/studies";
import { midiFile } from "../src/engine/midifile";
import { pdfOf } from "../src/engine/pdf";
test("every accompaniment holds together in the twelve keys, and leaves the right hand free", () => {
  assert.equal(new Set(JAMS.map((j) => j.id)).size, JAMS.length); for (const l of [1, 2, 3, 4, 5]) assert.equal(JAMS.filter((j) => j.level === l).length, 3);
  for (const j of JAMS) for (let pc = 0; pc < 12; pc++) {
    const c = chordsOf(j, pc), b = backing(j, pc), n = beatsOf(j); assert.equal(c.reduce((s, x) => s + x.beats, 0), n); assert.ok(b.length); assert.equal(new Set(c.map((x) => x.at)).size, c.length);
    for (const x of b) { assert.ok(x.beat >= 0 && x.beat < n, `${j.id} ${pc} ${x.beat}`); assert.ok(x.midi >= 35 && x.midi <= (x.part === "bass" ? 60 : 72), `${j.id} ${pc} ${x.part} ${x.midi}`); }
    // The chord belongs to the scale that is offered over it, but for the blue notes and the chord that leaves the mode on purpose.
    if (!["blues", "pentatonic", "pentaminor"].includes(j.scale)) for (const x of c) assert.ok(x.tones.every((t) => x.scale.includes(t)), `${j.id} ${x.symbol}`);
    for (const x of c) { const own = b.filter((s) => s.beat >= x.at && s.beat < x.at + x.beats && s.part === "chord"); assert.ok(own.every((s) => x.tones.includes(s.midi % 12)), `${j.id} ${x.symbol}`); assert.match(x.symbol, /^[A-G][♯♭]?(m|7|maj7|m7|m7♭5|dim7?|sus4|aug)?$/); }
    if (j.study) assert.match(studyXml(`st.prog.${j.study[0]}.${j.study[1]}.${pc}`), /<score-partwise/);
  }
});
test("it goes round without losing the beat, also when the key and the tempo change", () => {
  let now = 0, f = () => {}; const played: { at: number; midi: number }[] = [], clicks: number[] = [], out = { now: () => now, play: (midi: number, _v: number, at: number) => void played.push({ at, midi }), click: (at: number) => void clicks.push(at), silence() {} } as never;
  const p = new JamPlayer(out, () => {}, (g) => ((f = g), 1 as never), () => { f = () => {}; }), set = { beats: 4, bar: 4, sounds: [0, 1, 2, 3].map((beat) => ({ beat, midi: 60 + beat, vel: 60, beats: 1, part: "chord" as const })) }, run = (s: number) => { for (const end = now + s; now < end; now += 0.02) f(); };
  p.start(set, 60, { countIn: true }); assert.ok(p.beat < -3.9); run(8.2); assert.equal(clicks.length, 4); assert.deepEqual(played.map((x) => x.midi), [60, 61, 62, 63, 60]); const zero = p.zero; assert.ok(Math.abs(zero - 4.08) < 1e-6);
  p.change({ ...set, sounds: set.sounds.map((s) => ({ ...s, midi: s.midi + 5 })) }, 120); run(2); const later = played.slice(5); assert.ok(later.every((x) => x.midi >= 65)); const gaps = later.slice(1).map((x, i) => x.at - later[i].at); assert.ok(gaps.every((g) => Math.abs(g - 0.5) < 1e-6), gaps.join()); assert.ok(Math.abs(later[0].at - played[4].at - 1) < 1e-6 || Math.abs(later[0].at - played[4].at - 0.5) < 1e-6); p.stop(); assert.equal(p.playing, false);
});
test("what was played goes out as a MIDI file, and a score as a PDF whose table is right", () => {
  const m = midiFile([0, 60, 80, 500, 500, 60, 70, 200, 300, 200, 64, 100].slice(0, 8), "Añil"), h = Buffer.from(m); assert.equal(h.toString("latin1", 0, 4), "MThd"); assert.equal(h.readUInt32BE(18), h.length - 22); assert.deepEqual([...h.subarray(-4)], [0, 0xff, 0x2f, 0]); assert.equal([...h].filter((x) => x === 0x90).length, 2);
  const p = Buffer.from(pdfOf([{ width: 1, height: 1, grey: true, data: new Uint8Array([1, 2]) }, { width: 1, height: 1, grey: false, data: new Uint8Array([3]) }], "Niño")).toString("latin1"), table = p.slice(p.lastIndexOf("\nxref") + 1).split("\n").slice(3, 12); table.forEach((l, i) => assert.ok(p.slice(Number(l.slice(0, 10))).startsWith(`${i + 1} 0 obj`), `${i + 1}`)); assert.equal(Number(/startxref\n(\d+)/.exec(p)![1]), p.lastIndexOf("\nxref") + 1); assert.match(p, /FEFF004E006900F1006F/);
});
