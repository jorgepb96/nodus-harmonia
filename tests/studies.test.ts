import assert from "node:assert/strict";
import { before, test } from "node:test";
import type { VerovioToolkit } from "verovio/esm";
import { buildModel } from "../src/engine/model.ts";
import { printedFingers } from "../src/engine/fingering.ts";
import { COORD_NAMES, FIVE_NAMES, isStudy, LOOP_NAMES, nextStudy, OCTAVES, programme, READ_LEVELS, RHYTHM_LEVELS, SCALE_NAMES, CHORD_NAMES, studyFound, studyModel, studyXml, STYLES } from "../src/music/studies.ts";
let tk: VerovioToolkit; before(async () => { const { default: createVerovioModule } = await import("verovio/wasm"), { VerovioToolkit } = await import("verovio/esm"); tk = new VerovioToolkit((await createVerovioModule({ print() {}, printErr() {} } as never)) as never); tk.setOptions({ breaks: "none", xmlIdSeed: 1 } as never); });
const PCS = Array.from({ length: 12 }, (_, i) => i), ids: string[] = [];
for (const k of Object.keys(SCALE_NAMES)) for (const p of PCS) for (const [f, os] of Object.entries(OCTAVES)) for (const o of os) for (const m of o > 2 ? ["p"] : ["p", "c"]) ids.push(`st.scale.${k}.${p}.${o}.${m}.${f}`);
for (const [k, tones] of Object.entries(CHORD_NAMES)) { void tones; const four = ["7", "maj7", "m7", "dim7", "m7b5"].includes(k); for (const p of PCS) { for (const o of [1, 2]) for (const f of [1, 2, four ? 4 : 3]) ids.push(`st.arp.${k}.${p}.${o}.${f}`); for (const h of ["block", "broken"]) ids.push(`st.chord.${k}.${p}.${h}`); } }
for (const k of Object.keys(FIVE_NAMES)) for (const p of PCS) for (const m of ["M", "m"]) for (const d of ["p", "c"]) for (const f of [1, 2]) ids.push(`st.five.${k}.${p}.${m}.${d}.${f}`);
for (const k of Object.keys(LOOP_NAMES)) for (const s of STYLES) for (const p of PCS) ids.push(`st.prog.${k}.${s}.${p}`, ...(p % 4 ? [] : [`st.jam.${k}.${s}.${p}`]));
for (const i of COORD_NAMES.keys()) for (const p of PCS) ids.push(`st.coord.${i}.${p}`);
for (let l = 1; l <= RHYTHM_LEVELS; l++) for (let s = 0; s < 40; s++) ids.push(`st.rhythm.${l}.${s}`);
for (let l = 1; l <= READ_LEVELS; l++) for (let s = 0; s < 80; s++) ids.push(`st.read.${l}.${s}`);

