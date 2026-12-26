import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { LESSONS } from "../src/music/course";
import { lessonTexts, spoken, voiceKey, VOICES } from "../src/music/spoken";

test("symbols are written as they are read aloud", () => {
  assert.equal(spoken("F♯m7♭5", "es"), "Fa sostenido menor siete, bemol cinco."); assert.equal(spoken("F♯m7♭5", "en"), "F sharp minor seven, flat five.");
  assert.equal(spoken("I, ♭VII, IV, I", "es"), "Uno, bemol siete, cuatro, uno."); assert.equal(spoken("ii, V, i en la menor", "es"), "Dos, cinco, uno en la menor.");
  assert.equal(spoken("¿Cuántos pulsos grandes tiene un 6/8?", "es"), "¿Cuántos pulsos grandes tiene un seis por ocho?");
  assert.equal(spoken("Título\nUn texto sin nada raro.", "es"), "Título.\nUn texto sin nada raro.");
});
test("no sign that a voice cannot read is left in the course", () => {
  for (const lang of VOICES) for (const l of LESSONS) for (const x of lessonTexts(l, lang)) assert.doesNotMatch(spoken(x, lang), /[♯♭♮#—–/+=]|\bundefined\b|\bmaj\d|\bm7/, `${l.id}: ${spoken(x, lang)}`);
});
test("every text of the course has its recording, and no recording is left over", () => {
  for (const lang of VOICES) {
    const want = new Set(LESSONS.flatMap((l) => lessonTexts(l, lang)).map((x) => `${voiceKey(x)}.ogg`)), have = new Set(fs.readdirSync(path.join("public/voice", lang)).filter((f) => f.endsWith(".ogg")));
    assert.deepEqual({ missing: [...want].filter((f) => !have.has(f)), extra: [...have].filter((f) => !want.has(f)) }, { missing: [], extra: [] }, `${lang}: node scripts/voices.mjs`);
  }
});
