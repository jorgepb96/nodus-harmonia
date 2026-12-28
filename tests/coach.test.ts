import test from "node:test";
import assert from "node:assert/strict";
import { adaptSpeed, exerciseLevel, pickPieces, planToday, profileOf, startFor, weakest, type CoachInput, type PieceFacts } from "../src/engine/coach";
import type { PracticeResult } from "../src/engine/practice";

const res = (o: Partial<PracticeResult> = {}): PracticeResult => ({ mode: "tempo", hands: ["R", "L"], speed: 1, from: 0, to: 7, total: 80, hit: 80, missed: 0, wrong: 0, accuracy: 100, rhythm: 95, dynamics: null, pedal: null, score: 98, stars: 5, biasMs: 0, bars: [], seconds: 60, ...o });
const piece = (id: string, level: number, o: Partial<PieceFacts> = {}): PieceFacts & { rank: number } => ({ id, level, levelR: level, levelL: Math.max(1, level - 1), hands: 2, techniques: ["stepwise"], seconds: 60, rank: 0.5, ...o });
const shelf = Array.from({ length: 100 }, (_, i) => piece(`p${i}`, 1 + (i % 10)));
const input = (o: Partial<CoachInput> = {}): CoachInput => ({ experience: "none", sessions: [], exercises: [], lessonsDone: 0, lessonsTotal: 85, piece: (id) => shelf.find((p) => p.id === id), ...o });
const played = (level: number, n: number, r: Partial<PracticeResult> = {}) => Array.from({ length: n }, (_, i) => ({ piece: shelf.find((p) => p.level === level)!.id, at: 1000 - i, result: res(r) }));

