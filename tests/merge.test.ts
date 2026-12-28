import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { Store } from "../electron/store";
import type { PracticeResult } from "../src/engine/practice";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-merge-")); let n = 0, clock = Date.UTC(2026, 11, 1, 10);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const open = () => new Store(path.join(dir, `${++n}`, "db.sqlite"), () => (clock += 1000));
const res = (o: Partial<PracticeResult> = {}): PracticeResult => ({ mode: "tempo", hands: ["R"], speed: 1, from: 0, to: 3, total: 10, hit: 10, missed: 0, wrong: 0, accuracy: 100, rhythm: 90, dynamics: null, pedal: null, score: 90, stars: 4, biasMs: 1, bars: [], seconds: 30, whole: true, ...o });
const wire = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** As it is done over the network: the one that joins sends, the other answers, and missing scores go last. */
function sync(phone: Store, mac: Store, fresh = false, a = "phone", b = "mac") {
  const first = wire(phone.bundle(a, [], fresh)); mac.take(b, first); phone.take(a, wire(mac.bundle(b, phone.scoresHere())));
}
const view = (s: Store) => { const p = s.progress(), by = <T,>(x: T[], k: (y: T) => string) => [...x].sort((a, b) => (k(a) < k(b) ? -1 : 1)); return { pieces: by(p.pieces, (x) => x.piece), lessons: by(p.lessons, (x) => x.id), theory: by(p.theory, (x) => x.id), exercises: by(p.exercises, (x) => x.type + x.level), days: p.days, sessions: p.recent.map((x) => `${x.piece} ${x.at}`), reviews: by(p.reviews, (x) => x.piece), collections: by(p.collections.map((c) => ({ id: c.id, name: c.name, pieces: [...c.pieces].sort() })), (x) => x.id), imports: by(p.imports.map((x) => x.id), (x) => x), tutor: p.tutor.map((x) => ({ at: x.at, done: x.done, study: x.study })), achievements: by(p.achievements.map((x) => x.id), (x) => x), goal: s.settings().goalMinutes, takes: p.pieces.map((x) => x.piece).sort().map((x) => s.takesOf(x)) }; };
const score = (k: number) => ({ title: `Mía ${k}`, composer: "", data: new Uint8Array([60, k, 200, 0, 255]), analysis: { print: `p${k}` } }) as never;

