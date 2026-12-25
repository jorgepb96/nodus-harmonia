import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { COURSE } from "../src/music/course";
import { bars, beatsIn, parse, toMusicXml, toSound } from "../src/music/notation";
import { FIGURES } from "../src/theory/figures";
import { MODULES, parsePart, THEORY_COUNT, type Part } from "../src/theory/theory";
const LANGS = ["es", "en", "fr", "pt"], DIR = "src/theory", numbers = fs.readdirSync(`${DIR}/es`).filter((f) => f.endsWith(".md")).sort();
const read = (l: string): Part[] => numbers.map((f) => parsePart(fs.readFileSync(`${DIR}/${l}/${f}`, "utf8"))), ALL = Object.fromEntries(LANGS.map((l) => [l, read(l)]));
/** What must be the same in every language: the topics, the order of their pieces, and the size of lists and tables. */
const bones = (p: Part[]) => p.map((x) => [x.id, x.topics.map((t) => [t.id, t.blocks.map((b) => (b.is === "p" ? "p" : b.is === "list" ? `list ${b.items.length}` : b.is === "table" ? `table ${b.rows.map((r) => r.length).join()}` : `figure ${b.id} ${Boolean(b.caption)}`)), t.ask.map((a) => a.wrong.length)])]);

test("the theory has the same topics, figures and questions in the four languages", () => {
  for (const l of LANGS) { assert.deepEqual(fs.readdirSync(`${DIR}/${l}`).filter((f) => f.endsWith(".md")).sort(), numbers, l); assert.deepEqual(bones(ALL[l]), bones(ALL.es), l); }
  const ids = ALL.es.flatMap((p) => p.topics.map((t) => t.id)); assert.equal(ids.length, THEORY_COUNT); assert.equal(new Set(ids).size, ids.length);
});
test("every topic has a figure and a question with three different answers and its reason", () => {
  for (const l of LANGS) for (const t of ALL[l].flatMap((p) => p.topics)) {
    assert.ok(t.blocks.some((b) => b.is === "figure"), `${l} ${t.id}`); assert.ok(t.blocks.filter((b) => b.is === "p").length >= 2, `${l} ${t.id}`); assert.ok(t.ask.length, `${l} ${t.id}`);
    for (const a of t.ask) { assert.equal(new Set([a.right, ...a.wrong]).size, 3, `${l} ${t.id}`); assert.ok(a.right && a.why, `${l} ${t.id}`); }
    for (const b of t.blocks) for (const s of b.is === "p" ? [b.text] : b.is === "list" ? b.items : b.is === "table" ? b.rows.flat() : []) assert.equal((s.match(/\*/g) ?? []).length % 2, 0, `${l} ${t.id}: ${s}`);
  }
});
test("every figure exists, is used, and its music fills its bars", () => {
  const used = new Set(ALL.es.flatMap((p) => p.topics.flatMap((t) => t.blocks.flatMap((b) => (b.is === "figure" ? [b.id] : []))))); assert.deepEqual([...used].sort(), Object.keys(FIGURES).sort());
  for (const [id, f] of Object.entries(FIGURES)) {
    if ("keys" in f) assert.ok(f.mark.every((m) => m >= f.keys[0] && m <= f.keys[1]) && f.keys[0] >= 21 && f.keys[1] <= 108, id);
    if (!("staff" in f)) continue; const x = f.staff, [n, u] = x.time ?? [4, 4], len = (n * 4) / u; assert.ok(toSound(x).length, id); assert.ok(toSound(x).every((e) => e.midi.every((m) => m >= 21 && m <= 108)), id); assert.match(toMusicXml(x), /<note>/, id);
    const lines = [x.r, x.r2, x.l, x.l2].filter((s): s is string => Boolean(s)), total = lines.map((s) => beatsIn(parse(s)));
    for (const [i, s] of lines.entries()) { assert.ok(Math.abs(total[i] - total[0]) < 1e-6, `${id}: the hands last ${total.join(" and ")}`); assert.ok(bars(parse(s), len).length > 0); assert.ok(Math.abs(total[i] / len - Math.round(total[i] / len)) < 1e-6, `${id}: ${total[i]} beats in bars of ${len}`);
      // The bar lines written in the text fall where the bar ends.
      const cut = s.split("|"); if (cut.length > 1) for (const [k, c] of cut.entries()) assert.ok(Math.abs(beatsIn(parse(c)) / len - Math.round(beatsIn(parse(c)) / len)) < 1e-6 && beatsIn(parse(c)) > 0, `${id}, bar ${k + 1}: ${beatsIn(parse(c))}`); }
  }
});
test("the links between the theory and the course lead somewhere", () => {
  const parts = new Set(ALL.es.map((p) => p.id)), modules = new Set(COURSE.map((m) => m.id)), linked = Object.values(MODULES).flat(); for (const [p, m] of Object.entries(MODULES)) { assert.ok(parts.has(p), p); for (const id of m) assert.ok(modules.has(id), id); }
  assert.equal(new Set(linked).size, linked.length); console.log("without theory:", [...modules].filter((m) => !linked.includes(m)).join(" "));
});
