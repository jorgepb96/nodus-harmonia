import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { COURSE, LESSON_COUNT, lessonOf, LESSONS, nextLesson } from "../src/music/course";
import { TYPES } from "../src/music/exercises";
import { beatsIn, parse, toMusicXml, toSound } from "../src/music/notation";
import type { Catalog } from "../src/music/library";
const catalog = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as Catalog;

test("twelve modules, 85 lessons, ids that never repeat", () => { assert.equal(COURSE.length, 12); assert.equal(LESSON_COUNT, 85); assert.equal(new Set(LESSONS.map((l) => l.id)).size, 85); assert.equal(nextLesson([])!.index, 0); assert.equal(nextLesson(LESSONS.map((l) => l.id)), undefined); assert.equal(nextLesson([LESSONS[0].id])!.index, 1); assert.equal(lessonOf(LESSONS[3].id), LESSONS[3]); });
test("every text is there in both languages and is not the same text twice", () => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) { const w = `${l.id} ${i}`; if (s.do === "drill") continue; assert.ok(s.es[0] && s.en[0], w); assert.equal(Boolean(s.es[1]), Boolean(s.en[1]), w); if (s.es[1] && s.es[1].length > 30) assert.notEqual(s.es[1], s.en[1], w); if (s.do === "ask") { for (const o of s.options) assert.ok(o[0] && o[1], w); assert.equal(new Set(s.options.map((o) => o[0])).size, s.options.length, w); assert.ok(s.options.length >= 2, w); } }
});
test("every lesson has the player do something, not only read", () => { for (const l of LESSONS) { assert.ok(l.steps.length >= 3, l.id); assert.ok(l.steps.some((s) => s.do !== "read"), l.id); } });
test("every step can be completed with the keys on screen", () => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) {
    const w = `${l.id} ${i}`, [lo, hi] = s.do === "press" ? s.keys ?? [48, 84] : s.do === "free" ? s.keys ?? [36, 84] : s.keys ?? [21, 108];
    if (s.do === "press") { assert.ok(s.exact || s.any, w); const from = Math.max(lo, s.low ?? 0), to = Math.min(hi, s.high ?? 127); if (s.exact) for (const m of s.exact) assert.ok(m >= from && m <= to, `${w} ${m}`); else { const n = Array.from({ length: to - from + 1 }, (_, k) => from + k).filter((m) => s.any!.includes(m % 12)).length; assert.ok(n >= (s.count ?? 1), `${w}: ${n} keys for ${s.count}`); } }
    if (s.do === "drill") assert.ok((TYPES as readonly string[]).includes(s.type), w);
    if (s.do === "play") assert.ok(s.staff, w);
    if (s.do === "free" && s.only) assert.ok(s.only.every((p) => p >= 0 && p < 12), w);
    for (const m of s.mark ?? []) assert.ok(m >= lo && m <= hi, `${w} mark ${m}`);
  }
});
test("examples: whole bars, both hands of the same length, sound for every note", () => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) for (const [k, x] of [["staff", s.staff], ["hear", s.hear]] as const) { if (!x) continue; const w = `${l.id} ${i}`; const [a, b] = [x.r, x.l].map((y) => (y ? beatsIn(parse(y)) : null)); if (a !== null && b !== null) assert.ok(Math.abs(a - b) < 0.01, `${w}: ${a} / ${b}`); if (k === "staff") assert.ok(toMusicXml(x).includes("<score-partwise"), w); assert.ok(toSound(x).length > 0, w); }
});
test("the pieces offered after each module are in the library", () => { const have = new Set(catalog.works.map((w) => w.work)); for (const m of COURSE) for (const p of m.pieces) assert.ok(have.has(p), `${m.id}: ${p}`); });