test(`${ids.length} studies: full bars, keys that exist, and a level`, () => {
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const f = studyFound(id); assert.ok(f, id); assert.ok(isStudy(id)); const v = f.version; assert.ok(v.level >= 1 && v.level <= 10 && v.notes >= 8 && v.low >= 21 && v.high <= 108, `${id} ${JSON.stringify(v)}`); assert.ok(f.work.es && f.work.en && f.work.originEs && f.work.originEn);
    const m = studyModel(id); for (const h of m.hands) { const end = Math.max(...m.notes.filter((n) => n.hand === h).map((n) => n.q + n.dq)); assert.ok(end <= m.totalQ + 0.001, id); for (const n of m.notes.filter((x) => x.hand === h && x.dq > 4 * 2.01)) assert.fail(`${id}: ${n.dq}`); }
    // No hand holds more than it can reach.
    const at = new Map<string, number[]>(); for (const n of m.notes) { const k = `${n.hand}${n.q.toFixed(3)}`; at.set(k, [...(at.get(k) ?? []), n.midi]); } for (const [k, c] of at) assert.ok(Math.max(...c) - Math.min(...c) <= 12, `${id} ${k} ${c}`);
  }
});
test("the engraver reads them all and plays what the app expects", () => {
  for (const id of ids.filter((_, i) => i % 9 === 0).concat(programme())) {
    const xml = studyXml(id); assert.ok(tk.loadData(xml), id); const m = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (x) => (tk.getMIDIValuesForElement(x) as unknown as { pitch: number }).pitch), mine = studyModel(id);
    const list = (x: typeof m) => x.notes.map((n) => `${n.hand}${n.q.toFixed(2)} ${n.midi} ${n.dq.toFixed(2)}`).sort(); assert.deepEqual(list(m), list(mine), id); assert.equal(m.measures.length, mine.measures.length, id); assert.equal(m.key, mine.key, id);
  }
});
test("scales carry the fingers of the methods: the thumb never lands on a black key and no finger plays twice running", () => {
  for (const kind of ["major", "minor", "harmonic", "chromatic"]) for (const p of PCS) for (const move of ["p", "c"]) {
    const id = `st.scale.${kind}.${p}.2.${move}.2`; tk.loadData(studyXml(id)); const mei = tk.getMEI({}), f = printedFingers(mei), m = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, mei, (x) => (tk.getMIDIValuesForElement(x) as unknown as { pitch: number }).pitch);
    for (const h of ["R", "L"] as const) { const l = m.notes.filter((n) => n.hand === h); if (kind === "minor" && p === 8 && h === "L") { assert.ok(!l.some((n) => f.has(n.id))); continue; } l.forEach((n, i) => { const x = f.get(n.id)!; assert.ok(x >= 1 && x <= 5, `${id} ${h} ${i}`); assert.ok(!(x === 1 && [1, 3, 6, 8, 10].includes(n.midi % 12)), `${id} ${h}: thumb on ${n.midi}`); if (i) assert.notEqual(x, f.get(l[i - 1].id), `${id} ${h} ${i}`); }); }
  }
});
test("known scales, note by note", () => {
  const up = (id: string, h = "R") => studyModel(id).notes.filter((n) => n.hand === h).slice(0, 8).map((n) => n.midi); assert.deepEqual(up("st.scale.major.0.1.p.1"), [60, 62, 64, 65, 67, 69, 71, 72]); assert.deepEqual(up("st.scale.harmonic.9.1.p.1"), [57, 59, 60, 62, 64, 65, 68, 69]); assert.deepEqual(up("st.scale.major.0.1.c.1", "L"), [48, 47, 45, 43, 41, 40, 38, 36]);
  const mel = studyModel("st.scale.melodic.9.1.p.1").notes.filter((n) => n.hand === "R").map((n) => n.midi); assert.deepEqual(mel, [57, 59, 60, 62, 64, 66, 68, 69, 67, 65, 64, 62, 60, 59, 57]);
  assert.match(studyXml("st.scale.harmonic.8.1.p.1"), /<step>F<\/step><alter>2<\/alter>/); assert.equal(studyFound("st.scale.major.10.1.p.1")!.work.es, "Escala de si♭ mayor"); assert.equal(studyFound("st.scale.harmonic.1.1.p.1")!.work.en, "C♯ harmonic minor scale");
});
test("reading is new with each number, the same with the same one, and harder with each level", () => {
  const p = (l: number, s: number) => studyModel(`st.read.${l}.${s}`).notes.map((n) => `${n.q}:${n.midi}`).join(" "); for (let l = 1; l <= READ_LEVELS; l++) { const all = Array.from({ length: 80 }, (_, s) => p(l, s)); assert.ok(new Set(all).size >= 74, `level ${l}: ${new Set(all).size}`); assert.equal(p(l, 5), all[5]); }
  const mean = (l: number) => Array.from({ length: 40 }, (_, s) => studyFound(`st.read.${l}.${s}`)!.version.level).reduce((a, b) => a + b, 0) / 40, m = Array.from({ length: READ_LEVELS }, (_, i) => mean(i + 1)); console.log(m.map((x) => x.toFixed(1)).join(" ")); for (let i = 1; i < m.length; i++) assert.ok(m[i] >= m[i - 1] - 0.15, m.join(" ")); assert.ok(m[7] - m[0] > 2);
});
test("the programme has no repeats, covers the levels, and the next study follows the player", () => {
  const all = programme(); assert.equal(new Set(all).size, all.length); const l = all.map((id) => studyFound(id)!.version.level); console.log(all.length, [1, 2, 3, 4, 5, 6, 7, 8].map((n) => l.filter((x) => x === n).length).join(" ")); for (const n of [2, 3, 4]) assert.ok(l.filter((x) => x === n).length >= 20, `level ${n}`); assert.ok(l.filter((x) => x > 4).length >= 10);
  const next = (stars: [string, number][], level: number, day = 0) => nextStudy(new Map(stars), level, day); const a = next([], 1); assert.ok(studyFound(a)!.version.level <= 2); assert.notEqual(next([[a, 3]], 1), a); assert.equal(next([[a, 1]], 1), a); assert.ok(studyFound(next([], 5))!.version.level >= 4);
  for (const bad of ["st.", "st.scale", "st.scale.x.0.1.p.1", "st.scale.major.12.1.p.1", "st.scale.major.0.3.p.1", "st.read.9.1", "st.scale.constructor.0.1.p.1", "my-1"]) assert.equal(studyFound(bad), null, bad);
});
