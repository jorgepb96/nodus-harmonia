import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Store } from "../electron/store";
import type { LogEntry, Progress } from "../shared/api";
import { dueToday, INTERVALS, reviewed, type Review } from "../shared/review";
import { dayOf, restsLeft, restsOf, streakOf, weekStart } from "../shared/streak";
import { planToday, profileOf, troubleOf, type CoachInput, type PieceFacts } from "../src/engine/coach";
import type { BarScore, PracticeResult } from "../src/engine/practice";
import { nextGoal, recapOf } from "../src/engine/recap";
import { lengthOf, Recorder, TakePlayer } from "../src/engine/take";
import { Bench, perform, rig, score } from "./helpers";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-progress-")), H = 36e5, DAY = 24 * H; let n = 0;
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h).getTime();
const res = (o: Partial<PracticeResult> = {}): PracticeResult => ({ mode: "tempo", hands: ["R"], speed: 1, from: 0, to: 7, total: 80, hit: 80, missed: 0, wrong: 0, accuracy: 100, rhythm: 90, dynamics: null, pedal: null, score: 97, stars: 5, biasMs: 1, bars: [], seconds: 30, whole: true, ...o });
const bars = (bad: number[], n = 8): BarScore[] => Array.from({ length: n }, (_, i) => ({ written: i, hit: bad.includes(i) ? 4 : 10, total: 10, wrong: 0, offMs: 0 }));

/* Streak with rests. 2026-03-02 is a Monday. */
const days = (...d: number[]) => new Set(d.map((x) => dayOf(at(2026, 3, x))));
test("a streak survives the rests of each week and not one more", () => {
  const all = days(2, 3, 4, 6, 7, 9, 10); // Resting on Thursday 5 and Sunday 8.
  assert.equal(streakOf(all, at(2026, 3, 10), 2), 7); assert.equal(streakOf(all, at(2026, 3, 10), 1), 4); assert.equal(streakOf(all, at(2026, 3, 10)), 2);
  assert.equal(streakOf(all, at(2026, 3, 13), 2), 7, "two rests gone, today open"); assert.equal(streakOf(all, at(2026, 3, 14), 2), 0, "a third one breaks it");
});
test("rests: how many each weekly goal leaves, and how many are left", () => {
  assert.deepEqual([3, 4, 5, 6, 7].map(restsOf), [2, 2, 2, 1, 0]);
  assert.equal(restsLeft(days(2, 3), at(2026, 3, 4), 2), 2); assert.equal(restsLeft(days(2), at(2026, 3, 4), 2), 1); assert.equal(restsLeft(days(), at(2026, 3, 6), 2), 0); assert.equal(restsLeft(days(), at(2026, 3, 2), 2), 2);
});
test("a streak with rests ends, whatever the calendar: nobody without days, and changes of hour", () => {
  assert.equal(streakOf(new Set(), at(2026, 3, 4), 2), 0); assert.equal(weekStart(at(2026, 3, 8)), at(2026, 3, 2, 0)); assert.equal(weekStart(at(2026, 3, 30), 1), at(2026, 3, 23, 0)); assert.equal(weekStart(at(2026, 10, 27), 1), at(2026, 10, 19, 0));
  const five = new Set<string>(); for (let i = 0; i < 365; i++) { const d = new Date(2026, 0, 1 + i, 12); if (d.getDay() !== 0 && d.getDay() !== 3) five.add(dayOf(d.getTime())); }
  assert.equal(streakOf(five, at(2026, 12, 31), 2), five.size);
});

