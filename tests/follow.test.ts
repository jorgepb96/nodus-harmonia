import test from "node:test";
import assert from "node:assert/strict";
import { midiOf, random, score } from "./helpers";
import { Follower, readPerformance } from "../src/engine/follow";
import { stepsOf, type ScoreModel } from "../src/engine/model";
const TUNE = "C4 D4 E4 F4 | G4 F4 E4 D4 | E4 G4 C5 G4 | E4 D4 C4:2", BASS = "C3:2 G3:2 | C3:2 G3:2 | C3:2 E3:2 | G2:2 C3:2";
/** The score played with a tempo that moves: `pace` gives the milliseconds of each quarter. */
function sing(m: ScoreModel, pace: (q: number) => number, o: { dice?: () => number; skip?: (i: number) => boolean } = {}) {
  let t = 0, q = 0; const out: [number, number, number, number][] = [];
  stepsOf(m.notes).forEach((s, i) => { t += (s.q - q) * pace(q); q = s.q; if (!o.skip?.(i)) for (const n of s.notes) out.push([Math.round(t + (o.dice ? o.dice() * 60 : 0)), n.midi, 70, 200]); });
  return out.sort((a, b) => a[0] - b[0]).flat();
}
test("a performance with rubato has every note right, and its tempo is read bar by bar", () => {
  const m = score({ R: TUNE, L: BASS }), r = readPerformance(m, m.hands, sing(m, (q) => (q < 4 ? 500 : q < 8 ? 900 : q < 12 ? 400 : 1100), { dice: random(4) }));
  assert.equal(r.accuracy, 100); assert.equal(r.wrong, 0); assert.equal(r.missed, 0); assert.deepEqual(r.stops, []); assert.equal(r.again, 0);
  const near = [120, 67, 150, 55]; r.bars.forEach((b, i) => assert.ok(Math.abs(b.bpm! - near[i]) < near[i] * 0.12, `bar ${i}: ${b.bpm}`)); assert.ok(r.sway! > 30);
});
test("missed and wrong notes are found in their bar, without a beat to go by", () => {
  const m = score({ R: TUNE, L: BASS }), l = sing(m, () => 700), at = l.findIndex((x, i) => i % 4 === 1 && x === midiOf("C5")); l.splice(at - 1, 4); l.splice(8, 0, l[8] - 100, 90, 60, 100);
  const r = readPerformance(m, m.hands, l); assert.equal(r.missed, 1); assert.equal(r.wrong, 1); assert.deepEqual(r.bars.map((b) => [b.hit, b.total, b.wrong]), [[6, 6, 1], [6, 6, 0], [5, 6, 0], [5, 5, 0]]);
});
test("starting a passage again is not a mistake; stopping is told apart from slowing down", () => {
  const m = score({ R: TUNE }), l = sing(m, () => 500), two = [...l.slice(0, 32), ...l.slice(16).map((x, i) => (i % 4 ? x : x + 2500))], r = readPerformance(m, m.hands, two);
  assert.equal(r.wrong, 0); assert.equal(r.accuracy, 100); assert.equal(r.again, 1);
  const stop = l.map((x, i) => (i % 4 || i < 20 ? x : x + 3000)); assert.deepEqual(readPerformance(m, m.hands, stop).stops, [1]);
  assert.deepEqual(readPerformance(m, m.hands, sing(m, (q) => (q > 11 ? 900 : 500))).stops, []);
});
test("leaving half way counts only what was reached, and a performance may begin anywhere", () => {
  const m = score({ R: TUNE }), l = sing(m, () => 500); assert.equal(readPerformance(m, m.hands, l.slice(0, 24)).total, 6); const r = readPerformance(m, m.hands, l.slice(32)); assert.equal(r.hit, 7); assert.equal(r.bars[0].written, 2);
  const none = readPerformance(m, m.hands, []); assert.equal(none.total, 0); assert.equal(none.accuracy, 0);
});
test("repeated chords go one by one, and the page is followed with some slips in a long piece", () => {
  const same = score({ R: "C4+E4+G4 C4+E4+G4 C4+E4+G4 C4+E4+G4 | F4:4" }), f = new Follower(same); for (let i = 0; i < 9; i++) f.on([60, 64, 67][i % 3]); assert.equal(f.at, 2);
  const dice = random(9), names = ["C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"], long = score({ R: Array.from({ length: 1200 }, () => names[Math.floor(dice() * 8)]).join(" "), L: Array.from({ length: 600 }, () => `${["C3", "E3", "G3"][Math.floor(dice() * 3)]}:2`).join(" ") }), walk = new Follower(long); let far = 0; const steps = stepsOf(long.notes), t = Date.now();
  steps.forEach((s, i) => { for (const n of s.notes) if (dice() > 0.05) walk.on(dice() < 0.04 ? n.midi + 1 : n.midi); if (Math.abs(walk.at - i) > 4) far++; });
  assert.ok(far < 20, String(far)); assert.ok(Date.now() - t < 2500, `${Date.now() - t} ms`);
});
