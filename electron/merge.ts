/**
 * Two copies of the same person's data made into one, on both sides, without either losing anything and
 * whatever the order or the number of times it is done.
 * - What adds up (minutes, times played, right answers) is counted by device: each only raises its own count.
 * - What is a mark (stars, lessons, achievements) keeps the best; what was played is joined.
 * - What can be undone (favourites, collections, what has been read, deleted scores) follows the latest change.
 */
import { KEPT } from "../shared/performances.ts";
export type Value = string | number | null | Uint8Array;
export interface Rows { all(sql: string, ...a: Value[]): Record<string, Value>[]; run(sql: string, ...a: Value[]): void }
export const PENCIL = `
CREATE TABLE annotations(id TEXT PRIMARY KEY, piece TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL) STRICT;
CREATE TABLE performances(id TEXT PRIMARY KEY, piece TEXT NOT NULL, at INTEGER NOT NULL, kind TEXT NOT NULL, facts TEXT NOT NULL, data TEXT NOT NULL) STRICT;
CREATE INDEX performances_piece ON performances(piece, at DESC);`;
type Row = Record<string, string | number | null>;
export interface Bundle {
  v: 1; device: string; /** By device, kind and key. */ tally: Record<string, Record<string, Record<string, number[]>>>; edits: Row[];
  pieces: Row[]; sessions: Row[]; lessons: Row[]; exercises: Row[]; achievements: Row[]; reviews: Row[]; takes: Row[]; levels: Row[]; tutor: Row[]; generated: Row[];
  /** From 0.3.0 on. Like the scores, `data` only goes to who does not have it. */ performances?: Row[];
  /** The scores there are; `data`, in base 64, only for those the other side does not have. */ imports: Row[];
}
/** What follows the person from one device to another. The rest of the settings belong to the device. */
export const SHARED = ["goalMinutes", "weekDays", "theory", "experience", "placed", "notes", "showNames", "fingers"] as const;

export const TABLES = `
CREATE TABLE edits(kind TEXT NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(kind, key)) STRICT;
CREATE TABLE peers(device TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(device, kind, key)) STRICT;
INSERT INTO edits SELECT 'fav', piece, max(last,1), '1' FROM pieces WHERE favourite=1;
INSERT INTO edits SELECT 'theory', id, at, '1' FROM theory;
INSERT INTO edits SELECT 'coll', id, at, json_quote(name) FROM collections;
INSERT INTO edits SELECT 'item', collection || '|' || piece, at, '1' FROM collection_items;
INSERT INTO edits SELECT 'import', id, added, '1' FROM imports;`;

const COUNTS: Record<string, { read: string; add: string; key: (k: string) => Value[] }> = {
  day: { read: "SELECT day k, seconds a FROM days", add: "INSERT INTO days(seconds,day) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET seconds=seconds+excluded.seconds", key: (k) => [k] },
  piece: { read: "SELECT piece k, plays a, seconds b FROM pieces WHERE plays>0 OR seconds>0", add: "INSERT INTO pieces(plays,seconds,piece) VALUES(?,?,?) ON CONFLICT(piece) DO UPDATE SET plays=plays+excluded.plays, seconds=seconds+excluded.seconds", key: (k) => [k] },
  exercise: { read: "SELECT type||'|'||level k, right a, total b, rounds c FROM exercises", add: "INSERT INTO exercises(right,total,rounds,type,level,best,last) VALUES(?,?,?,?,?,0,0) ON CONFLICT(type,level) DO UPDATE SET right=right+excluded.right, total=total+excluded.total, rounds=rounds+excluded.rounds", key: (k) => [k.slice(0, k.lastIndexOf("|")), Number(k.slice(k.lastIndexOf("|") + 1))] },
};
const nums = (r: Record<string, Value>) => ["a", "b", "c"].filter((x) => x in r).map((x) => Number(r[x]));

