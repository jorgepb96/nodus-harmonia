/** Writes the easier versions of many scores and measures them. `node scripts/check-simplify.mjs [every]`: development only. */
import fs from "node:fs";
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { analyse } from "../src/engine/difficulty.ts";
import { buildModel } from "../src/engine/model.ts";
import { GOAL, simplify, topLine, type Ease } from "../src/music/simplify.ts";
const tk = new VerovioToolkit(await createVerovioModule({ print() {}, printErr() {} } as never) as never); tk.setOptions({ breaks: "none", header: "none", footer: "none", xmlIdSeed: 1 } as never);
const read = (d: Uint8Array) => { const ok = d[0] === 0x50 ? tk.loadZipDataBuffer(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer) : tk.loadData(new TextDecoder().decode(d)); if (!ok) throw new Error("unreadable"); return buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch); };
const c = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")), [, , every = "12", word = "", out = ""] = process.argv;
const all = c.works.flatMap((w: { id: string; versions: { id: string; level: number; bars: number }[] }) => w.versions.map((v) => ({ w: w.id, v }))).filter((x: { w: string; v: { level: number } }) => x.v.level >= 3 && x.w.includes(word)).filter((_: unknown, i: number) => i % Number(every) === 0);
const sum: Record<string, number[]> = { easy: [], middle: [] }, pc: Record<string, number[]> = { easy: [], middle: [] }; let none = 0, bad = 0;
for (const { w, v } of all) for (const ease of ["easy", "middle"] as Ease[]) {
  if (v.level <= GOAL[ease]) continue;
  try {
    const m = read(fs.readFileSync(`public/library/scores/${v.id}.mxl`)), r = await simplify(m, v.level, ease, w, async (d) => analyse(read(d)));
    if (!r) { none++; console.log("none", ease, w, v.level); continue; }
    const e = read(r.data), a = topLine(m.notes.filter((n) => n.hand === "R" || m.hands.length < 2)), b = topLine(e.notes.filter((n) => n.hand === "R" || e.hands.length < 2)), h = (x: typeof a) => { const o = new Array(12).fill(0); for (const n of x) o[n.midi % 12] += n.dq; const s = o.reduce((p, q) => p + q, 0) || 1; return o.map((q) => q / s); };
    const A = h(a), B = h(b); let like = 0; for (let s = 0; s < 12; s++) like = Math.max(like, A.reduce((p, q, i) => p + Math.min(q, B[(i + s) % 12]), 0));
    sum[ease].push(r.analysis.level); pc[ease].push(like); if (like < 0.7) console.log("unlike", ease, w, like.toFixed(2));
    if (out) fs.writeFileSync(`${out}/${w}-${v.id}-${ease}.musicxml`, r.xml);
  } catch (x) { bad++; console.log("FAIL", ease, w, v.id, x instanceof Error ? x.message : x); }
}
for (const k of ["easy", "middle"]) { const l = sum[k], n = new Map<number, number>(); for (const x of l) n.set(x, (n.get(x) ?? 0) + 1); console.log(k, l.length, "levels", JSON.stringify([...n].sort((a, b) => a[0] - b[0])), "same notes in the tune", (pc[k].reduce((a, b) => a + b, 0) / l.length).toFixed(3)); }
console.log("none", none, "bad", bad);
