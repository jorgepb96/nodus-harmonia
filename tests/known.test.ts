import test from "node:test";
import assert from "node:assert/strict";
import { WHOLE_COURSE } from "../electron/store";
import { sortedForStart } from "../shared/ai/cheap";
import { COURSE, LESSON_COUNT, lessonOf, nextLesson, stageOf } from "../src/music/course";
import { between, knownLessons, knownLevel, nextQuestion, PLAYING, SUBJECTS, type Answers } from "../src/music/known";

const run = (playing: string, right: (s: string, k: number) => boolean) => { const a: Answers = [], plays = PLAYING.find((p) => p.id === playing)!.plays; for (let q = nextQuestion(a, plays); q; q = nextQuestion(a, plays)) { assert.ok(a.length < 40); a.push({ ...q, ok: right(SUBJECTS[q.subject].id, q.rung) }); } return a; };
test("every question covers lessons that exist, and its right answer comes only once", () => {
  assert.equal(WHOLE_COURSE, LESSON_COUNT); const ids = new Set(COURSE.map((m) => m.id));
  for (const x of [...PLAYING, ...SUBJECTS.flatMap((s) => s.rungs)]) for (const c of x.covers.split(" ").filter(Boolean)) assert.ok(ids.has(c) || lessonOf(c), c);
  for (const q of SUBJECTS.flatMap((s) => s.rungs)) { assert.equal(new Set(q.options.map((o) => o[0])).size, q.options.length, q.es); assert.ok(q.staff || q.hear || q.options.length > 1); }
});
test("whoever has never played is asked nothing and has nothing ticked", () => { assert.deepEqual(knownLessons("never", []), []); assert.equal(knownLevel("never", []), 1); });
test("whoever knows nothing gets to the end soon, and whoever knows it all has nearly the whole course", () => {
  for (const p of PLAYING.slice(1)) { const none = run(p.id, () => false), all = run(p.id, () => true); assert.ok(none.length <= 24 && all.length <= 40, `${p.id} ${none.length} ${all.length}`); assert.ok(knownLessons(p.id, all).length > knownLessons(p.id, none).length); }
  const top = knownLessons("great", run("great", () => true)), left = COURSE.filter((m) => m.lessons.some((l) => !top.includes(l.id))).map((m) => m.id);
  assert.deepEqual(left.filter((m) => stageOf(COURSE.find((x) => x.id === m)!) < 5), []); assert.ok(knownLevel("great", top) > 8.5);
});
test("knowing it on paper does not tick what the hands have to do", () => {
  const paper = knownLessons("theory", run("theory", () => true)); assert.ok(paper.length > 20); assert.ok(paper.every((id) => !["keys", "rhythm"].includes(lessonOf(id)!.kind))); assert.ok(!paper.includes("g-major"));
  const two = knownLessons("two", run("two", (s) => s === "chords")); assert.ok(two.includes("major-triad") && two.includes("left-alone")); assert.ok(!two.includes("sixteenths") && !two.includes("major-scale"));
});
test("the level goes up with what one plays and with what one knows", () => {
  const levels = PLAYING.slice(2).map((p) => knownLevel(p.id, knownLessons(p.id, run(p.id, () => true)))); assert.deepEqual([...levels].sort((a, b) => a - b), levels); assert.ok(levels.every((l) => l >= 1 && l <= 10));
  const known = knownLessons("early", run("early", (_, k) => k < 2)), next = nextLesson(known)!; assert.ok(!known.includes(next.id));
});
test("Shift reaches everything between two lessons, in either direction", () => { const l = ["a", "b", "c", "d"]; assert.deepEqual(between(l, "b", "d"), ["b", "c", "d"]); assert.deepEqual(between(l, "d", "b"), ["b", "c", "d"]); assert.deepEqual(between(l, null, "c"), ["c"]); assert.deepEqual(between(l, "zz", "c"), ["c"]); });
test("cheap models come first, those already tried before the rest", () => {
  assert.deepEqual(sortedForStart(["openai/gpt-6", "google/gemini-3-pro", "openai/gpt-6-mini", "deepseek/deepseek-v4.1-flash-1214", "meta/muse-ember-1.1"].map((id) => ({ id }))).map((m) => m.id), ["deepseek/deepseek-v4.1-flash-1214", "meta/muse-ember-1.1", "openai/gpt-6-mini", "openai/gpt-6", "google/gemini-3-pro"]);
});
