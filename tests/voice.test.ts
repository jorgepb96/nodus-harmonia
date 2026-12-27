import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { stretch } from "../src/engine/stretch";
import { CUES, pick, wayOf, WAYS } from "../src/music/coach";
import { LESSONS } from "../src/music/course";
import { allTexts, spoken, voiceKey, VOICES } from "../src/music/spoken";

test("symbols are written as they are read aloud", () => {
  assert.equal(spoken("F♯m7♭5", "es"), "Fa sostenido menor siete, bemol cinco."); assert.equal(spoken("F♯m7♭5", "en"), "F sharp minor seven, flat five.");
  assert.equal(spoken("I, ♭VII, IV, I", "es"), "Uno, bemol siete, cuatro, uno."); assert.equal(spoken("ii, V, i en la menor", "es"), "Dos, cinco, uno en la menor.");
  assert.equal(spoken("¿Cuántos pulsos grandes tiene un 6/8?", "es"), "¿Cuántos pulsos grandes tiene un seis por ocho?");
  assert.equal(spoken("Título\nUn texto sin nada raro.", "es"), "Título.\nUn texto sin nada raro.");
});
test("no sign that a voice cannot read is left in the course", () => {
  for (const lang of VOICES) for (const x of allTexts(LESSONS, lang)) assert.doesNotMatch(spoken(x, lang), /[♯♭♮#—–/+=]|\bundefined\b|\bmaj\d|\bm7/, spoken(x, lang));
});
test("every text of the course has its recording, and no recording is left over", () => {
  for (const lang of VOICES) {
    const want = new Set(allTexts(LESSONS, lang).map((x) => `${voiceKey(x)}.ogg`)), have = new Set(fs.readdirSync(path.join("public/voice", lang)).filter((f) => f.endsWith(".ogg")));
    assert.deepEqual({ missing: [...want].filter((f) => !have.has(f)), extra: [...have].filter((f) => !want.has(f)) }, { missing: [], extra: [] }, `${lang}: node scripts/voices.mjs`);
  }
});
test("which way to go, from the key that was played", () => {
  assert.equal(wayOf(60, [64]), "R2"); assert.equal(wayOf(67, [60]), "L4"); assert.equal(wayOf(60, [61]), "Rnext"); assert.equal(wayOf(60, [72]), "Roctave"); assert.equal(wayOf(60, [66]), "Rblack"); assert.equal(wayOf(61, [65]), "Rnear"); assert.equal(wayOf(48, [84]), "Rfar"); assert.equal(wayOf(60, [48, 62]), "R1"); assert.equal(wayOf(60, []), null);
  for (let a = 36; a < 97; a++) for (let b = 36; b < 97; b++) { const k = wayOf(a, [b]); assert.ok(a === b ? k === null : WAYS[k!]?.length, `${a} ${b} ${k}`); }
});
test("what is said changes from one time to the next", () => {
  for (const [k, l] of Object.entries(CUES)) { const seen = Array.from({ length: 60 }, () => pick(l)); for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], k); assert.equal(new Set(seen).size, l.length, k); }
});
test("a voice goes faster or slower without changing its pitch", () => {
  const sr = 48000, x = Float32Array.from({ length: sr * 2 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 200 * i) / sr));
  for (const rate of [0.75, 0.95, 1, 1.25, 1.5]) {
    const y = stretch(x, rate, sr); assert.ok(Math.abs(y.length - x.length / rate) < 2); let ups = 0, top = 0; for (let i = 2001; i < y.length - 2000; i++) { if (y[i - 1] < 0 && y[i] >= 0) ups++; top = Math.max(top, Math.abs(y[i])); }
    const hz = ups / ((y.length - 4001) / sr); assert.ok(Math.abs(hz - 200) < 4, `${rate}: ${hz} Hz`); assert.ok(top > 0.45 && top < 0.56, `${rate}: ${top}`);
  }
});
