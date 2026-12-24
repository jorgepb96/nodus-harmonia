import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerHand, fingerings, printedFingers } from "../src/engine/fingering";
import type { Hand } from "../src/engine/model";
import { score } from "./helpers";

const fingers = (text: string, hand: Hand = "R", printed?: Map<string, number>, bpm = 120) => { const m = score({ [hand]: text }, bpm), f = fingerHand(m.notes, hand, printed); return m.notes.map((n) => f.get(n)).join(""); };
const up = (names: string) => names.split(" ").map((n) => `${n}:0.5`).join(" ");
const C = "C4 D4 E4 F4 G4 A4 B4 C5";
test("the C major scale is fingered as every method does", () => {
  assert.equal(fingers(up(C)), "12312345"); assert.equal(fingers(up(C.split(" ").reverse().join(" "))), "54321321");
  assert.equal(fingers(up(C.replace(/4/g, "3").replace("C5", "C4")), "L"), "54321321"); assert.equal(fingers(up("C4 B3 A3 G3 F3 E3 D3 C3"), "L"), "12312345");
});
test("five notes in a row stay in one position", () => {
  assert.equal(fingers(up("C4 D4 E4 F4 G4 F4 E4 D4 C4")), "123454321"); assert.equal(fingers(up("C3 D3 E3 F3 G3 F3 E3 D3 C3"), "L"), "543212345");
});
test("a triad is 1-3-5 and an octave 1-5", () => {
  assert.equal(fingers("C4+E4+G4:1"), "135"); assert.equal(fingers("C3+E3+G3:1", "L"), "531"); assert.equal(fingers("C4+C5:1"), "15"); assert.equal(fingers("C3+C4:1", "L"), "51");
});
test("an accompaniment figure keeps the hand still", () => {
  assert.equal(fingers(up("C3 G3 E3 G3 C3 G3 E3 G3"), "L"), "51315131");
});
test("a repeated note may keep its finger, and different notes far apart never share one in a legato", () => {
  assert.match(fingers(up("E4 E4 E4 E4")), /^(\d)\1{3}$/);
  const f = fingers(up("C4 E4 G4 C5 G4 E4 C4")); assert.equal(f.length, 7); for (let i = 1; i < 7; i++) assert.notEqual(f[i], f[i - 1]);
});
test("thumbs keep away from black keys when there is a white one", () => {
  const m = score({ R: up("D4 E4 F#4 G4 A4 B4 C#5 D5") }), f = fingerHand(m.notes, "R"); for (const n of m.notes) if ([1, 6].includes(n.midi % 12)) assert.notEqual(f.get(n), 1);
});
test("what the editor printed is respected and the rest goes round it", () => {
  const m = score({ R: up(C) }), printed = new Map([[m.notes[0].id, 2]]), f = fingerings(m, printed); assert.equal(f.get(m.notes[0].id), 2); assert.equal(f.size, 8);
  const mei = `<fing startid="#n0">2</fing><fing xml:id="z" startid="#n3"><rend>4</rend></fing><fing startid="#n4">x</fing>`; assert.deepEqual([...printedFingers(mei)], [["n0", 2], ["n3", 4]]);
});
test("chords never cross their fingers", () => {
  for (const hand of ["R", "L"] as Hand[]) { const m = score({ [hand]: "C4+E4+G4+C5:1 D4+F4+A4:1 B3+D4+G4+B4:1 C4+G4:1 Bb3+D4+F4+Bb4:1" }), f = fingerHand(m.notes, hand); for (const q of new Set(m.notes.map((n) => n.q))) { const c = m.notes.filter((n) => n.q === q).map((n) => f.get(n)!); for (let i = 1; i < c.length; i++) assert.ok(hand === "R" ? c[i] > c[i - 1] : c[i] < c[i - 1], `${hand} ${c}`); } }
});
test("thousands of notes take little", () => {
  const w = C.split(" "), m = score({ R: Array.from({ length: 6000 }, (_, i) => `${w[(i * 5) % 8]}${i % 4 ? "" : "+E5"}:0.25`).join(" ") }), t = performance.now(), f = fingerHand(m.notes, "R"); assert.equal(f.size, m.notes.length); assert.ok(performance.now() - t < 3000);
});
