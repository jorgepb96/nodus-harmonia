import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Store, streakOf, dayOf } from "../electron/store";
import type { PracticeResult } from "../src/engine/practice";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-store-")); let n = 0;
const DAY = 86400000;
const open = (now = () => Date.now()) => new Store(path.join(dir, `${++n}`, "db.sqlite"), now);
const res = (o: Partial<PracticeResult> = {}): PracticeResult => ({ mode: "tempo", hands: ["R"], speed: 1, from: 0, to: 3, total: 10, hit: 10, missed: 0, wrong: 0, accuracy: 100, rhythm: 90, dynamics: null, pedal: null, score: 97, stars: 5, biasMs: 1, bars: [], seconds: 31.4, ...o });
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("settings merge deeply and survive closing", () => {
  const s = open(); s.setSettings({ language: "en", volumes: { metronome: 0.1 } as never }); s.setSettings({ midi: { inputName: "Piano" } as never });
  s.close(); const again = new Store(s.file), x = again.settings();
  assert.equal(x.language, "en"); assert.equal(x.volumes.metronome, 0.1); assert.equal(x.volumes.performance, 0.85); assert.equal(x.midi.inputName, "Piano"); assert.equal(x.midi.outChannel, 1); again.close();
});
test("the best result is kept whatever comes after", () => {
  const s = open(); s.addSession("a", res()); const p = s.addSession("a", res({ score: 40, stars: 0, speed: 0.6 })).pieces[0];
  assert.equal(p.best, 97); assert.equal(p.stars, 5); assert.equal(p.plays, 2); assert.equal(p.speed, 0.6); assert.equal(p.seconds, 62); assert.equal(s.sessionsOf("a").length, 2); assert.equal(s.sessionsOf("a")[0].result.score, 40); s.close();
});
test("favourites and the place do not invent results", () => {
  const s = open(), p = s.setPiece({ piece: "b", favourite: true }).pieces[0]; assert.equal(p.favourite, true); assert.equal(p.plays, 0); assert.equal(p.stars, 0); assert.equal(s.setPiece({ piece: "b", favourite: false }).pieces[0].favourite, false); s.close();
});
test("streak: consecutive days, today still open, broken by a gap", () => {
  const t = new Date(2026, 2, 30, 23, 50).getTime(), days = (...k: number[]) => new Set(k.map((i) => dayOf(t - i * DAY)));
  assert.equal(streakOf(days(0, 1, 2), t), 3); assert.equal(streakOf(days(1, 2), t), 2); assert.equal(streakOf(days(2, 3), t), 0); assert.equal(streakOf(new Set(), t), 0);
  // Across the change of hour at the end of March and October.
  assert.equal(streakOf(new Set(Array.from({ length: 10 }, (_, i) => { const d = new Date(2026, 9, 28 - i, 12); return dayOf(d.getTime()); })), new Date(2026, 9, 28, 0, 5).getTime()), 10);
});
test("achievements follow from what was done, once each", () => {
  let now = new Date(2026, 0, 1, 10).getTime(); const s = open(() => now);
  for (let i = 0; i < 7; i++) { s.addActivity(900); now += DAY; }
  s.lessonDone("l1", 3); s.addSession("a", res()); s.exerciseDone("find", 1, 10, 10); s.addSession("a", res());
  const got = s.progress().achievements.map((a) => a.id); for (const id of ["first-lesson", "first-piece", "three-stars", "streak-3", "streak-7", "hours-1"]) assert.ok(got.includes(id), id);
  assert.equal(new Set(got).size, got.length); assert.ok(!got.includes("streak-30")); s.close();
});
test("exercises add up by type and level", () => {
  const s = open(); s.exerciseDone("find", 1, 8, 10); s.exerciseDone("find", 1, 10, 10); const e = s.exerciseDone("find", 2, 5, 10).exercises;
  assert.deepEqual(e.map((x) => [x.level, x.right, x.total, x.best, x.rounds]), [[1, 18, 20, 100, 2], [2, 5, 10, 50, 1]]); s.close();
});
const analysis = (print: string) => ({ print, notes: 10, level: 2 }) as never;
test("imported scores: stored whole, never twice, removed with their results", () => {
  const s = open(), data = Buffer.from("<score-partwise/>"), a = s.importAdd({ title: "T", composer: "C", analysis: analysis("x"), data });
  assert.equal(a.duplicate, false); assert.equal(Buffer.from(s.importRead(a.id)).toString(), "<score-partwise/>");
  assert.deepEqual([s.importAdd({ title: "T2", composer: "", analysis: analysis("y"), data }).duplicate, s.importAdd({ title: "T3", composer: "", analysis: analysis("x"), data: Buffer.from("other bytes, same music") }).duplicate], [true, true]);
  s.addSession(a.id, res()); const p = s.importRemove(a.id); assert.equal(p.imports.length, 0); assert.equal(p.pieces.length, 0); assert.throws(() => s.importRead(a.id)); s.close();
});
test("a backup is complete and restoring it brings everything back", () => {
  const s = open(); s.addSession("a", res()); s.lessonDone("l", 2); const b = path.join(dir, "copy.harmonia"); s.backup(b);
  s.reset(); assert.equal(s.progress().lessons.length, 0); s.restore(b); assert.equal(s.progress().lessons.length, 1); assert.equal(s.progress().pieces[0].stars, 5); s.close();
});
test("a broken or foreign file is refused and the data stay as they were", () => {
  const s = open(); s.lessonDone("l", 2); const bad = path.join(dir, "bad"); fs.writeFileSync(bad, "nothing"); assert.throws(() => s.restore(bad), /no es una copia válida/);
  const cut = path.join(dir, "cut"); s.backup(cut); fs.truncateSync(cut, 6000); assert.throws(() => s.restore(cut)); assert.equal(s.progress().lessons.length, 1); s.close();
});
test("data from a newer version are not touched", () => {
  const s = open(); s.close(); const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite"); const db = new DatabaseSync(s.file); db.exec("PRAGMA user_version=99"); db.close(); assert.throws(() => new Store(s.file), /versión más reciente/);
});
test("reset clears progress and keeps settings and imported scores", () => {
  const s = open(); s.setSettings({ goalMinutes: 40 }); s.importAdd({ title: "T", composer: "", analysis: analysis("z"), data: Buffer.from("z") }); s.lessonDone("l", 1); const p = s.reset(); assert.equal(p.lessons.length, 0); assert.equal(p.imports.length, 1); assert.equal(s.settings().goalMinutes, 40); s.close();
});
test("topics of the theory are marked once, unmarked, copied and reset", () => {
  const s = open(); s.theoryRead("vibration", true); s.theoryRead("vibration", true); s.theoryRead("staff", true); assert.deepEqual(s.progress().theory.map((x) => x.id).sort(), ["staff", "vibration"]);
  assert.deepEqual(s.theoryRead("staff", false).theory.map((x) => x.id), ["vibration"]); assert.equal(s.reset().theory.length, 0); s.close();
});
const request = { language: "es", kind: "piece", idea: "mar", level: 2 } as never;
test("a piece of the composer goes to its collection and remembers how it was asked for", () => {
  const s = open(), a = s.importAdd({ title: "Marea", composer: "", analysis: analysis("ai1"), data: Buffer.from("ai1"), ai: { model: "OpenRouter · x", note: "n", request, piece: "{}" }, collection: "ai" });
  assert.deepEqual(a.progress.collections.map((c) => [c.id, c.name, c.pieces]), [["ai", "", [a.id]]]); assert.equal(a.progress.imports[0].ai!.model, "OpenRouter · x");
  const c = s.collectionSave("Para el recital"); s.collectionPut(c.id, "elise", true); s.collectionPut(c.id, a.id, true); s.collectionPut(c.id, a.id, true);
  assert.deepEqual(s.progress().collections[1].pieces, [a.id, "elise"]); assert.equal(s.collectionSave("Recital", c.id).progress.collections[1].name, "Recital"); assert.throws(() => s.collectionPut("nope", "x", true), /ya no existe/);
  const lost = s.importAdd({ title: "Z", composer: "", analysis: analysis("ai2"), data: Buffer.from("ai2"), collection: "gone" }); assert.ok(lost.progress.collections[0].pieces.includes(lost.id)); s.importRemove(lost.id); const gone = s.importRemove(a.id); assert.deepEqual(gone.collections.map((x) => x.pieces), [[], ["elise"]]); assert.equal(s.collectionRemove(c.id).collections.length, 1); s.close();
});
test("tutor sessions keep the best of each drill", () => {
  const s = open(), x = s.tutorAdd({ model: "m", goal: "g", session: { title: "S", drills: [{}, {}] } as never }); s.tutorSet({ id: x.id, drill: 1, right: 6 }); const p = s.tutorSet({ id: x.id, drill: 1, right: 4 }); s.tutorSet({ id: x.id, drill: 9, right: 4 });
  assert.deepEqual(p.tutor[0].done, [null, 6]); assert.equal(s.tutorSet({ id: x.id, study: "my-1" }).tutor[0].study, "my-1"); assert.equal(s.tutorRemove(x.id).tutor.length, 0); s.close();
});
test("data of the first version are brought up to date without losing anything", () => {
  const s = open(); s.lessonDone("l", 2); s.importAdd({ title: "T", composer: "", analysis: analysis("old"), data: Buffer.from("old") }); s.close();
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite"), db = new DatabaseSync(s.file); db.exec("DROP TABLE generated; DROP TABLE collection_items; DROP TABLE collections; DROP TABLE tutor; DROP TABLE reviews; DROP TABLE takes; DROP TABLE levels; DROP TABLE theory; DROP TABLE edits; DROP TABLE peers; DROP TABLE annotations; DROP TABLE performances; ALTER TABLE pieces DROP COLUMN mark; PRAGMA user_version=1"); db.close();
  const again = new Store(s.file), p = again.progress(); assert.equal(p.lessons.length, 1); assert.equal(p.imports[0].title, "T"); assert.equal(p.imports[0].ai, undefined); assert.deepEqual(p.collections, []); again.close();
});
test("what one knew before is kept apart from what is done in the app", () => {
  const s = new Store(path.join(fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-known-")), "a.db"));
  s.lessonDone("beat", 3); let p = s.lessonsKnown(["beat", "staff", "lines"]); assert.deepEqual(p.lessons.map((l) => [l.id, l.stars]).sort(), [["beat", 3], ["lines", 0], ["staff", 0]]); assert.ok(!p.achievements.some((a) => a.id === "lessons-10"));
  p = s.lessonsKnown(["lines"]); assert.deepEqual(p.lessons.map((l) => l.id).sort(), ["beat", "lines"]);
  p = s.lessonDone("lines", 2); const l = p.lessons.find((x) => x.id === "lines")!; assert.equal(l.stars, 2); assert.ok(l.at > 0); s.close();
});
test("three stars become five, by the best mark of each piece", () => {
  const s = open(); for (const [id, score, stars] of [["a", 97, 3], ["b", 84, 2], ["c", 74, 1], ["d", 61, 1], ["e", 30, 0]] as const) s.addSession(id, res({ score, stars, whole: true }), [1, 2]); s.lessonDone("beat", 3); s.lessonDone("rests", 2); s.lessonDone("lines", 1); s.lessonsKnown(["staff"]); s.close();
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite"), db = new DatabaseSync(s.file); db.exec("DROP TABLE edits; DROP TABLE peers; DROP TABLE annotations; DROP TABLE performances; ALTER TABLE pieces DROP COLUMN mark; PRAGMA user_version=4"); db.close();
  const t = new Store(s.file), p = t.progress(), of = (l: { stars: number }[], k: string) => Object.fromEntries(l.map((x) => [(x as unknown as Record<string, string>)[k], x.stars]));
  assert.deepEqual(of(p.pieces, "piece"), { a: 5, b: 4, c: 3, d: 2, e: 0 }); assert.deepEqual(of(p.lessons, "id"), { beat: 5, rests: 3, lines: 2, staff: 0 });
  assert.deepEqual(Object.fromEntries(p.recent.map((x) => [x.piece, x.result.stars])), { a: 5, b: 4, c: 3, d: 2, e: 0 }); assert.equal(t.takesOf("a").first!.stars, 5); t.close();
});
test("sound starts on the keyboard, also for whoever had the old first choice saved, and what is chosen stays", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-output-")), file = path.join(dir, "harmonia.db"); let s = new Store(file); assert.equal(s.settings().output, "piano"); s.setSettings({ goalMinutes: 20 }); s.close();
  const db = new DatabaseSync(file), old = JSON.parse((db.prepare("SELECT value FROM meta WHERE key='settings'").get() as { value: string }).value); delete old.outputSet; db.prepare("UPDATE meta SET value=? WHERE key='settings'").run(JSON.stringify({ ...old, output: "computer" })); db.close();
  s = new Store(file); assert.equal(s.settings().output, "piano"); s.setSettings({ output: "computer" }); s.close(); s = new Store(file); assert.equal(s.settings().output, "computer"); s.setSettings({ goalMinutes: 30 }); assert.equal(s.settings().output, "computer"); s.close();
});
test("the way into a piece and the reading exam are read back from the results", () => {
  let at = 1000; const s = open(() => at++); s.addSession("a", res({ mode: "wait", span: { from: 0, to: 3 }, accuracy: 96 })); s.addSession("a", res({ hands: ["R", "L"], whole: true, alone: true, speed: 0.8 })); s.addSession("a", res()); s.addSession("b", res({ span: { from: 4, to: 11 }, sight: { week: "2026-W52", n: 2, level: 3.5 }, score: 81 }));
  assert.deepEqual(s.pathOf("a"), [{ at: 1001, mode: "wait", hands: "R", accuracy: 96, speed: 1, from: 0, to: 3, alone: false }, { at: s.pathOf("a")[1].at, mode: "tempo", hands: "RL", accuracy: 100, speed: 0.8, from: 0, to: 100000, alone: true }].map((x, i) => ({ ...x, at: s.pathOf("a")[i].at })));
  const l = s.sightLog(); assert.equal(l.length, 1); assert.deepEqual({ ...l[0], at: 0 }, { piece: "b", at: 0, score: 81, accuracy: 100, rhythm: 90, week: "2026-W52", n: 2, level: 3.5, from: 4, to: 11 }); s.close();
});
test("whoever had silenced the voice is not cheered on after the switch was split in two", () => {
  const s = open(); assert.equal(s.settings().cheer, true); s.setSettings({ voice: false }); assert.equal(s.settings().cheer, true); s.close();
  const db = new DatabaseSync(s.file), old = JSON.parse((db.prepare("SELECT value FROM meta WHERE key='settings'").get() as { value: string }).value) as Record<string, unknown>; delete old.cheer; db.prepare("UPDATE meta SET value=? WHERE key='settings'").run(JSON.stringify(old)); db.close();
  const again = new Store(s.file); assert.equal(again.settings().voice, false); assert.equal(again.settings().cheer, false); again.close();
});
