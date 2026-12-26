import assert from "node:assert/strict";
import fs from "node:fs";
import { before, test } from "node:test";
import type { VerovioToolkit } from "verovio/esm";
import { fitScore, fitsIn, keysOf, octaves, PIANO_SIZES, PIANOS, rangeFor } from "../src/engine/fit.ts";
import { buildModel, type Hand, type ScoreModel } from "../src/engine/model.ts";
import { ANY, Shelf, type Catalog } from "../src/music/library.ts";
import { toMusicXml } from "../src/music/notation.ts";
const catalog = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as Catalog, R = PIANOS[61];
let tk: VerovioToolkit; before(async () => { const { default: create } = await import("verovio/wasm"), { VerovioToolkit } = await import("verovio/esm"); tk = new VerovioToolkit((await create({ print() {}, printErr() {} } as never)) as never); tk.setOptions({ breaks: "none", xmlIdSeed: 1 } as never); });
const model = () => buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch);
/** Fits a passage and gives what the hand plays then, chord by chord. */
const fit = (x: { r?: string; l?: string; key?: number }) => { assert.ok(tk.loadData(toMusicXml(x as never))); const mei = tk.getMEI({}), out = fitScore(mei, model(), R); if (out) assert.ok(tk.loadData(out)); const m = model(), by = new Map<number, number[]>(); for (const n of m.notes) by.set(n.q, [...(by.get(n.q) ?? []), n.midi].sort((a, b) => a - b)); return { out, notes: [...by].sort((a, b) => a[0] - b[0]).map((x) => x[1]) }; };

test("sizes hold a keyboard that exists, from the largest to the smallest", () => {
  for (const n of PIANO_SIZES) assert.equal(PIANOS[n][1] - PIANOS[n][0] + 1, n);
  assert.deepEqual(keysOf(0), [21, 108]); assert.equal(fitsIn({ low: 35, high: 90 }, 61), false); assert.equal(fitsIn({ low: 36, high: 96 }, 61), true); assert.equal(fitsIn({ low: 21, high: 108 }, 0), true);
  assert.equal(rangeFor({ piano: 0, asWritten: [] }, "a"), null); assert.equal(rangeFor({ piano: 88, asWritten: [] }, "a"), null); assert.equal(rangeFor({ piano: 61, asWritten: ["a"] }, "a"), null); assert.deepEqual(rangeFor({ piano: 61, asWritten: ["a"] }, "b"), R);
});
test("what fits is left alone", () => assert.equal(fit({ l: "C2 E2 G2 C3" }).out, null));
test("a low octave keeps the key that exists, and a low bass goes up", () => {
  assert.deepEqual(fit({ l: "A1+A2 E3 A2 E3 A1 E3 A2 E3 A2 E3" }).notes.slice(0, 6), [[45], [52], [45], [52], [45], [52]]);
});
test("a run goes up in one piece", () => assert.deepEqual(fit({ l: "G1:0.5 A1:0.5 B1:0.5 C2:0.5 D2 G2 C3 E3 G3 E3 C3 E3 G3 E3 C3 E3 G3 E3" }).notes.flat().slice(0, 7), [43, 45, 47, 48, 50, 55, 48]));
test("a sign that changes line is written again", () => {
  const { out, notes } = fit({ l: "F#1 C3 F2 C3 C3 C3 C3 C3" }); assert.deepEqual(notes.flat().slice(0, 4), [42, 48, 41, 48]);
  const bar = out!.slice(out!.indexOf("<measure")); assert.match(bar, /accid="s"/); assert.match(bar, /accid="n"/, "the F after it is natural, and on the same line now");
});
test("a hand that lives out there moves as a whole", () => {
  const n = (midi: number, i: number, hand: Hand) => ({ id: `${hand}${i}`, q: i, dq: 1, ms: i, dms: 1, midi, hand, m: Math.floor(i / 4), vel: 60 }), m = { notes: [97, 99, 92, 90, 88, 97, 100, 95].map((x, i) => n(x, i, "R")), measures: [0, 1].map((k) => ({ q: k * 4, unit: 4 })) } as unknown as ScoreModel;
  assert.deepEqual(new Set(octaves(m, R).values()), new Set([-1])); assert.equal(octaves(m, R).size, 8);
});
for (const { v } of catalog.works.flatMap((w) => w.versions.map((v) => ({ w, v }))).filter((x) => !fitsIn(x.v, 61) && x.v.bars < 60).filter((_, i) => i % 40 === 0)) test(`fitted: ${v.title}`, () => {
  const d = fs.readFileSync(`public/library/scores/${v.id}.mxl`); assert.ok(tk.loadZipDataBuffer(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer)); const m = model(), mei = tk.getMEI({});
  for (const size of [61, 49] as const) { assert.ok(tk.loadData(fitScore(mei, m, PIANOS[size])!)); const f = model(); assert.ok(f.notes.every((n) => n.midi >= PIANOS[size][0] && n.midi <= PIANOS[size][1])); assert.equal(f.writtenMeasures, m.writtenMeasures); assert.ok(Math.abs(f.totalQ - m.totalQ) < 0.01); assert.equal(fitScore(tk.getMEI({}), f, PIANOS[size]), null); }
});
test("the library can show only what fits", () => {
  const marks = { favourite: new Set<string>(), stars: new Map<string, number>(), last: new Map<string, number>() }, found = new Shelf(catalog.works).search({ ...ANY, keys: 49 }, marks);
  assert.ok(found.length > 500 && found.length < catalog.works.length); assert.ok(found.every((f) => fitsIn(f.version, 49)));
});
test("slurs and dots are read from the score, note by note", () => {
  const note = (p: string, more = "") => `<note><pitch><step>${p}</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type>${more ? `<notations>${more}</notations>` : ""}</note>`, slur = (t: string) => `<slur type="${t}" number="1"/>`, dot = "<articulations><staccato/></articulations>";
  assert.ok(tk.loadData(`<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${note("C", slur("start"))}${note("D")}${note("E", slur("stop"))}${note("F")}</measure><measure number="2">${note("G", dot)}${note("A", dot)}${note("G", "<articulations><tenuto/></articulations>")}${note("C")}</measure></part></score-partwise>`));
  assert.deepEqual(model().notes.map((n) => n.art), ["joined", "joined", undefined, undefined, "short", "short", "held", undefined]);
});
