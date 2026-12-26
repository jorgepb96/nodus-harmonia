import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { doneSteps, mastered, meets, masteryOf, nextStep, pathOf, sectionsOf, type Attempt } from "../src/engine/path";
import { STARTERS } from "../src/music/starters";
import { pickSight, sightNow, stepFor, weekOf, weeksOf, type SightEntry } from "../src/engine/sight";

const did = (x: Partial<Attempt>): Attempt => ({ at: 1, mode: "wait", hands: "RL", accuracy: 95, speed: 1, from: 0, to: 15, alone: false, ...x });
test("sections cover every bar once, with no tiny tail", () => {
  for (let n = 1; n < 400; n++) { const l = sectionsOf(n); assert.ok(l.length <= 12, `${n}: ${l.length}`); let at = 0; for (const s of l) { assert.equal(s.from, at); assert.ok(s.to >= s.from); at = s.to + 1; } assert.equal(at, n); if (l.length > 1) assert.ok(l.every((s) => s.to - s.from >= 2), String(n)); }
  assert.deepEqual(sectionsOf(17).at(-1), { from: 12, to: 16 });
});
test("the path of a piece for two hands, step by step", () => {
  const p = pathOf(8, 2); assert.deepEqual(p.map((s) => s.id), ["listen", "0r", "0l", "0b", "1r", "1l", "1b", "1j", "w60", "w80", "w100", "alone"]); assert.equal(new Set(p.map((s) => s.id)).size, p.length);
  const log: Attempt[] = [], at = () => nextStep(p, doneSteps(p, log, 2))?.id; assert.equal(at(), "listen");
  log.push(did({ hands: "R", from: 0, to: 3, accuracy: 70 })); assert.equal(at(), "0r");
  log.push(did({ hands: "R", from: 0, to: 3 })); assert.equal(at(), "0l");
  log.push(did({ from: 0, to: 3 })); assert.equal(at(), "1r", "both hands say it for each");
  log.push(did({ from: 4, to: 7 })); assert.equal(at(), "1j"); log.push(did({ to: 7 })); assert.equal(at(), "w60");
  log.push(did({ to: 7, mode: "tempo", speed: 0.8, accuracy: 86 })); assert.equal(at(), "w100");
  log.push(did({ to: 7, mode: "tempo", accuracy: 95 })); assert.equal(at(), "alone"); log.push(did({ to: 7, mode: "tempo", accuracy: 91, alone: true })); assert.equal(at(), undefined);
});
test("one hand has no steps of its own, and playing it all in time needs nothing else", () => {
  const p = pathOf(8, 1); assert.deepEqual(p.map((s) => s.id), ["listen", "0b", "1b", "1j", "w60", "w80", "w100", "alone"]);
  assert.equal(nextStep(p, doneSteps(p, [did({ hands: "L", to: 7, mode: "tempo" })], 1))?.id, "alone");
});
test("the steps in time also ask for the rhythm", () => {
  const path = pathOf(16, 2), w = path.find((s) => s.id === "w80")!, last = path.at(-1)!, it = did({ mode: "tempo", speed: 1, accuracy: 96, goodMs: 65, alone: true });
  assert.ok(!meets(w, { ...it, rhythm: 60 }, 2)); assert.ok(meets(w, { ...it, rhythm: 75 }, 2)); assert.ok(!meets(last, { ...it, rhythm: 75 }, 2)); assert.ok(meets(last, { ...it, rhythm: 88 }, 2));
});
test("guided, in time and alone are three different things", () => {
  const m = masteryOf([did({ accuracy: 99 }), did({ hands: "R", accuracy: 100 }), did({ mode: "tempo", speed: 0.7, accuracy: 96 }), did({ mode: "tempo", speed: 1, accuracy: 88 }), did({ mode: "tempo", from: 2, accuracy: 100 })], 16, 2);
  assert.deepEqual(m, { guided: 99, tempo: { accuracy: 88, speed: 1 }, alone: null }); assert.equal(mastered(m.tempo), false); assert.ok(mastered({ accuracy: 92, speed: 1 })); assert.ok(!mastered({ accuracy: 100, speed: 0.8 }));
  assert.ok(!mastered({ accuracy: 100, speed: 1, rhythm: 60, goodMs: 65 }), "without the beat it is not mastered"); assert.ok(mastered({ accuracy: 95, speed: 1, rhythm: 90, goodMs: 65 })); assert.ok(mastered({ accuracy: 95, speed: 1, rhythm: 60 }), "saved before the rhythm counted");
});
const day = (s: string) => new Date(`${s}T12:00:00`).getTime(), entry = (week: string, n: number, score: number, level = 3): SightEntry => ({ piece: `p${n}`, at: n, score, accuracy: score, rhythm: score, week, n, level, from: 0, to: 7 });
test("weeks are counted from Monday, across the turn of the year", () => { assert.equal(weekOf(day("2026-12-27")), "2026-W52"); assert.equal(weekOf(day("2026-12-28")), "2026-W53"); assert.equal(weekOf(day("2027-01-03")), "2026-W53"); assert.equal(weekOf(day("2027-01-04")), "2027-W01"); });
test("the level of the exam follows the last one", () => {
  const now = day("2026-12-26"), of = (s: number, level = 3) => sightNow([1, 2, 3].map((n) => entry("2026-W51", n, s, level)), now, 5).level;
  assert.equal(sightNow([], now, 3.4).level, 2.5); assert.equal(sightNow([], now, 1).level, 1); assert.equal(of(85), 3.5); assert.equal(of(95), 4); assert.equal(of(70), 3); assert.equal(of(40), 2.5); assert.equal(of(100, 10), 10); assert.equal(stepFor(60), 0);
  const half = sightNow([entry("2026-W52", 1, 90, 4)], now, 9); assert.equal(half.level, 4); assert.equal(half.next, 2); assert.equal(half.mean, null);
  assert.equal(sightNow([entry("2026-W51", 1, 10)], now, 4).level, 3, "an unfinished one does not move it");
  assert.equal(weeksOf([entry("2026-W51", 1, 50), { ...entry("2026-W51", 1, 100), at: 9 }])[0].parts[0].score, 50);
});
test("the passage is unseen, of the level, and the same until it is played", () => {
  const all = Array.from({ length: 60 }, (_, i) => ({ id: `v${i}`, work: `w${i}`, level: 1 + (i % 6), hands: 1 + (i % 2), bars: 8 + (i % 30), rank: i / 60 })), a = pickSight(all, 3, new Set(), "2026-W52", 1)!, b = pickSight([...all].reverse(), 3, new Set(), "2026-W52", 1)!; assert.deepEqual(a, b);
  const v = all.find((x) => x.id === a.id)!; assert.equal(v.level, 3); assert.equal(a.from % 4, 0); assert.ok(a.to < v.bars); assert.equal(a.to - a.from, 7); assert.notEqual(pickSight(all, 3, new Set([v.work]), "2026-W52", 1)!.id, a.id);
  assert.equal(all.find((x) => x.id === pickSight(all, 3.5, new Set(), "2026-W52", 2)!.id)!.level, 4); assert.equal(pickSight(all, 3, new Set(all.map((x) => x.work)), "2026-W52", 1), null); assert.ok(new Set(Array.from({ length: 12 }, (_, i) => pickSight(all, 3, new Set(), `2026-W${10 + i}`, 1)!.id)).size > 3);
});
test("the lists for beginners are in the library, in order and with what they promise", () => {
  const works = (JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as { works: { id: string; versions: { id: string; level: number; hands: number; techniques: string[] }[] }[] }).works, all = new Map(works.flatMap((w) => w.versions.map((v) => [v.id, { ...v, work: w.id }] as const)));
  for (const s of STARTERS) { const l = s.versions.map((v) => all.get(v)!); assert.ok(l.every(Boolean), s.id); assert.equal(new Set(l.map((v) => v.work)).size, l.length, "no piece twice"); assert.ok(l.every((v) => v.level <= 3)); assert.ok(l.every((v) => (s.id === "first" ? v.hands === 1 : v.hands === 2))); if (s.id === "chords") assert.ok(l.every((v) => v.techniques.includes("chords"))); }
  assert.equal(STARTERS[0].versions.length, 10);
});
