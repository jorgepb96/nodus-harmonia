import test from "node:test";
import assert from "node:assert/strict";
import { answerKey, GROUPS, judgeRhythm, makeQuestion, START_ANSWER, TYPES, type KeyAnswer, type Level, type Question } from "../src/music/exercises";
import { EXERCISE_SKILL } from "../src/engine/coach";
import { parse, toMusicXml } from "../src/music/notation";
const dice = (seed: number) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
const each = (f: (q: Question, type: string, level: Level, i: number) => void, n = 400) => { for (const t of TYPES) for (const l of [1, 2, 3] as Level[]) { const d = dice(t.length * 97 + l); for (let i = 0; i < n; i++) f(makeQuestion(t, l, d), t, l, i); } };
const press = (q: Question, keys: number[]) => keys.reduce<KeyAnswer>((a, m) => answerKey(q, a, m), START_ANSWER);
const rightKeys = (q: Question) => q.seq ?? q.set ?? (q.key !== undefined ? [q.key] : q.pc !== undefined ? [60 + q.pc] : null);

test("every kind has a name, a group and a skill it trains", () => { const g = GROUPS.flatMap((x) => x.types); assert.deepEqual([...g].sort(), [...TYPES].sort()); for (const t of TYPES) assert.ok(EXERCISE_SKILL[t], t); });
test("14,400 questions: each can be answered in exactly one way that is shown", () => each((q, t, l) => {
  const where = `${t} ${l} ${JSON.stringify(q).slice(0, 200)}`;
  if (q.choices) { assert.equal(q.choices.filter((c) => c.ok).length, 1, where); const names = q.choices.map((c) => c.pc ?? c.text![0]); assert.equal(new Set(names).size, names.length, where); assert.ok(q.choices.length >= 2, where); }
  else if (q.rhythm) assert.ok(q.staff, where); else assert.ok(rightKeys(q)?.length, where);
  for (const s of [q.title, q.sub]) if (s) { assert.ok(s[0] && s[1], where); assert.equal(s[0].includes("{n}"), s[1].includes("{n}"), where); if (s[0].includes("{n}")) assert.ok(q.note !== undefined, where); }
}));
test("the right keys are accepted at once and the question ends", () => each((q, t, l) => { const k = rightKeys(q); if (q.choices || !k) return; const a = press(q, k); assert.ok(a.done && a.right && !a.slip, `${t} ${l} ${JSON.stringify(q)}`); }));
test("a wrong key does not close the question: it stays until the right one, and that is no longer the first try", () => each((q) => {
  if (q.pc === undefined && q.key === undefined) return; const good = rightKeys(q)![0], miss = answerKey(q, START_ANSWER, good + 1); assert.ok(!miss.done && miss.bad === good + 1); assert.ok(!answerKey(q, miss, good + 2).done);
  const fixed = answerKey(q, miss, good); assert.ok(fixed.done && !fixed.right && fixed.bad === null);
}));
test("a wrong key is never taken for right", () => each((q, t, l) => { const k = rightKeys(q); if (q.choices || !k) return; const x = k[0] + 1; if (q.set?.some((m) => (m - x) % 12 === 0)) return; const a = answerKey(q, START_ANSWER, x); assert.ok(!a.right && a.bad === x, `${t} ${l}`); }));
test("notes to play fit on the keys that are drawn", () => each((q, t) => { const [lo, hi] = t === "bass" ? [36, 72] : [48, 84]; for (const m of [...(rightKeys(q) ?? []), ...(q.mark ?? [])]) assert.ok(m >= lo && m <= hi, `${t} ${m}`); }));
test("the note on the staff is the one asked for", () => each((q, t) => { if (t !== "treble" && t !== "bass") return; const n = parse((q.staff!.r ?? q.staff!.l)!).flatMap((e) => e.midi); assert.ok(n.includes(q.key!), JSON.stringify(q)); assert.ok(toMusicXml(q.staff!).includes(t === "bass" ? "<sign>F" : "<sign>G")); }));
test("what is heard is what is asked: intervals, triads and dictation", () => each((q, t) => {
  if (t === "interval") { const n = q.sound!.flatMap((s) => s.midi), d = Math.abs(n[1] - n[0]); const names: Record<string, number> = { "Segunda menor": 1, "Segunda mayor": 2, "Tercera menor": 3, "Tercera mayor": 4, "Cuarta justa": 5, "Quinta justa": 7, "Sexta menor": 8, "Sexta mayor": 9, "Séptima menor": 10, "Séptima mayor": 11, Octava: 12, "Tritono": 6 }; assert.equal(names[q.choices!.find((c) => c.ok)!.text![0]], d); }
  if (t === "dict") assert.deepEqual(q.sound!.slice(-q.seq!.length).flatMap((s) => s.midi), q.seq);
}));
test("rhythm: in time passes, late or missing does not, a constant delay is forgiven", () => {
  const r = [1, 0.5, 0.5, 2], at = [0, 1, 1.5, 2];
  assert.ok(judgeRhythm(r, at).right); assert.ok(judgeRhythm(r, at.map((x) => x + 0.12)).right); assert.ok(!judgeRhythm(r, [0, 1, 2]).right); assert.ok(!judgeRhythm(r, [0, 1, 1.95, 2.6]).right); assert.ok(!judgeRhythm(r, []).right); assert.ok(!judgeRhythm(r, [0, 0.5, 1, 1.5, 2]).right);
});
