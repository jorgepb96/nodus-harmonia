/** The part of node:sqlite, node:fs and node:crypto that the desktop's store uses, in memory: the browser edition runs that same store. */
import initSqlJs, { type Database, type SqlJsStatic, type Statement } from "sql.js";
import wasm from "sql.js/dist/sql-wasm-browser.wasm?url";

let SQL: SqlJsStatic | undefined;
export async function loadSqlite() { SQL ??= await initSqlJs({ locateFile: () => wasm }); }
/** The disk: whole files by name. */
export const disk = new Map<string, Uint8Array>();
/** Files written by the desktop may say they keep a journal beside them; here there is only the file. */
const plain = (b: Uint8Array) => { const c = b.slice(); if (c[18] === 2) { c[18] = 1; c[19] = 1; } return c; };
type Value = string | number | null | Uint8Array;
export class StatementSync {
  private s: Statement | null = null; private made = -1;
  constructor(private owner: DatabaseSync, private sql: string) {}
  /** Saving the file closes every statement, so each one is prepared again when it is next used. */
  private ready(a: Value[]) { if (!this.s || this.made !== this.owner.saves) { this.s = this.owner.db.prepare(this.sql); this.made = this.owner.saves; } this.s.reset(); if (a.length) this.s.bind(a); return this.s; }
  get(...a: Value[]) { const s = this.ready(a), r = s.step() ? s.getAsObject() : undefined; s.reset(); return r; }
  all(...a: Value[]) { const s = this.ready(a), out = []; while (s.step()) out.push(s.getAsObject()); s.reset(); return out; }
  run(...a: Value[]) {
    if (/^VACUUM INTO/i.test(this.sql)) { disk.set(String(a[0]), this.owner.bytes()); return { changes: 0, lastInsertRowid: 0 }; }
    const s = this.ready(a); s.step(); s.reset(); return { changes: this.owner.db.getRowsModified(), lastInsertRowid: Number(this.owner.db.exec("SELECT last_insert_rowid()")[0].values[0][0]) };
  }
}
export class DatabaseSync {
  db: Database; saves = 0;
  constructor(private file: string, private options: { readOnly?: boolean } = {}) { if (!SQL) throw new Error("sqlite"); const b = disk.get(file); this.db = new SQL.Database(b ? plain(b) : undefined); }
  exec(sql: string) { this.db.exec(sql); }
  prepare(sql: string) { return new StatementSync(this, sql); }
  bytes() { const b = this.db.export(); this.saves++; this.db.exec("PRAGMA foreign_keys=ON"); return b; }
  close() { if (!this.options.readOnly) disk.set(this.file, this.db.export()); this.db.close(); }
}
const fs = {
  mkdirSync() {}, rmSync(f: string) { disk.delete(f); },
  renameSync(a: string, b: string) { disk.set(b, disk.get(a)!); disk.delete(a); },
  copyFileSync(a: string, b: string) { const x = disk.get(a); if (!x) throw new Error(a); disk.set(b, x.slice()); },
};
export default fs;