/* Spaced review */
test("a guided pass keeps a piece among the reviews, but does not put it there", () => {
  const t = Date.UTC(2026, 0, 5, 12); assert.equal(reviewed(undefined, "a", 5, t, true), undefined); const r = reviewed(undefined, "a", 5, t)!, back = reviewed(r, "a", 5, r.due + 1, true)!; assert.equal(back.step, r.step); assert.ok(back.due > r.due);
});
test("a mastered piece comes back later and later, sooner when it slips, and not before its turn", () => {
  let now = at(2026, 1, 5), r = reviewed(undefined, "a", 5, now)!; assert.equal(reviewed(undefined, "a", 4, now), undefined); assert.equal(r.due, at(2026, 1, 8, 0)); assert.equal(reviewed(r, "a", 5, now + DAY), undefined);
  const gaps: number[] = []; for (let i = 0; i < 8; i++) { const before = r.due; now = before + 20 * H; r = reviewed(r, "a", 5, now)!; gaps.push(Math.round((r.due - before) / DAY)); }
  assert.deepEqual(gaps, [7, 16, 35, 75, 150, 150, 150, 150]); assert.equal(r.since, at(2026, 1, 5));
  const same = reviewed(r, "a", 4, r.due)!; assert.equal(same.step, r.step); const slip = reviewed(r, "a", 0, r.due)!; assert.equal(slip.step, 0); assert.equal(Math.round((slip.due - r.due) / DAY), 1); assert.equal(INTERVALS[0], 3);
});
test("today's reviews: the longest overdue first, and the one done keeps its place", () => {
  const now = at(2026, 1, 20), mk = (piece: string, due: number, o: Partial<Review> = {}): Review => ({ piece, step: 0, due, seen: 0, was: 0, since: 0, ...o });
  const l = dueToday([mk("later", at(2026, 1, 21, 0)), mk("today", at(2026, 1, 20, 0)), mk("old", at(2026, 1, 10, 0)), mk("done", at(2026, 1, 27, 0), { seen: now - H, was: at(2026, 1, 12, 0) }), mk("new", at(2026, 1, 23, 0), { seen: now - H })], now);
  assert.deepEqual(l.map((r) => [r.piece, r.done, r.late]), [["old", false, true], ["done", true, true], ["today", false, false]]);
});

/* Bars that went wrong */
const ses = (piece: string, when: number, o: Partial<PracticeResult>) => ({ piece, at: when, result: res(o) }), T0 = at(2026, 1, 20, 0);
test("bars that slipped come back the next day, together with their neighbours, until they go well", () => {
  const bad = ses("a", T0 - 5 * H, { bars: bars([3, 4]), speed: 0.8 });
  assert.deepEqual(troubleOf([bad], T0), { piece: "a", from: 3, to: 4, hands: ["R"], mode: "tempo", speed: 0.7 });
  assert.equal(troubleOf([{ ...bad, at: T0 + H }], T0), undefined, "not on the same day"); assert.equal(troubleOf([bad], T0 + 20 * DAY), undefined, "nor weeks later");
  assert.equal(troubleOf([ses("a", T0 - 2 * H, { bars: bars([]) }), bad], T0), undefined, "played well since");
  assert.equal(troubleOf([ses("a", T0 - 2 * H, { bars: bars([]), hands: ["L"] }), bad], T0)?.from, 3, "the other hand proves nothing");
  assert.equal(troubleOf([ses("a", T0 - 2 * H, { bars: bars([]), hands: ["L", "R"] }), bad], T0), undefined);
  assert.deepEqual((({ from, to }) => [from, to])(troubleOf([ses("a", T0 - H, { bars: bars([5]) })], T0)!), [4, 5]); assert.deepEqual((({ from, to }) => [from, to])(troubleOf([ses("a", T0 - H, { bars: bars([0]) })], T0)!), [0, 1]);
  const all = troubleOf([ses("a", T0 - H, { bars: bars([0, 1, 2, 3, 4, 5, 6, 7]) })], T0)!; assert.equal(all.to - all.from, 3); assert.equal(troubleOf([ses("st.five.1", T0 - H, { bars: bars([1]) })], T0), undefined); assert.equal(troubleOf([bad], T0, () => false), undefined);
});
const facts = (id: string): PieceFacts => ({ id, level: 3, levelR: 3, levelL: 2, hands: 2, techniques: [], seconds: 60 });
test("the plan brings back bars and mastered pieces; on short days, one of the two, and nothing starves", () => {
  const x: CoachInput = { experience: "some", sessions: [ses("a", T0 - H, { stars: 1 })], exercises: [], lessonsDone: 20, lessonsTotal: 85, piece: facts }, p = profileOf(x), passage = troubleOf([ses("a", T0 - H, { bars: bars([2]) })], T0)!;
  const kinds = (goal: number, due: Parameters<typeof planToday>[6]) => planToday(x, p, goal, ["b"], 1, "", due).map((i) => i.kind);
  assert.deepEqual(kinds(15, { passage, keep: { piece: "k", late: false } }), ["lesson", "exercise", "passage", "review"]); assert.deepEqual(kinds(15, { passage, keep: { piece: "k", late: true } }), ["lesson", "exercise", "keep", "review"]);
  assert.deepEqual(kinds(30, { passage, keep: { piece: "k", late: false } }), ["lesson", "exercise", "passage", "keep", "review", "piece"]); assert.deepEqual(kinds(15, {}), ["lesson", "exercise", "review"]);
  for (const due of [{ passage }, { keep: { piece: "k", late: false } }, { passage, keep: { piece: "k", late: true } }]) assert.ok(planToday(x, p, 15, ["b"], 1, "", due).reduce((s, i) => s + i.minutes, 0) <= 18);
});

