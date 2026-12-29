/** Progress, settings and imported scores, in one SQLite file on this computer. */
import { DatabaseSync, type StatementSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { AI_COLLECTION, DEFAULT_SETTINGS, STUDY_COLLECTION, type Collection, type ExerciseStat, type Generated, type ImportInput, type ImportedPiece, type Progress, type LevelDay, type LogEntry, type Session, type Settings, type Take, type Takes, type TutorSession } from "../shared/api";
import { fewer, forget, Merge, PENCIL, SHARED, TABLES, type Bundle, type Value } from "./merge";
import type { PracticeResult } from "../src/engine/practice";
import type { Attempt } from "../src/engine/path";
import { NOTE_LENGTH, type Annotation, type NewAnnotation } from "../shared/annotations";
import type { Performance } from "../shared/performances";
import type { SightEntry } from "../src/engine/sight";
import { inTime, RHYTHM_TO_MASTER } from "../src/engine/tolerance.ts";
import { GOOD_STARS } from "../shared/stars.ts";

const SCHEMA = 8;
/** Every lesson of the course; a test keeps it in step. */
export const WHOLE_COURSE = 489;
const DDL = `
CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
CREATE TABLE pieces(piece TEXT PRIMARY KEY, favourite INTEGER NOT NULL DEFAULT 0, best REAL NOT NULL DEFAULT 0, stars INTEGER NOT NULL DEFAULT 0,
  plays INTEGER NOT NULL DEFAULT 0, seconds INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, speed REAL NOT NULL DEFAULT 1, bar INTEGER NOT NULL DEFAULT 0) STRICT;
CREATE TABLE sessions(id INTEGER PRIMARY KEY, piece TEXT NOT NULL, at INTEGER NOT NULL, result TEXT NOT NULL) STRICT;
CREATE INDEX sessions_piece ON sessions(piece, at DESC);
CREATE TABLE lessons(id TEXT PRIMARY KEY, at INTEGER NOT NULL, stars INTEGER NOT NULL) STRICT;
CREATE TABLE exercises(type TEXT NOT NULL, level INTEGER NOT NULL, right INTEGER NOT NULL, total INTEGER NOT NULL, best REAL NOT NULL, rounds INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(type, level)) STRICT;
CREATE TABLE days(day TEXT PRIMARY KEY, seconds INTEGER NOT NULL) STRICT;
CREATE TABLE achievements(id TEXT PRIMARY KEY, at INTEGER NOT NULL) STRICT;
CREATE TABLE imports(id TEXT PRIMARY KEY, title TEXT NOT NULL, composer TEXT NOT NULL, added INTEGER NOT NULL, analysis TEXT NOT NULL,
  license TEXT NOT NULL, source TEXT NOT NULL, pack TEXT NOT NULL, format TEXT NOT NULL, data BLOB NOT NULL) STRICT;`;

/** What each version of the data adds to the one before. */
const STEPS: Record<number, string> = {
  // To join the data of two devices: what was changed and when, and what each one has counted.
  6: TABLES,
  // Marks on the scores, and performances kept to be heard again.
  7: PENCIL,
  // Half stars. `stars` stays whole, for what asks for four or five and for devices with an earlier version.
  8: `ALTER TABLE pieces ADD COLUMN mark REAL NOT NULL DEFAULT 0;`,
  // From three stars to five. A piece keeps its best mark, so it can be told exactly; the rest is carried over.
  5: `
UPDATE pieces SET stars=max(CASE stars WHEN 3 THEN 5 WHEN 2 THEN 4 ELSE 2 END, CASE WHEN best>=93 THEN 5 WHEN best>=80 THEN 4 WHEN best>=70 THEN 3 ELSE 2 END) WHERE stars>0;
UPDATE lessons SET stars=CASE stars WHEN 3 THEN 5 WHEN 2 THEN 3 ELSE 2 END WHERE stars>0;
UPDATE sessions SET result=json_set(result,'$.stars',CASE json_extract(result,'$.stars') WHEN 3 THEN 5 WHEN 2 THEN 4 ELSE CASE WHEN json_extract(result,'$.score')>=70 THEN 3 ELSE 2 END END) WHERE json_extract(result,'$.stars')>0;
UPDATE takes SET data=json_set(data,'$.stars',CASE json_extract(data,'$.stars') WHEN 3 THEN 5 WHEN 2 THEN 4 ELSE 2 END) WHERE json_extract(data,'$.stars')>0;`,
  4: `CREATE TABLE theory(id TEXT PRIMARY KEY, at INTEGER NOT NULL) STRICT;`,
  3: `
CREATE TABLE reviews(piece TEXT PRIMARY KEY, step INTEGER NOT NULL, due INTEGER NOT NULL, seen INTEGER NOT NULL, was INTEGER NOT NULL, since INTEGER NOT NULL) STRICT;
INSERT INTO reviews SELECT piece, 0, last + 259200000, last, 0, last FROM pieces WHERE stars=3 AND piece NOT LIKE 'st.%';
CREATE TABLE takes(piece TEXT NOT NULL, slot TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(piece, slot)) STRICT;
CREATE TABLE levels(day TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;`,
  2: `
CREATE TABLE generated(piece TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;
CREATE TABLE collections(id TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL) STRICT;
CREATE TABLE collection_items(collection TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE, piece TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(collection, piece)) STRICT;
CREATE TABLE tutor(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, data TEXT NOT NULL) STRICT;`,
};

import { dayOf, playedDays, restsOf, streakOf } from "../shared/streak.ts";
import { reviewed, type Review } from "../shared/review.ts";
export { dayOf, streakOf };

export class Store {
  private db: DatabaseSync;
  private cache = new Map<string, StatementSync>();
  constructor(readonly file: string, private now = () => Date.now()) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = this.open();
  }
  private merge = new Merge({ all: (sql, ...a) => this.q(sql).all(...a) as Record<string, Value>[], run: (sql, ...a) => { this.q(sql).run(...a); } }, () => this.now());
  private open() {
    const db = new DatabaseSync(this.file);
    db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;");
    const v = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
    if (v < SCHEMA) {
      db.exec("BEGIN IMMEDIATE");
      try { if (v === 0) db.exec(DDL); for (let n = Math.max(2, v + 1); n <= SCHEMA; n++) db.exec(STEPS[n]); db.exec(`PRAGMA user_version=${SCHEMA}`); db.exec("COMMIT"); }
      catch (e) { db.exec("ROLLBACK"); db.close(); throw e; }
    } else if (v > SCHEMA) { db.close(); throw new Error("Los datos son de una versión más reciente de Nodus Harmonia. Actualiza la aplicación para abrirlos."); }
    return db;
  }
  private q(sql: string) { let s = this.cache.get(sql); if (!s) this.cache.set(sql, (s = this.db.prepare(sql))); return s; }
  private tx<T>(f: () => T): T { this.db.exec("BEGIN IMMEDIATE"); try { const r = f(); this.db.exec("COMMIT"); return r; } catch (e) { this.db.exec("ROLLBACK"); throw e; } }
  close() { this.cache.clear(); this.db.close(); }

  settings(): Settings {
    const row = this.q("SELECT value FROM meta WHERE key='settings'").get() as { value: string } | undefined;
    const s = row ? (JSON.parse(row.value) as Partial<Settings>) : {};
    // The device was what sounded at first, and it was saved without anybody choosing it.
    if (s.output === "computer" && !s.outputSet) s.output = "piano";
    // One switch used to silence the whole voice.
    if (s.voice === false && s.cheer === undefined) s.cheer = false;
    return { ...DEFAULT_SETTINGS, ...s, volumes: { ...DEFAULT_SETTINGS.volumes, ...s.volumes }, midi: { ...DEFAULT_SETTINGS.midi, ...s.midi }, ai: { ...DEFAULT_SETTINGS.ai, ...s.ai }, mic: { ...DEFAULT_SETTINGS.mic, ...s.mic } };
  }
  setSettings(patch: Partial<Settings>, note = true): Settings {
    const cur = this.settings(), next = { ...cur, ...patch, outputSet: true, volumes: { ...cur.volumes, ...patch.volumes }, midi: { ...cur.midi, ...patch.midi }, ai: { ...cur.ai, ...patch.ai }, mic: { ...cur.mic, ...patch.mic } };
    this.q("INSERT INTO meta VALUES('settings',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(next));
    if (note) for (const k of SHARED) if (k in patch && JSON.stringify(cur[k]) !== JSON.stringify(next[k])) this.merge.mark("set", k, next[k]);
    return next;
  }
  progress(): Progress {
    return {
      pieces: (this.q("SELECT * FROM pieces").all() as Record<string, unknown>[]).map((r) => ({ ...r, stars: Math.max(Number(r.stars), Number(r.mark)), favourite: Boolean(r.favourite) })) as unknown as Progress["pieces"],
      lessons: this.q("SELECT * FROM lessons").all() as unknown as Progress["lessons"],
      theory: this.q("SELECT * FROM theory ORDER BY at").all() as unknown as Progress["theory"],
      exercises: this.q("SELECT * FROM exercises").all() as unknown as ExerciseStat[],
      imports: (this.q("SELECT id,title,composer,added,analysis,license,source,pack,format,g.data ai FROM imports LEFT JOIN generated g ON g.piece=id ORDER BY added DESC, imports.rowid DESC").all() as Record<string, string>[]).map((r) => ({ ...r, analysis: JSON.parse(r.analysis), ai: r.ai ? (JSON.parse(r.ai) as Generated) : undefined })) as unknown as ImportedPiece[],
      days: this.q("SELECT * FROM days ORDER BY day").all() as unknown as Progress["days"],
      achievements: this.q("SELECT * FROM achievements ORDER BY at").all() as unknown as Progress["achievements"],
      recent: this.sessions("SELECT * FROM sessions ORDER BY at DESC, id DESC LIMIT 60"),
      collections: this.collections(),
      tutor: (this.q("SELECT * FROM tutor ORDER BY id DESC LIMIT 40").all() as { id: number; at: number; data: string }[]).map((r) => ({ ...JSON.parse(r.data), id: r.id, at: r.at }) as TutorSession),
      reviews: this.q("SELECT * FROM reviews ORDER BY due").all() as unknown as Review[],
      log: (this.q(`SELECT piece, at, json_extract(result,'$.accuracy') accuracy, json_extract(result,'$.stars') stars, json_extract(result,'$.speed') speed, json_extract(result,'$.mode') mode,
        json_extract(result,'$.hands') hands, coalesce(json_extract(result,'$.whole'),0) whole FROM sessions WHERE at>? ORDER BY at DESC, id DESC LIMIT 2000`).all(this.now() - 35 * 864e5) as unknown as (Omit<LogEntry, "whole"> & { whole: number })[])
        .map((r) => ({ ...r, hands: (JSON.parse(r.hands) as string[]).sort().join(""), whole: r.whole === 1 })),
      levels: (this.q("SELECT * FROM (SELECT * FROM levels ORDER BY day DESC LIMIT 400) ORDER BY day").all() as { day: string; data: string }[]).map((r): LevelDay => ({ day: r.day, levels: JSON.parse(r.data) })),
      notes: (this.q("SELECT id, at, data FROM annotations ORDER BY at, rowid").all() as { id: string; at: number; data: string }[]).map((r): Annotation => ({ ...JSON.parse(r.data), id: r.id, at: r.at })),
    };
  }
  private collections(): Collection[] {
    const items = this.q("SELECT collection, piece FROM collection_items ORDER BY at DESC, rowid DESC").all() as { collection: string; piece: string }[];
    return (this.q("SELECT * FROM collections ORDER BY at, rowid").all() as { id: string; name: string; at: number }[]).map((c) => ({ ...c, pieces: items.filter((i) => i.collection === c.id).map((i) => i.piece) }));
  }
  /** Those of the app have no name of their own until the player gives them one. */
  collectionSave(name: string, id: string = randomUUID()) {
    this.q("INSERT INTO collections VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name").run(id, name.trim(), this.now()); this.merge.mark("coll", id, name.trim());
    return { id, progress: this.progress() };
  }
  /** Only the grouping goes; the scores stay in the library. */
  collectionRemove(id: string) { this.q("DELETE FROM collections WHERE id=?").run(id); this.merge.mark("coll", id, null); return this.progress(); }
  private put(id: string, piece: string) {
    if ((id === AI_COLLECTION || id === STUDY_COLLECTION) && !this.q("SELECT 1 FROM collections WHERE id=?").get(id)) { this.q("INSERT INTO collections VALUES(?,'',?)").run(id, this.now()); this.merge.mark("coll", id, ""); }
    if (!this.q("SELECT 1 FROM collections WHERE id=?").get(id)) throw new Error("Esa colección ya no existe.");
    this.q("INSERT OR IGNORE INTO collection_items VALUES(?,?,?)").run(id, piece, this.now()); this.merge.mark("item", `${id}|${piece}`, 1);
  }
  collectionPut(id: string, piece: string, on: boolean) {
    if (on) this.tx(() => this.put(id, piece)); else { this.q("DELETE FROM collection_items WHERE collection=? AND piece=?").run(id, piece); this.merge.mark("item", `${id}|${piece}`, 0); }
    return this.progress();
  }
  tutorAdd(x: Pick<TutorSession, "model" | "goal" | "session">) {
    const id = Number(this.q("INSERT INTO tutor(at,data) VALUES(?,?)").run(this.now(), JSON.stringify({ ...x, done: x.session.drills.map(() => null), study: "" })).lastInsertRowid);
    return { id, progress: this.progress() };
  }
  tutorSet(x: { id: number; drill?: number; right?: number; study?: string }) {
    const row = this.q("SELECT data FROM tutor WHERE id=?").get(x.id) as { data: string } | undefined;
    if (row) {
      const d = JSON.parse(row.data) as TutorSession;
      if (x.drill !== undefined && x.right !== undefined && x.drill < d.done.length) d.done[x.drill] = Math.max(d.done[x.drill] ?? 0, x.right);
      if (x.study !== undefined) d.study = x.study;
      this.q("UPDATE tutor SET data=? WHERE id=?").run(JSON.stringify(d), x.id);
    }
    return this.progress();
  }
  tutorRemove(id: number) { const row = this.q("SELECT at FROM tutor WHERE id=?").get(id) as { at: number } | undefined; if (row) this.merge.mark("tutor", String(row.at), 0); this.q("DELETE FROM tutor WHERE id=?").run(id); return this.progress(); }
  private sessions(sql: string, ...a: (string | number)[]): Session[] {
    return (this.q(sql).all(...a) as { id: number; piece: string; at: number; result: string }[]).map((r) => ({ ...r, result: JSON.parse(r.result) }));
  }
  sessionsOf(piece: string) { return this.sessions("SELECT * FROM sessions WHERE piece=? ORDER BY at DESC, id DESC LIMIT 30", piece); }
  /** Every time at a piece, in short: enough to tell which steps of its path are done. The oldest results did not say which bars they went through unless it was all of them. */
  pathOf(piece: string): Attempt[] {
    return (this.q(`SELECT at, json_extract(result,'$.mode') mode, json_extract(result,'$.hands') hands, json_extract(result,'$.accuracy') accuracy, json_extract(result,'$.speed') speed, coalesce(json_extract(result,'$.alone'),0) alone, json_extract(result,'$.rhythm') rhythm, json_extract(result,'$.goodMs') goodMs,
      CASE WHEN json_extract(result,'$.whole')=1 THEN 0 ELSE json_extract(result,'$.span.from') END "from", CASE WHEN json_extract(result,'$.whole')=1 THEN 100000 ELSE json_extract(result,'$.span.to') END "to"
      FROM sessions WHERE piece=? ORDER BY at`).all(piece) as (Omit<Attempt, "alone"> & { alone: number })[]).filter((r) => r.from !== null && r.to !== null).map(({ rhythm, goodMs, ...r }) => ({ ...r, ...(goodMs == null ? {} : { rhythm, goodMs }), hands: (JSON.parse(r.hands) as string[]).join(""), alone: r.alone === 1 }));
  }
  sightLog(): SightEntry[] {
    return this.q(`SELECT piece, at, json_extract(result,'$.score') score, json_extract(result,'$.accuracy') accuracy, json_extract(result,'$.rhythm') rhythm, json_extract(result,'$.sight.week') week, json_extract(result,'$.sight.n') n, json_extract(result,'$.sight.level') level,
      json_extract(result,'$.span.from') "from", json_extract(result,'$.span.to') "to" FROM sessions WHERE json_extract(result,'$.sight.n') IS NOT NULL ORDER BY at`).all().map((r) => ({ ...(r as object) })) as SightEntry[];
  }
  takesOf(piece: string): Takes {
    const get = (slot: string) => { const r = this.q("SELECT data FROM takes WHERE piece=? AND slot=?").get(piece, slot) as { data: string } | undefined; return r ? (JSON.parse(r.data) as Take) : null; };
    return { first: get("first"), last: get("last") };
  }
  noteSave({ id = randomUUID(), ...x }: NewAnnotation) {
    const note = { ...x, ...(x.text === undefined ? {} : { text: x.text.trim().slice(0, NOTE_LENGTH) }) }, was = this.q("SELECT at FROM annotations WHERE id=?").get(id) as { at: number } | undefined;
    // The same finger, or the same bars marked twice, is one mark.
    const same = was ? undefined : (this.q("SELECT id, data FROM annotations WHERE piece=?").all(x.piece) as { id: string; data: string }[]).find((r) => { const o = JSON.parse(r.data) as Annotation; return o.kind === x.kind && (x.kind === "finger" ? o.note === x.note : x.kind === "hard" && o.from === x.from && o.to === x.to); });
    const key = same?.id ?? id, at = was?.at ?? this.now(), kept = { ...note, at };
    this.q("INSERT OR REPLACE INTO annotations VALUES(?,?,?,?)").run(key, x.piece, at, JSON.stringify(kept)); this.merge.mark("note", key, kept); return { id: key, progress: this.progress() };
  }
  noteRemove(id: string) { this.q("DELETE FROM annotations WHERE id=?").run(id); this.merge.mark("note", id, null); return this.progress(); }
  performancesOf(piece: string): Performance[] { return (this.q("SELECT id, piece, at, kind, facts FROM performances WHERE piece=? ORDER BY at DESC, id DESC").all(piece) as { id: string; piece: string; at: number; kind: Performance["kind"]; facts: string }[]).map((r) => ({ ...r, facts: JSON.parse(r.facts) })); }
  performanceAdd(x: Pick<Performance, "piece" | "kind" | "facts"> & { notes: number[] }) {
    this.tx(() => { this.q("INSERT INTO performances VALUES(?,?,?,?,?,?)").run(`pf-${randomUUID()}`, x.piece, this.now(), x.kind, JSON.stringify(x.facts), JSON.stringify(x.notes)); fewer((sql, ...a) => { this.q(sql).run(...a); }, x.piece); });
    return this.performancesOf(x.piece);
  }
  performanceRead(id: string): number[] { const r = this.q("SELECT data FROM performances WHERE id=?").get(id) as { data: string } | undefined; if (!r) throw new Error("Esa grabación ya no está."); return JSON.parse(r.data) as number[]; }
  performanceRemove(id: string) { const r = this.q("SELECT piece FROM performances WHERE id=?").get(id) as { piece: string } | undefined; this.tx(() => { this.q("DELETE FROM performances WHERE id=?").run(id); this.merge.mark("perf", id, 0); }); return r ? this.performancesOf(r.piece) : []; }
  /** Kept by day, so that one can look back at where one was. */
  levelsSet(levels: Record<string, number>) { this.q("INSERT INTO levels VALUES(?,?) ON CONFLICT(day) DO UPDATE SET data=excluded.data").run(dayOf(this.now()), JSON.stringify(levels)); return this.progress(); }
  addSession(piece: string, r: PracticeResult, notes?: number[]) {
    this.tx(() => {
      const at = this.now();
      this.q("INSERT INTO sessions(piece,at,result) VALUES(?,?,?)").run(piece, at, JSON.stringify(r));
      this.q(`INSERT INTO pieces(piece,best,stars,mark,plays,seconds,last,speed) VALUES(?,?,?,?,1,?,?,?)
        ON CONFLICT(piece) DO UPDATE SET best=max(best,excluded.best), stars=max(stars,excluded.stars), mark=max(mark,excluded.mark), plays=plays+1, seconds=seconds+excluded.seconds, last=excluded.last, speed=excluded.speed`)
        .run(piece, r.stars ? r.score : 0, Math.floor(r.stars), r.stars, Math.round(r.seconds), at, r.speed);
      if (r.whole) {
        // Studies come round by themselves in the warm-up.
        const old = this.q("SELECT * FROM reviews WHERE piece=?").get(piece) as unknown as Review | undefined, next = piece.startsWith("st.") ? undefined : reviewed(old, piece, inTime(r, RHYTHM_TO_MASTER) ? r.stars : Math.min(r.stars, GOOD_STARS), at, r.mode === "wait");
        if (next) this.q("INSERT OR REPLACE INTO reviews VALUES(?,?,?,?,?,?)").run(piece, next.step, next.due, next.seen, next.was, next.since);
        if (notes?.length) {
          const take: Take = { at, accuracy: r.accuracy, speed: r.speed, mode: r.mode, hands: r.hands, stars: r.stars, notes }, first = !this.q("SELECT 1 FROM takes WHERE piece=? AND slot='first'").get(piece);
          this.q("INSERT OR REPLACE INTO takes VALUES(?,?,?)").run(piece, first ? "first" : "last", JSON.stringify(take));
        }
      }
      this.award();
    });
    return this.progress();
  }
  setPiece(p: { piece: string; favourite?: boolean; speed?: number; bar?: number }) {
    this.tx(() => {
      this.q("INSERT OR IGNORE INTO pieces(piece) VALUES(?)").run(p.piece);
      if (p.favourite !== undefined) { this.q("UPDATE pieces SET favourite=? WHERE piece=?").run(p.favourite ? 1 : 0, p.piece); this.merge.mark("fav", p.piece, p.favourite ? 1 : 0); }
      if (p.speed !== undefined) this.q("UPDATE pieces SET speed=? WHERE piece=?").run(p.speed, p.piece);
      if (p.bar !== undefined) this.q("UPDATE pieces SET bar=?, last=? WHERE piece=?").run(p.bar, this.now(), p.piece);
    });
    return this.progress();
  }
  lessonDone(id: string, stars: number) {
    this.tx(() => {
      this.q("INSERT INTO lessons VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET at=iif(stars=0,excluded.at,at), stars=max(stars,excluded.stars)").run(id, this.now(), stars);
      this.award();
    });
    return this.progress();
  }
  theoryRead(id: string, done: boolean) {
    const at = this.now(); if (done) this.q("INSERT OR IGNORE INTO theory VALUES(?,?)").run(id, at); else this.q("DELETE FROM theory WHERE id=?").run(id);
    if (!done || this.q("SELECT 1 FROM theory WHERE id=? AND at=?").get(id, at)) this.merge.mark("theory", id, done ? 1 : 0, at);
    return this.progress();
  }
  lessonsKnown(ids: string[]) {
    this.tx(() => { this.q("DELETE FROM lessons WHERE stars=0").run(); for (const id of ids) this.q("INSERT OR IGNORE INTO lessons VALUES(?,0,0)").run(id); this.merge.mark("known", "", ids); });
    return this.progress();
  }
  exerciseDone(type: string, level: number, right: number, total: number) {
    this.tx(() => {
      this.q(`INSERT INTO exercises VALUES(?,?,?,?,?,1,?) ON CONFLICT(type,level) DO UPDATE SET right=right+excluded.right, total=total+excluded.total,
        best=max(best,excluded.best), rounds=rounds+1, last=excluded.last`).run(type, level, right, total, total ? (100 * right) / total : 0, this.now());
      this.award();
    });
    return this.progress();
  }
  addActivity(seconds: number) {
    const day = dayOf(this.now());
    this.tx(() => {
      this.q("INSERT INTO days VALUES(?,?) ON CONFLICT(day) DO UPDATE SET seconds=seconds+excluded.seconds").run(day, Math.round(seconds));
      this.award();
    });
    return this.q("SELECT * FROM days WHERE day=?").get(day) as { day: string; seconds: number };
  }
  streak(): number {
    return streakOf(playedDays(this.q("SELECT * FROM days").all() as unknown as Progress["days"]), this.now(), restsOf(this.settings().weekDays));
  }
  /** Achievements follow from the data, so they can never disagree with it. */
  private award() {
    const n = (sql: string) => Number((this.q(sql).get() as { n: number }).n ?? 0);
    const lessons = n("SELECT count(*) n FROM lessons WHERE stars>0"), course = n("SELECT count(*) n FROM lessons"), stars = n("SELECT count(*) n FROM pieces WHERE stars>0"), three = n("SELECT count(*) n FROM pieces WHERE stars=5");
    const hours = n("SELECT coalesce(sum(seconds),0) n FROM days") / 3600, right = n("SELECT coalesce(sum(right),0) n FROM exercises"), streak = this.streak();
    const types = n("SELECT count(DISTINCT type) n FROM exercises"), perfect = n("SELECT count(*) n FROM exercises WHERE best=100 AND level=3");
    const got: [string, boolean][] = [
      ["first-lesson", lessons >= 1], ["lessons-10", lessons >= 10], ["lessons-40", lessons >= 40], ["course", lessons >= 1 && course >= WHOLE_COURSE],
      ["first-piece", stars >= 1], ["pieces-10", stars >= 10], ["pieces-50", stars >= 50], ["three-stars", three >= 1], ["three-stars-10", three >= 10],
      ["streak-3", streak >= 3], ["streak-7", streak >= 7], ["streak-30", streak >= 30], ["streak-100", streak >= 100],
      ["hours-1", hours >= 1], ["hours-10", hours >= 10], ["hours-100", hours >= 100],
      ["answers-100", right >= 100], ["answers-1000", right >= 1000], ["all-exercises", types >= 12], ["ear-master", perfect >= 3],
    ];
    for (const [id, ok] of got) if (ok) this.q("INSERT OR IGNORE INTO achievements VALUES(?,?)").run(id, this.now());
  }
  importAdd(p: ImportInput) {
    const data = new Uint8Array(p.data), id = "my-" + createHash("sha256").update(data).digest("hex").slice(0, 24);
    const twin = (this.q("SELECT id, analysis FROM imports").all() as { id: string; analysis: string }[]).find((r) => r.id === id || JSON.parse(r.analysis).print === p.analysis.print);
    if (twin) return { id: twin.id, duplicate: true, progress: this.progress() };
    this.tx(() => {
      this.q("INSERT INTO imports VALUES(?,?,?,?,?,?,?,?,?,?)").run(id, p.title, p.composer, this.now(), JSON.stringify(p.analysis), p.license ?? "", p.source ?? "", p.pack ?? "", data[0] === 0x50 ? "mxl" : "musicxml", data); this.merge.mark("import", id, 1);
      if (p.ai) this.q("INSERT OR REPLACE INTO generated VALUES(?,?)").run(id, JSON.stringify(p.ai));
      // A collection deleted meanwhile must not cost the player the piece.
      if (p.collection) this.put([AI_COLLECTION, STUDY_COLLECTION].includes(p.collection) || this.q("SELECT 1 FROM collections WHERE id=?").get(p.collection) ? p.collection : AI_COLLECTION, id);
    });
    return { id, duplicate: false, progress: this.progress() };
  }
  importRead(id: string): Uint8Array {
    const r = this.q("SELECT data FROM imports WHERE id=?").get(id) as { data: Uint8Array } | undefined;
    if (!r) throw new Error("Esa partitura ya no está en tu biblioteca.");
    return r.data;
  }
  importRemove(id: string) { this.tx(() => { forget((sql, ...a) => { this.q(sql).run(...a); }, id); this.merge.mark("import", id, 0); }); return this.progress(); }
  reset() { this.tx(() => { for (const t of ["pieces", "sessions", "lessons", "theory", "exercises", "days", "achievements", "tutor", "reviews", "takes", "levels", "performances", "peers"]) this.db.exec(`DELETE FROM ${t}`); this.db.exec("DELETE FROM edits WHERE kind IN ('fav','theory','known','tutor'); DELETE FROM meta WHERE key='device'"); }); return this.progress(); }

  /** To join these data with those of another device of the same person. */
  bundle(device: string, theirs: readonly string[] = [], fresh = false): Bundle { return this.tx(() => this.merge.bundle(device, theirs, fresh, this.settings() as unknown as Record<string, unknown>)); }
  scoresHere() { return this.merge.scores(); }
  /** Both sides end up the same; doing it again changes nothing. */
  take(device: string, x: Bundle) { this.tx(() => { this.merge.take(device, x, (patch) => this.setSettings(patch as Partial<Settings>, false)); this.award(); }); return this.progress(); }

  /** A complete copy, checked by reading it back before it counts as one. */
  backup(target: string) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const tmp = `${target}.${process.pid}.tmp`;
    fs.rmSync(tmp, { force: true });
    try {
      this.db.prepare("VACUUM INTO ?").run(tmp);
      check(tmp);
      fs.renameSync(tmp, target);
    } finally { fs.rmSync(tmp, { force: true }); }
    return target;
  }
  /** Swaps the data for those of a copy; the current ones are kept beside it until the copy opens. */
  restore(source: string) {
    check(source);
    const aside = `${this.file}.before-restore`;
    this.backup(aside);
    this.close();
    try {
      for (const s of ["-wal", "-shm"]) fs.rmSync(this.file + s, { force: true });
      fs.copyFileSync(source, this.file);
      this.db = this.open(); this.progress(); this.settings();
    } catch (e) {
      try { this.db.close(); } catch { /* it did not open */ }
      for (const s of ["-wal", "-shm"]) fs.rmSync(this.file + s, { force: true });
      fs.copyFileSync(aside, this.file); this.db = this.open();
      throw e;
    }
  }
}
function check(file: string) {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    const ok = (db.prepare("PRAGMA integrity_check").get() as { integrity_check: string }).integrity_check === "ok";
    const names = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name);
    if (!ok || !["meta", "pieces", "sessions", "lessons", "days"].every((t) => names.includes(t))) throw new Error("content");
  } catch { throw new Error("El archivo no es una copia válida de Nodus Harmonia."); }
  finally { db?.close(); }
}