test("the starting level is what the player says", () => {
  assert.equal(profileOf(input()).overall, 1); assert.equal(profileOf(input({ experience: "some" })).overall, 2.6); assert.equal(profileOf(input({ experience: "good" })).overall, 4.6);
});
test("playing well at a level raises the player to it; playing badly does not", () => {
  const good = profileOf(input({ sessions: played(5, 8) })).overall, bad = profileOf(input({ sessions: played(5, 8, { accuracy: 55, rhythm: 40 }) })).overall;
  assert.ok(good > 4.3, String(good)); assert.ok(bad < 3.6, String(bad)); assert.ok(good > bad + 1);
});
test("the more recent weighs more", () => {
  const up = profileOf(input({ sessions: [...played(6, 5), ...played(2, 20)] })).overall, down = profileOf(input({ sessions: [...played(2, 20), ...played(6, 5)] })).overall;
  assert.ok(up > down);
});
test("the left hand behind is noticed and pieces and exercises answer to it", () => {
  const p = profileOf(input({ experience: "some", sessions: [...played(4, 6, { hands: ["R"] }), ...played(4, 6, { hands: ["L"], accuracy: 58, rhythm: 45 })] }));
  assert.ok(p.left.level < p.right.level - 0.8); assert.ok(weakest(p).includes("left"));
});
test("suggested pieces are within reach and rise as the player does", () => {
  let last = 0;
  for (const lv of [1, 3, 5, 7, 9]) {
    const p = profileOf(input({ sessions: played(lv, 25) })), picks = pickPieces(shelf, p, new Map(), 5);
    for (const x of picks) assert.ok(Math.abs(x.level - p.overall) <= 1.6, `${x.level} for ${p.overall}`);
    const mean = picks.reduce((s, x) => s + x.level, 0) / 5; assert.ok(mean >= last); last = mean;
  }
  assert.ok(last >= 8);
});
test("pieces already mastered give way to new ones", () => {
  const p = profileOf(input({ sessions: played(3, 20) })), first = pickPieces(shelf, p, new Map(), 3).map((x) => x.id), then = pickPieces(shelf, p, new Map(first.map((id) => [id, 5])), 3).map((x) => x.id);
  assert.ok(then.every((id) => !first.includes(id)));
});
test("a hard piece starts slow with one hand; an easy one straight at tempo", () => {
  const p = profileOf(input({ sessions: played(3, 15) }));
  assert.deepEqual(startFor(p, piece("x", 7)), { mode: "wait", hands: ["R"], speed: 0.6 });
  assert.equal(startFor(p, piece("x", 1)).mode, "tempo");
  assert.deepEqual(startFor(p, piece("x", 3), res({ mode: "wait", accuracy: 95 })), { mode: "tempo", hands: ["R", "L"], speed: 0.7 });
  assert.equal(startFor(p, piece("x", 3), res({ speed: 0.7, accuracy: 96 })).speed, 0.8);
  assert.equal(startFor(p, piece("x", 3), res({ speed: 0.7, accuracy: 60 })).speed, 0.55);
});
test("the live tempo takes small steps and respects its limits", () => {
  assert.equal(adaptSpeed(0.7, { hit: 20, total: 20, wrong: 0 }), 0.75); assert.equal(adaptSpeed(0.7, { hit: 8, total: 20, wrong: 0 }), 0.6); assert.equal(adaptSpeed(0.7, { hit: 14, total: 20, wrong: 0 }), 0.65);
  assert.equal(adaptSpeed(0.7, { hit: 17, total: 20, wrong: 0 }), 0.7); assert.equal(adaptSpeed(1, { hit: 20, total: 20, wrong: 0 }), 1); assert.equal(adaptSpeed(0.4, { hit: 0, total: 20, wrong: 5 }), 0.4); assert.equal(adaptSpeed(0.7, { hit: 3, total: 3, wrong: 0 }), 0.7);
});
test("exercises go up when mastered and down when they are too much", () => {
  const p = profileOf(input()), e = (level: number, right: number, best = 80) => [{ type: "treble", level, right, total: 10, best, rounds: 1, last: 0 }];
  assert.equal(exerciseLevel("treble", [], p), 1); assert.equal(exerciseLevel("treble", e(1, 9), p), 2); assert.equal(exerciseLevel("treble", e(2, 7), p), 2); assert.equal(exerciseLevel("treble", e(2, 4), p), 1); assert.equal(exerciseLevel("treble", e(3, 10, 100), p), 3);
});
test("today's plan always has something to do, up to the last lesson and beyond", () => {
  for (const lessonsDone of [0, 40, 85]) for (const goal of [5, 15, 30, 60]) for (let day = 0; day < 9; day++) {
    const x = input({ lessonsDone, sessions: played(3, 4, { stars: 1 }) }), p = profileOf(x), plan = planToday(x, p, goal, ["p2", "p12"], day);
    assert.ok(plan.length >= 2); assert.equal(plan.some((i) => i.kind === "lesson"), lessonsDone < 85); assert.ok(plan.every((i) => i.minutes > 0));
  }
});
test("a simulated learner who improves reaches harder pieces month by month, and one who struggles is not pushed", () => {
  const live = (skillGrowth: number) => {
    let skill = 1.5; const sessions: CoachInput["sessions"] = [], stars = new Map<string, number>(), levels: number[] = [];
    for (let day = 0; day < 120; day++) {
      const p = profileOf(input({ sessions: sessions.slice(0, 60) })), x = pickPieces(shelf, p, stars, 1)[0];
      const accuracy = Math.max(30, Math.min(100, 94 - 16 * (x.level - skill))), speed = Math.max(0.5, Math.min(1, 1 - 0.15 * (x.level - skill)));
      sessions.unshift({ piece: x.id, at: day, result: res({ accuracy, rhythm: accuracy - 5, speed, stars: accuracy > 92 ? 5 : accuracy > 80 ? 4 : 2 }) });
      if (accuracy > 92) stars.set(x.id, 5); if (stars.size > 60) stars.clear();
      levels.push(x.level); skill += skillGrowth;
    }
    return { skill, first: levels.slice(0, 10).reduce((a, b) => a + b) / 10, last: levels.slice(-10).reduce((a, b) => a + b) / 10 };
  };
  const fast = live(0.05), slow = live(0.004);
  assert.ok(fast.last > fast.first + 3, JSON.stringify(fast)); assert.ok(Math.abs(fast.last - fast.skill) < 2.2, JSON.stringify(fast));
  assert.ok(slow.last < slow.skill + 1.8, JSON.stringify(slow));
});
test("the first days of someone who never played: lesson and ear or keys, no reading; a piece only after the first notes", () => {
  for (let n = 0; n < 27; n++) for (let day = 0; day < 6; day++) { const x = input({ lessonsDone: n }), plan = planToday(x, profileOf(x), 15, ["p0"], day); assert.equal(plan[0].kind, "lesson"); assert.ok(plan.every((i) => i.kind !== "exercise" || ["high", "find", "name"].includes(i.type))); assert.equal(plan.some((i) => i.kind === "piece"), n >= 19); }
});
test("a beginner is never sent to an exercise the course has not reached", () => {
  const first: Record<string, number> = { find: 13, name: 13, value: 30, rhythm: 30, treble: 67, bass: 81, scale: 129, interval: 142, dict: 142, quality: 149, chord: 149 };
  for (let n = 0; n <= 170; n++) for (let day = 0; day < 12; day++) for (const s of [[], played(1, 3, { stars: 1 })]) { const x = input({ lessonsDone: n, sessions: s }); for (const i of planToday(x, profileOf(x), 20, ["p0"], day)) if (i.kind === "exercise" && (assert.ok(i.type, `an exercise with ${n} lessons`), true)) assert.ok(n >= (first[i.type] ?? 0), `${i.type} after ${n}`); }
});