/* Hearing oneself */
test("a pass is recorded as it was played: time, force, length and pedal", () => {
  const r = new Recorder(); r.on(5000, 60, 80); r.off(5300, 60); r.pedal(5400, true); r.on(5500, 64, 70); r.off(5600, 64); r.pedal(6500, false); r.on(6600, 67, 90);
  assert.deepEqual(r.end(7000), [0, 60, 80, 300, 500, 64, 70, 1000, 1600, 67, 90, 400]);
  const quiet = new Recorder(); quiet.on(0, 60, 80); quiet.off(200, 60); quiet.on(30000, 62, 80); quiet.off(30200, 62); assert.deepEqual(quiet.end(30200), [0, 60, 80, 200, 1700, 62, 80, 200], "a long search is shortened");
  assert.deepEqual(new Recorder().end(100), []);
});
for (const mode of ["tempo", "wait"] as const) test(`a session hands over what was played (${mode})`, () => {
  const m = score({ R: "C4 D4 E4 F4 | G4 F4 E4 D4", L: "C3:4 | G3:4" }), r = rig(m, { mode }); r.session.start(); r.run(6, perform(m, ["R", "L"], 1)); assert.equal(r.passes.length, 1); assert.equal(r.passes[0].whole, true);
  const t = r.takes[0], mine = t.filter((_, i) => i % 4 === 1).sort(); assert.deepEqual(mine, m.notes.map((x) => x.midi).sort()); assert.equal(t[0], 0);
  if (mode === "tempo") for (const [i, x] of [...m.notes].sort((a, b) => a.ms - b.ms).entries()) assert.ok(Math.abs(t[i * 4] - x.ms) < 30, `${t[i * 4]} ${x.ms}`);
});
test("a passage is not a whole pass, and each turn of a loop has its own notes", () => {
  const m = score({ R: "C4 D4 E4 F4 | G4 F4 E4 D4" }), r = rig(m, { mode: "tempo", range: { from: 0, to: 0 }, loop: true }); r.session.start(); r.run(5.5, perform(score({ R: "C4 D4 E4 F4 | C4 D4 E4 F4" }), ["R"], 1));
  assert.ok(r.passes.length >= 2); assert.ok(r.passes.every((p) => !p.whole)); assert.equal(r.takes[0].length, 16); assert.equal(r.takes[1].length, 16);
});
test("a take is played back whole, in order, and stops when told", () => {
  const b = new Bench(), clock: (() => void)[] = []; let ended = 0; b.t = 1; const p = new TakePlayer(b, () => ended++, (f) => { clock.push(f); return 1 as never; }, () => { clock.length = 0; });
  const notes = [0, 60, 80, 200, 500, 64, 70, 300]; assert.equal(lengthOf(notes), 800); p.play(notes); for (let i = 0; i < 60; i++) { b.t += 0.025; clock[0]?.(); }
  assert.equal(ended, 1); assert.equal(p.playing, false); p.play(notes); p.stop(); assert.equal(p.playing, false); assert.equal(ended, 1);
});

