import assert from "node:assert/strict";
import fs from "node:fs";
import { before, test } from "node:test";
import type { VerovioToolkit } from "verovio/esm";
import type { ImportedPiece } from "../shared/api.ts";
import { analyse } from "../src/engine/difficulty.ts";
import { buildModel, type ScoreModel } from "../src/engine/model.ts";
import { easierSource, shelve, Shelf, type Catalog } from "../src/music/library.ts";
import { form, nameIn, simplify, topLine } from "../src/music/simplify.ts";
const catalog = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as Catalog;
let tk: VerovioToolkit; before(async () => { const { default: createVerovioModule } = await import("verovio/wasm"), { VerovioToolkit } = await import("verovio/esm"); tk = new VerovioToolkit((await createVerovioModule({ print() {}, printErr() {} } as never)) as never); tk.setOptions({ breaks: "none", xmlIdSeed: 1 } as never); });
const read = (d: Uint8Array) => { assert.ok(d[0] === 0x50 ? tk.loadZipDataBuffer(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer) : tk.loadData(new TextDecoder().decode(d))); return buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch); };
const open = (id: string) => read(new Uint8Array(fs.readFileSync(`public/library/scores/${id}.mxl`)));
const pick = catalog.works.flatMap((w) => w.versions.map((v) => ({ w, v }))).filter((x) => x.v.level >= 4 && x.v.bars < 90).filter((_, i) => i % 45 === 0);

test("notes are named by the key", () => {
  assert.equal(nameIn(68, 0), "G#4"); assert.equal(nameIn(70, 0), "Bb4"); assert.equal(nameIn(61, -1), "C#4"); assert.equal(nameIn(63, -3), "Eb4"); assert.equal(nameIn(59, -6), "Cb4"); assert.equal(nameIn(60, 0), "C4");
  for (let k = -7; k <= 7; k++) for (let m = 21; m <= 108; m++) { const x = /^([A-G])(#*|b*)(-?\d)$/.exec(nameIn(m, k))!; assert.equal(12 * (Number(x[3]) + 1) + { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[x[1] as "C"] + (x[2][0] === "b" ? -1 : 1) * x[2].length, m); }
});
const bars = (written: number[]) => ({ measures: written.map((w, i) => ({ id: "", written: w, label: "", q: i * 4, ms: 0, beats: 4, unit: 4 })), totalQ: written.length * 4 }) as unknown as ScoreModel;
const kept = (w: number[]) => form(bars(w)).map((x) => w[x.at / 4]);
test("a repeat is written once, a first ending is left out and a reprise stays", () => {
  assert.deepEqual(kept([0, 1, 0, 1, 2, 3]), [0, 1, 2, 3]); assert.deepEqual(kept([0, 1, 2, 0, 1, 3]), [0, 1, 3]); assert.deepEqual(kept([0, 1, 2, 3, 2, 3]), [0, 1, 2, 3]); assert.deepEqual(kept([0, 1, 2, 3, 0, 1]), [0, 1, 2, 3, 0, 1]);
});
for (const { w, v } of pick) test(`easier: ${w.en} (${v.level})`, async () => {
  const m = open(v.id), r = await simplify(m, v.level, "easy", "A & B", async (d) => analyse(read(d))); assert.ok(r, "nothing easier"); assert.ok(r.analysis.level < v.level && r.analysis.level <= 4, `level ${r.analysis.level}`);
  const e = read(r.data); assert.equal(e.hands.length, m.hands.length); assert.match(r.xml, /<work-title>A &amp; B</);
  // One note at a time in each hand, and all of them come from the piece.
  for (const h of e.hands) { const at = e.notes.filter((n) => n.hand === h).map((n) => n.q.toFixed(3)); assert.equal(new Set(at).size, at.length, `${h} plays chords`); }
  const count = (x: ScoreModel, s: number) => new Set(x.notes.map((n) => (n.midi + s + 144) % 12)), own = count(e, 0); assert.ok(Array.from({ length: 12 }, (_, s) => count(m, s)).some((all) => [...own].every((p) => all.has(p))), "a note that is not in the piece");
  // The two hands fill the same bars.
  for (const [i, x] of e.measures.entries()) if (i && i < e.measures.length - 1) assert.ok(e.measures[i + 1].q > x.q);
  assert.ok(topLine(e.notes.filter((n) => n.hand === e.hands[0])).length >= 8);
});
test("the easier version sits beside its original, even if that was imported, and stands alone without it", () => {
  const w = catalog.works[0], v = w.versions[0], analysis = { ...v, tune: "", print: "", incipit: [], f: [] };
  const piece = (id: string, source: string) => ({ id, title: id, composer: "", at: 1, analysis, license: "", source, pack: "" }) as unknown as ImportedPiece;
  const list = shelve(catalog.works, [piece("my-1", easierSource(v.id)), piece("my-2", ""), piece("my-3", easierSource("my-2")), piece("my-4", easierSource("gone"))]), shelf = new Shelf(list);
  assert.equal(shelf.byVersion.get("my-1")!.work.id, w.id); assert.equal(shelf.byVersion.get("my-3")!.work.id, "my-2"); assert.equal(shelf.byVersion.get("my-4")!.work.id, "my-4"); assert.equal(shelf.byVersion.get("my-1")!.version.easierOf, v.id);
  assert.equal(list.length, catalog.works.length + 2); assert.equal(catalog.works[0].versions.some((x) => x.id === "my-1"), false);
});
