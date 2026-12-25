import test from "node:test";
import assert from "node:assert/strict";
import { profileOf, type CoachInput } from "../src/engine/coach";
import { lessonOf, stageOf, COURSE } from "../src/music/course";
import { beatsIn, parse, toMusicXml } from "../src/music/notation";
import { firstRung, nextRung, reachedRung, RUNGS, STARTS } from "../src/music/placement";
const run = (skill: number, first: number) => { const log: Record<number, boolean> = {}; let n = 0; for (let at = nextRung(log, first); at !== null; at = nextRung(log, first)) { assert.ok(!(at in log)); log[at] = at < skill; n++; } return { got: reachedRung(log), n }; };
test("whatever is answered at the beginning, the test finds the same place, in six passages at most", () => { for (let skill = 0; skill <= RUNGS.length; skill++) for (const e of ["none", "some", "good"] as const) { const r = run(skill, firstRung(e)); assert.equal(r.got, skill, `${skill} ${e}`); assert.ok(r.n <= RUNGS.length); } });
test("every result leads to a lesson, further on each time, and each question to one that explains it", () => {
  assert.equal(STARTS.length, RUNGS.length + 1); let before = -1, level = 0; for (const s of STARTS) { const l = lessonOf(s.lesson); assert.ok(l, s.lesson); assert.ok(l.index > before); assert.ok(s.level > level); before = l.index; level = s.level; }
  assert.deepEqual(STARTS.slice(3).map((s) => stageOf(COURSE[lessonOf(s.lesson)!.module])), [2, 3, 4, 5]);
  for (const r of RUNGS) { assert.ok(lessonOf(r.question.review), r.question.review); assert.equal(new Set(r.question.options.map((o) => o[0])).size, 3); toMusicXml(r.passage); const n = [r.passage.r, r.passage.l].flatMap((x) => (x ? [beatsIn(parse(x))] : [])); assert.ok(n.every((x) => Math.abs(x - n[0]) < 0.01), `${r.en} ${n}`); for (const h of [r.passage.r, r.passage.l]) for (const b of h?.split("|") ?? []) assert.ok(Math.abs(beatsIn(parse(b)) - 4) < 0.01, `${r.en}: ${b}`); }
});
test("the level found is where the coach begins, and playing still moves it", () => { const x: CoachInput = { experience: "good", sessions: [], exercises: [], lessonsDone: 0, lessonsTotal: 250, piece: () => undefined }; assert.equal(profileOf({ ...x, placed: 6.6, reached: 0 }).overall, 6.6); assert.equal(profileOf(x).overall, 4.6); assert.ok(profileOf({ ...x, placed: 6.6, reached: 170, lessonsDone: 2 }).theory.level > 5); });