test("merge: both keep everything, minutes add up, and doing it again changes nothing", () => {
  const mac = open(), phone = open();
  mac.addActivity(600); mac.addSession("a", res(), [60]); mac.lessonDone("l1", 3); mac.exerciseDone("find", 1, 8, 10); mac.setPiece({ piece: "f", favourite: true });
  phone.addActivity(120); phone.addSession("a", res({ score: 97, stars: 5, seconds: 40 }), [62]); phone.lessonDone("l1", 5); phone.lessonDone("l2", 4); phone.exerciseDone("find", 1, 5, 10); const mine = phone.importAdd(score(1)).id;
  sync(phone, mac); assert.deepEqual(view(phone), view(mac)); const p = mac.progress(), a = p.pieces.find((x) => x.piece === "a")!;
  assert.equal(p.days[0].seconds, 720); assert.equal(a.plays, 2); assert.equal(a.seconds, 70); assert.equal(a.stars, 5); assert.equal(p.lessons.length, 2); assert.equal(p.lessons.find((l) => l.id === "l1")!.stars, 5); assert.equal(p.exercises[0].right, 13); assert.equal(p.exercises[0].total, 20); assert.equal(p.recent.length, 2);
  assert.deepEqual([...mac.importRead(mine)], [60, 1, 200, 0, 255]); assert.deepEqual(phone.takesOf("a").first?.notes, [60]); assert.deepEqual(mac.takesOf("a").last?.notes, [62]);
  const was = view(mac); for (let i = 0; i < 3; i++) sync(phone, mac); assert.deepEqual(view(mac), was); assert.deepEqual(view(phone), was);
  phone.addActivity(60); sync(phone, mac); assert.equal(mac.progress().days[0].seconds, 780); mac.addActivity(30); sync(phone, mac); assert.equal(phone.progress().days[0].seconds, 810); mac.close(); phone.close();
});
test("merge: an answer that never arrives does not count anything twice", () => {
  const mac = open(), phone = open(); phone.addActivity(100); mac.addActivity(50);
  mac.take("mac", wire(phone.bundle("phone"))); mac.take("mac", wire(phone.bundle("phone"))); phone.addActivity(10); sync(phone, mac); assert.equal(mac.progress().days[0].seconds, 160); assert.equal(phone.progress().days[0].seconds, 160); mac.close(); phone.close();
});
test("merge: the latest change wins, also when it was to undo", () => {
  const mac = open(), phone = open(); mac.setPiece({ piece: "x", favourite: true }); mac.theoryRead("t1", true); const c = mac.collectionSave("Domingo").id; mac.collectionPut(c, "x", true); mac.collectionPut(c, "y", true); const id = mac.importAdd(score(2)).id; mac.addSession(id, res()); sync(phone, mac);
  assert.deepEqual(view(phone), view(mac)); assert.equal(phone.progress().theory.length, 1);
  phone.setPiece({ piece: "x", favourite: false }); phone.theoryRead("t1", false); phone.collectionPut(c, "y", false); phone.collectionSave("Lunes", c); phone.importRemove(id); sync(phone, mac);
  for (const s of [mac, phone]) { const p = s.progress(); assert.equal(p.pieces.find((q) => q.piece === "x")!.favourite, false); assert.equal(p.theory.length, 0); assert.deepEqual(p.collections[0].pieces, ["x"]); assert.equal(p.collections[0].name, "Lunes"); assert.equal(p.imports.length, 0); assert.ok(!p.recent.some((q) => q.piece === id)); }
  mac.collectionRemove(c); sync(phone, mac); assert.equal(phone.progress().collections.length, 0); mac.importAdd(score(2)); sync(phone, mac); assert.equal(phone.progress().imports.length, 1); mac.close(); phone.close();
});
test("merge: a device that joins takes the goals there were, and keeps its own language", () => {
  const mac = open(), phone = open(); mac.setSettings({ language: "es", goalMinutes: 30 }); mac.lessonsKnown(["l1", "l2"]); phone.setSettings({ language: "fr", goalMinutes: 5 }); phone.lessonsKnown([]);
  sync(phone, mac, true); assert.equal(mac.settings().goalMinutes, 30); assert.equal(phone.settings().goalMinutes, 30); assert.equal(phone.settings().language, "fr"); assert.deepEqual(phone.progress().lessons.map((l) => l.id).sort(), ["l1", "l2"]);
  phone.setSettings({ goalMinutes: 20 }); sync(phone, mac); assert.equal(mac.settings().goalMinutes, 20); mac.close(); phone.close();
});
test("merge: a backup of one opened in the other is not counted twice", () => {
  const mac = open(), phone = open(); mac.addActivity(300); mac.addSession("a", res()); mac.bundle("mac"); const copy = path.join(dir, "copy.db"); mac.backup(copy); phone.restore(copy); phone.addActivity(60);
  sync(phone, mac); assert.equal(mac.progress().days[0].seconds, 360); assert.equal(phone.progress().days[0].seconds, 360); assert.equal(mac.progress().pieces[0].plays, 1); mac.close(); phone.close();
});
test("merge: three devices, in any order, end up the same", () => {
  let seed = 7; const dice = (k: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % k;
  const mac = open(), others = [open(), open()], names = ["phone", "tablet"], all = [mac, ...others]; let total = 0;
  for (let i = 0; i < 150; i++) { const s = all[dice(3)], p = `p${dice(4)}`;
    [() => { total += 10; s.addActivity(10); }, () => s.addSession(p, res({ stars: (1 + dice(5)) as 5, score: 50 + dice(50) }), [dice(80)]), () => s.lessonDone(`l${dice(5)}`, 1 + dice(5)), () => s.setPiece({ piece: p, favourite: dice(2) === 1 }), () => s.theoryRead(`t${dice(3)}`, dice(2) === 1), () => s.exerciseDone("find", 1 + dice(3), dice(10), 10), () => { const c = s.progress().collections; if (!c.length || dice(4) === 0) s.collectionSave(`c${i}`); else if (dice(5) === 0) s.collectionRemove(c[0].id); else s.collectionPut(c[0].id, p, dice(2) === 1); }, () => { const m = s.progress().imports; if (m.length && dice(2)) s.importRemove(m[0].id); else s.importAdd(score(10 + dice(4))); }, () => { const k = dice(2); sync(others[k], mac, false, names[k]); }][dice(9)](); }
  for (let r = 0; r < 2; r++) others.forEach((o, k) => sync(o, mac, false, names[k])); assert.deepEqual(view(others[0]), view(mac)); assert.deepEqual(view(others[1]), view(mac)); assert.equal(mac.progress().days.reduce((x, d) => x + d.seconds, 0), total); for (const s of all) s.close();
});
test("merge: what there was before the app could do this also reaches the other device", () => {
  const old = open(); old.setPiece({ piece: "f", favourite: true }); old.theoryRead("t", true); const c = old.collectionSave("«Mías» y \"más\"").id; old.collectionPut(c, "f", true); old.importAdd(score(3)); old.addActivity(90); old.setSettings({ goalMinutes: 45 }); old.close();
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite"), db = new DatabaseSync(old.file); db.exec("DROP TABLE edits; DROP TABLE peers; DROP TABLE annotations; DROP TABLE performances; ALTER TABLE pieces DROP COLUMN mark; PRAGMA user_version=5"); db.close();
  const mac = new Store(old.file, () => (clock += 1000)), phone = open(); sync(phone, mac, true); assert.deepEqual(view(phone), view(mac)); const p = phone.progress(); assert.equal(p.pieces[0].favourite, true); assert.equal(p.theory.length, 1); assert.equal(p.collections[0].name, "«Mías» y \"más\""); assert.deepEqual(p.collections[0].pieces, ["f"]); assert.equal(p.imports.length, 1); assert.equal(p.days[0].seconds, 90); assert.equal(phone.settings().goalMinutes, 45); mac.close(); phone.close();
});
test("merge: pencil marks follow the latest change, and performances travel once", () => {
  const mac = open(), phone = open(), hard = { piece: "a", kind: "hard" as const, from: 2, to: 4 };
  const { id } = mac.noteSave(hard); mac.noteSave({ piece: "a", kind: "finger", from: 1, to: 1, note: "1:R:0:60", finger: 3 }); phone.performanceAdd({ piece: "a", kind: "free", notes: [0, 60, 70, 300], facts: { seconds: 1, notes: 1 } }); sync(phone, mac);
  assert.deepEqual(phone.progress().notes, mac.progress().notes); assert.equal(phone.progress().notes.length, 2); const p = mac.performancesOf("a"); assert.deepEqual(p, phone.performancesOf("a")); assert.deepEqual(mac.performanceRead(p[0].id), [0, 60, 70, 300]);
  assert.equal(phone.noteSave(hard).id, id, "the same bars twice are one mark"); phone.noteRemove(id); mac.performanceRemove(p[0].id); sync(phone, mac); sync(phone, mac); for (const s of [mac, phone]) { assert.deepEqual(s.progress().notes.map((n) => n.kind), ["finger"]); assert.deepEqual(s.performancesOf("a"), []); }
  assert.equal(mac.bundle("mac", [], false).performances!.length, 0); mac.performanceAdd({ piece: "a", kind: "stage", notes: [0, 1, 1, 1], facts: { seconds: 1, notes: 1 } }); assert.equal("data" in mac.bundle("mac", mac.scoresHere()).performances![0], false);
  for (let i = 0; i < 25; i++) phone.performanceAdd({ piece: "a", kind: "free", notes: [i, 60, 70, 300], facts: { seconds: i, notes: 1 } }); sync(phone, mac); assert.equal(phone.performancesOf("a").length, 20); assert.deepEqual(mac.performancesOf("a"), phone.performancesOf("a")); mac.close(); phone.close();
});
test("merge: half stars travel, and a device that does not know them still sends and keeps the whole ones", () => {
  const mac = open(), phone = open(), stars = (s: Store) => s.progress().pieces.find((x) => x.piece === "a")!.stars; mac.addSession("a", res({ stars: 4.5 }), [60]); mac.addSession("a", res({ stars: 3.5 }), [60]); assert.equal(stars(mac), 4.5);
  sync(phone, mac); assert.equal(stars(phone), 4.5); assert.ok(!mac.progress().achievements.some((a) => a.id === "five-stars"));
  const old = wire(phone.bundle("phone")) as unknown as { pieces: Record<string, unknown>[] }; assert.equal(old.pieces[0].stars, 4, "an old one reads whole stars"); for (const p of old.pieces) { delete p.mark; p.stars = 5; }
  mac.take("phone", old as never); assert.equal(stars(mac), 5); for (const s of [mac, phone]) s.close();
});