/* The week and the goal */
const progress = (o: Partial<Progress>): Pick<Progress, "days" | "log" | "levels" | "reviews"> => ({ days: [], log: [], levels: [], reviews: [], ...o });
const entry = (piece: string, when: number, accuracy: number, o: Partial<LogEntry> = {}): LogEntry => ({ piece, at: when, accuracy, stars: 1, speed: 0.8, mode: "tempo", hands: "LR", whole: true, ...o });
test("the week says what happened and invents nothing", () => {
  const from = at(2026, 3, 2, 0), r = recapOf(progress({
    days: [{ day: "2026-03-02", seconds: 900 }, { day: "2026-03-08", seconds: 600 }, { day: "2026-03-09", seconds: 5000 }, { day: "2026-03-04", seconds: 20 }],
    levels: [{ day: "2026-02-20", levels: { right: 2, left: 2 } }, { day: "2026-03-03", levels: { right: 2.2, left: 2.6 } }, { day: "2026-03-08", levels: { right: 2.5, left: 2 } }, { day: "2026-03-09", levels: { right: 9 } }],
    log: [entry("a", at(2026, 3, 7), 91), entry("a", at(2026, 2, 20), 70), entry("b", at(2026, 3, 7), 99, { hands: "R" }), entry("b", at(2026, 3, 3), 60), entry("c", at(2026, 3, 7), 99, { speed: 0.5 }), entry("c", at(2026, 3, 3), 50)],
    reviews: [{ piece: "a", step: 0, due: 0, seen: 0, was: 0, since: at(2026, 3, 7) }, { piece: "z", step: 0, due: 0, seen: 0, was: 0, since: at(2026, 3, 9, 1) }] }), from);
  assert.equal(r.minutes, 25); assert.equal(r.days, 2); assert.deepEqual(r.skills, [{ skill: "right", from: 2, to: 2.5 }]); assert.deepEqual(r.best, { piece: "a", from: 70, to: 91 }); assert.deepEqual(r.mastered, ["a"]);
  assert.deepEqual(recapOf(progress({}), from), { minutes: 0, days: 0, sessions: 0, skills: [], best: null, mastered: [] });
});
test("the next goal: the level above, how far, and the weakest of what counts", () => {
  const p = profileOf({ experience: "some", sessions: [], exercises: [{ type: "treble", level: 1, right: 5, total: 20, best: 25, rounds: 6, last: 1 }], lessonsDone: 0, lessonsTotal: 85, piece: () => undefined }), g = nextGoal(p, [{ stars: 5, level: 3 }, { stars: 1, level: 5 }, { stars: 4, level: 2 }])!;
  assert.equal(g.level, Math.floor(p.overall) + 1); assert.ok(g.missing > 0 && g.missing <= 1 && g.share >= 0 && g.share < 1); assert.equal(g.skill, "reading"); assert.equal(nextGoal({ ...p, overall: 10 }, []), null);
  assert.equal(nextGoal({ ...p, overall: 2.4 }, [{ stars: 5, level: 3 }, { stars: 1, level: 5 }, { stars: 4, level: 2 }])!.pieces, 1);
});

/* Saved */
test("the store keeps the first and the latest whole pass, reviews and levels, and forgets them on request", () => {
  let now = at(2026, 1, 5); const s = new Store(path.join(dir, `${++n}.db`), () => now), N = [0, 60, 80, 100];
  s.addSession("a", res({ whole: false, accuracy: 10 }), N); assert.deepEqual(s.takesOf("a"), { first: null, last: null }); s.addSession("a", res({ accuracy: 60, stars: 1 }), N); assert.equal(s.takesOf("a").first!.accuracy, 60); assert.equal(s.takesOf("a").last, null);
  s.addSession("a", res({ accuracy: 80, stars: 4 }), N); now += H; let p = s.addSession("a", res({ accuracy: 97, hands: ["R", "L"] }), [5, 61, 80, 100]); const t = s.takesOf("a"); assert.equal(t.first!.accuracy, 60); assert.equal(t.last!.accuracy, 97); assert.deepEqual(t.last!.notes, [5, 61, 80, 100]);
  assert.deepEqual(p.reviews.map((r) => [r.piece, r.step, r.due]), [["a", 0, at(2026, 1, 8, 0)]]); assert.deepEqual(p.log.map((l) => [l.accuracy, l.whole, l.hands]), [[97, true, "LR"], [80, true, "R"], [60, true, "R"], [10, false, "R"]]);
  assert.equal(s.addSession("st.five.1", res(), N).reviews.length, 1); now = at(2026, 1, 9); assert.equal(s.addSession("a", res()).reviews[0].step, 1);
  s.levelsSet({ overall: 2 }); p = s.levelsSet({ overall: 2.1 }); assert.deepEqual(p.levels, [{ day: "2026-01-09", levels: { overall: 2.1 } }]); now = at(2026, 3, 9); assert.equal(s.progress().log.length, 0, "the log looks back five weeks");
  p = s.reset(); assert.deepEqual([p.reviews, p.levels, p.log], [[], [], []]); assert.equal(s.takesOf("a").first, null); s.close();
});
test("data of the version before gain their reviews and lose nothing", () => {
  const f = path.join(dir, `${++n}.db`), s = new Store(f, () => at(2026, 1, 5)); s.addSession("a", res()); s.addSession("b", res({ stars: 1 })); s.addSession("st.five.1", res()); s.close();
  const db = new DatabaseSync(f); db.exec("UPDATE pieces SET stars=3 WHERE stars=5; DROP TABLE reviews; DROP TABLE takes; DROP TABLE levels; DROP TABLE theory; DROP TABLE edits; DROP TABLE peers; DROP TABLE annotations; DROP TABLE performances; ALTER TABLE pieces DROP COLUMN mark; PRAGMA user_version=2"); db.close();
  const again = new Store(f, () => at(2026, 1, 9)), p = again.progress(); assert.deepEqual(p.reviews.map((r) => r.piece), ["a"]); assert.equal(p.pieces.length, 3); assert.equal(dueToday(p.reviews, at(2026, 1, 9)).length, 1); again.close();
});