export class Merge {
  constructor(private db: Rows, private now: () => number) {}
  /** Notes a change that can be undone. */
  mark(kind: string, key: string, value: unknown, at = this.now()) { this.db.run("INSERT INTO edits VALUES(?,?,?,?) ON CONFLICT(kind,key) DO UPDATE SET at=max(at+1,excluded.at), value=excluded.value", kind, key, at, JSON.stringify(value)); }
  /** Whose copy this is. If it came from another device, what that one had counted stays as its own. */
  adopt(device: string) {
    const was = this.db.all("SELECT value FROM meta WHERE key='device'")[0]?.value as string | undefined; if (was === device) return;
    if (was) { const own = this.own(was); for (const kind in own) for (const key in own[kind]) this.count(was, kind, key, own[kind][key]); this.db.run("DELETE FROM peers WHERE device=?", device); }
    this.db.run("INSERT OR REPLACE INTO meta VALUES('device',?)", device);
  }
  private count(device: string, kind: string, key: string, n: number[]) { this.db.run("INSERT OR REPLACE INTO peers VALUES(?,?,?,?)", device, kind, key, JSON.stringify(n)); }
  private others(me: string) { const out: Bundle["tally"] = {}; for (const r of this.db.all("SELECT * FROM peers WHERE device<>?", me)) ((out[String(r.device)] ??= {})[String(r.kind)] ??= {})[String(r.key)] = JSON.parse(String(r.data)); return out; }
  /** What this device has counted: everything, less what is known of the others. */
  private own(me: string) {
    const rest = this.others(me), out: Bundle["tally"][string] = {};
    for (const kind in COUNTS) { out[kind] = {}; for (const r of this.db.all(COUNTS[kind].read)) { const n = nums(r); for (const d in rest) (rest[d][kind]?.[String(r.k)] ?? []).forEach((x, i) => { n[i] -= x; }); out[kind][String(r.k)] = n.map((x) => Math.max(0, x)); } }
    return out;
  }
  /** `fresh` is the first time of a device that joins: its settings give way to those there are. `now` are the settings, for those never changed since. */
  bundle(me: string, theirs: readonly string[] = [], fresh = false, now: Record<string, unknown> = {}): Bundle {
    this.adopt(me);
    if (fresh) this.db.run("DELETE FROM edits WHERE kind IN ('set','known')");
    else { const old = (kind: string, key: string, v: unknown) => this.db.run("INSERT OR IGNORE INTO edits VALUES(?,?,1,?)", kind, key, JSON.stringify(v)); for (const k of SHARED) if (k in now) old("set", k, now[k]); old("known", "", this.db.all("SELECT id FROM lessons WHERE stars=0 ORDER BY id").map((r) => r.id)); }
    const all = (sql: string) => this.db.all(sql) as Row[], has = new Set(theirs);
    return {
      v: 1, device: me, tally: { ...this.others(me), [me]: this.own(me) }, edits: all("SELECT * FROM edits"),
      pieces: all("SELECT piece,best,stars,mark,last,speed,bar FROM pieces"), sessions: all("SELECT piece,at,result FROM sessions"), lessons: all("SELECT * FROM lessons WHERE stars>0"), exercises: all("SELECT type,level,best,last FROM exercises"), achievements: all("SELECT * FROM achievements"),
      reviews: all("SELECT * FROM reviews"), takes: all("SELECT * FROM takes"), levels: all("SELECT * FROM levels"), tutor: all("SELECT at,data FROM tutor"), generated: all("SELECT * FROM generated"),
      performances: all("SELECT * FROM performances ORDER BY at").map(({ data, ...r }) => (has.has(String(r.id)) ? r : { ...r, data })),
      imports: this.db.all("SELECT * FROM imports").map(({ data, ...r }) => (has.has(String(r.id)) ? r : { ...r, data: base64(data as Uint8Array) }) as Row),
    };
  }
  scores() { return this.db.all("SELECT id FROM imports UNION ALL SELECT id FROM performances").map((r) => String(r.id)); }
  /** Takes in what the other has. Runs inside a transaction. `set` changes settings without noting it as a new change. */
  take(me: string, x: Bundle, set: (patch: Record<string, unknown>) => void) {
    this.adopt(me); const { db } = this, q = (sql: string, ...a: Value[]) => db.run(sql, ...a);
    const gone = new Set<string>();
    // Undoable changes, the latest wins. Collections before what they hold.
    const order = ["import", "fav", "theory", "coll", "item", "tutor", "known", "set", "note", "perf"];
    for (const e of [...x.edits].sort((a, b) => order.indexOf(String(a.kind)) - order.indexOf(String(b.kind)))) {
      const kind = String(e.kind), key = String(e.key), at = Number(e.at), text = String(e.value); if (!order.includes(kind)) continue;
      const mine = db.all("SELECT at,value FROM edits WHERE kind=? AND key=?", kind, key)[0];
      if (mine && (Number(mine.at) > at || (Number(mine.at) === at && String(mine.value) >= text))) continue;
      q("INSERT OR REPLACE INTO edits VALUES(?,?,?,?)", kind, key, at, text); this.apply(kind, key, at, JSON.parse(text), set);
    }
    for (const r of db.all("SELECT key FROM edits WHERE kind='import' AND value='0'")) gone.add(String(r.key));
    const there = (r: Row) => !gone.has(String(r.piece ?? r.id));
    // Counts: what each device has added, never more than once.
    for (const device in x.tally) for (const kind in x.tally[device]) { if (!COUNTS[kind]) continue;
      const known = device === me ? this.own(me)[kind] : this.others(me)[device]?.[kind] ?? {};
      for (const key in x.tally[device][kind]) { if (kind === "piece" && gone.has(key)) continue;
        const theirs = x.tally[device][kind][key], old = known[key] ?? theirs.map(() => 0), more = theirs.map((n, i) => Math.max(0, n - (old[i] ?? 0)));
        if (more.some((n) => n > 0)) q(COUNTS[kind].add, ...more, ...COUNTS[kind].key(key)); if (device !== me) this.count(device, kind, key, theirs.map((n, i) => Math.max(n, old[i] ?? 0))); } }
    // The best of each, and where the last one to play left it.
    for (const r of x.pieces.filter(there)) q(`INSERT INTO pieces(piece,best,stars,mark,last,speed,bar) VALUES(?,?,?,?,?,?,?) ON CONFLICT(piece) DO UPDATE SET best=max(best,excluded.best), stars=max(stars,excluded.stars), mark=max(mark,excluded.mark),
      speed=iif(excluded.last>last,excluded.speed,speed), bar=iif(excluded.last>last,excluded.bar,bar), last=max(last,excluded.last)`, r.piece, r.best, r.stars, r.mark ?? r.stars, r.last, r.speed, r.bar);
    for (const r of x.sessions.filter(there)) q("INSERT INTO sessions(piece,at,result) SELECT ?1,?2,?3 WHERE NOT EXISTS(SELECT 1 FROM sessions WHERE piece=?1 AND at=?2)", r.piece, r.at, r.result);
    for (const r of x.lessons) q("INSERT INTO lessons VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET at=iif(stars=0,excluded.at,min(at,excluded.at)), stars=max(stars,excluded.stars)", r.id, r.at, r.stars);
    for (const r of x.exercises) q("UPDATE exercises SET best=max(best,?), last=max(last,?) WHERE type=? AND level=?", r.best, r.last, r.type, r.level);
    for (const r of x.achievements) q("INSERT INTO achievements VALUES(?,?) ON CONFLICT(id) DO UPDATE SET at=min(at,excluded.at)", r.id, r.at);
    for (const r of x.reviews.filter(there)) q(`INSERT INTO reviews VALUES(?,?,?,?,?,?) ON CONFLICT(piece) DO UPDATE SET step=excluded.step, due=excluded.due, seen=excluded.seen, was=excluded.was, since=excluded.since
      WHERE excluded.seen>seen OR (excluded.seen=seen AND excluded.due>due)`, r.piece, r.step, r.due, r.seen, r.was, r.since);
    this.takes(x.takes.filter(there));
    for (const r of x.levels) { const mine = db.all("SELECT data FROM levels WHERE day=?", r.day)[0], a = JSON.parse(String(r.data)) as Record<string, number>, b = mine ? (JSON.parse(String(mine.data)) as Record<string, number>) : {}; for (const k in b) a[k] = Math.max(b[k], a[k] ?? 0); q("INSERT OR REPLACE INTO levels VALUES(?,?)", r.day, JSON.stringify(Object.fromEntries(Object.entries(a).sort(([p], [s]) => (p < s ? -1 : 1))))); }
    for (const r of x.tutor) { if (db.all("SELECT 1 FROM edits WHERE kind='tutor' AND key=? AND value='0'", String(r.at)).length) continue;
      const mine = db.all("SELECT id,data FROM tutor WHERE at=?", r.at)[0]; if (!mine) { q("INSERT INTO tutor(at,data) VALUES(?,?)", r.at, r.data); continue; }
      const a = JSON.parse(String(mine.data)) as { done: (number | null)[]; study: string }, b = JSON.parse(String(r.data)) as typeof a; a.done = a.done.map((n, i) => (n === null ? b.done[i] ?? null : Math.max(n, b.done[i] ?? 0))); a.study ||= b.study; q("UPDATE tutor SET data=? WHERE id=?", JSON.stringify(a), mine.id as number); }
    for (const r of x.imports.filter(there)) if (typeof r.data === "string") q("INSERT OR IGNORE INTO imports VALUES(?,?,?,?,?,?,?,?,?,?)", r.id, r.title, r.composer, r.added, r.analysis, r.license, r.source, r.pack, r.format, bytes(r.data));
    const out = new Set(db.all("SELECT key FROM edits WHERE kind='perf'").map((r) => String(r.key))), of = new Set<string>();
    for (const r of (x.performances ?? []).filter(there)) if (typeof r.data === "string" && !out.has(String(r.id))) { q("INSERT OR IGNORE INTO performances VALUES(?,?,?,?,?,?)", r.id, r.piece, r.at, r.kind, r.facts, r.data); of.add(String(r.piece)); }
    for (const piece of of) fewer(q, piece);
    for (const r of x.generated.filter(there)) q("INSERT OR IGNORE INTO generated VALUES(?,?)", r.piece, r.data);
  }
  private apply(kind: string, key: string, at: number, v: unknown, set: (patch: Record<string, unknown>) => void) {
    const q = (sql: string, ...a: Value[]) => this.db.run(sql, ...a);
    if (kind === "fav") q("INSERT INTO pieces(piece,favourite) VALUES(?,?) ON CONFLICT(piece) DO UPDATE SET favourite=excluded.favourite", key, v ? 1 : 0);
    else if (kind === "theory") { if (v) q("INSERT OR REPLACE INTO theory VALUES(?,?)", key, at); else q("DELETE FROM theory WHERE id=?", key); }
    else if (kind === "coll") { if (v === null) q("DELETE FROM collections WHERE id=?", key); else q("INSERT INTO collections VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name", key, String(v), at); }
    else if (kind === "item") { const i = key.indexOf("|"), c = key.slice(0, i), p = key.slice(i + 1); if (!v) q("DELETE FROM collection_items WHERE collection=? AND piece=?", c, p); else q("INSERT OR IGNORE INTO collection_items SELECT ?1,?2,?3 WHERE EXISTS(SELECT 1 FROM collections WHERE id=?1)", c, p, at); }
    else if (kind === "note") { if (v === null) q("DELETE FROM annotations WHERE id=?", key); else q("INSERT OR REPLACE INTO annotations VALUES(?,?,?,?)", key, (v as { piece: string }).piece, (v as { at: number }).at, JSON.stringify(v)); }
    else if (kind === "perf") q("DELETE FROM performances WHERE id=?", key);
    else if (kind === "import") { if (!v) forget(q, key); }
    else if (kind === "tutor") { if (!v) q("DELETE FROM tutor WHERE at=?", Number(key)); }
    else if (kind === "known") { q("DELETE FROM lessons WHERE stars=0"); for (const id of v as string[]) q("INSERT OR IGNORE INTO lessons VALUES(?,0,0)", id); }
    else if (kind === "set" && (SHARED as readonly string[]).includes(key)) set({ [key]: v });
  }
  /** The first time it was played, and the last. */
  private takes(rows: Row[]) {
    const by = new Map<string, Row[]>(); for (const r of rows) by.set(String(r.piece), [...(by.get(String(r.piece)) ?? []), r]);
    for (const [piece, theirs] of by) {
      const all = [...theirs, ...(this.db.all("SELECT * FROM takes WHERE piece=?", piece) as Row[])].map((r) => ({ at: (JSON.parse(String(r.data)) as { at: number }).at, data: String(r.data) })).sort((a, b) => a.at - b.at || (a.data < b.data ? -1 : 1));
      this.db.run("INSERT OR REPLACE INTO takes VALUES(?,'first',?)", piece, all[0].data); if (all[all.length - 1].at > all[0].at) this.db.run("INSERT OR REPLACE INTO takes VALUES(?,'last',?)", piece, all[all.length - 1].data);
    }
  }
}
/** Only the latest performances of a piece stay. */
export const fewer = (q: (sql: string, ...a: Value[]) => void, piece: string) => q("DELETE FROM performances WHERE piece=?1 AND id NOT IN (SELECT id FROM performances WHERE piece=?1 ORDER BY at DESC, id DESC LIMIT ?2)", piece, KEPT);
/** A score that is deleted takes with it what was done with it. */
export function forget(q: (sql: string, ...a: Value[]) => void, id: string) { for (const t of ["imports WHERE id", "pieces WHERE piece", "sessions WHERE piece", "reviews WHERE piece", "takes WHERE piece", "generated WHERE piece", "collection_items WHERE piece", "annotations WHERE piece", "performances WHERE piece"]) q(`DELETE FROM ${t}=?`, id); q("DELETE FROM peers WHERE kind='piece' AND key=?", id); }
const base64 = (b: Uint8Array) => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
