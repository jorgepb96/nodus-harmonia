import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { COURSE, LESSON_COUNT, lessonOf, LESSONS, nextLesson, STAGES, stageOf } from "../src/music/course";
import { CHORD_BANK, CHORD_IDS, chordQuestion, kindOf, stack } from "../src/music/chords";
import { answerKey, START_ANSWER, TYPES } from "../src/music/exercises";
import { beatsIn, parse, toMusicXml, toSound } from "../src/music/notation";
import type { Catalog } from "../src/music/library";
const catalog = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as Catalog;

const all = (f: (say: (ok: unknown, text: string) => void) => void) => { const bad: string[] = []; f((ok, text) => { if (!ok) bad.push(text); }); assert.deepEqual(bad, []); };
test("five stages in order, ids that never repeat, and always a next lesson", () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSON_COUNT); assert.equal(new Set(COURSE.map((m) => m.id)).size, COURSE.length); assert.deepEqual([...new Set(COURSE.map(stageOf))], STAGES.map((s) => s.n)); assert.deepEqual(COURSE.map(stageOf), COURSE.map(stageOf).sort());
  assert.equal(nextLesson([])!.index, 0); assert.equal(nextLesson(LESSONS.map((l) => l.id)), undefined); assert.equal(nextLesson([LESSONS[0].id])!.index, 1); assert.equal(lessonOf(LESSONS[3].id), LESSONS[3]);
  const from = LESSONS[100], needed = LESSONS.filter((l) => !COURSE[l.module].extra); assert.equal(nextLesson([], from.id), from); assert.equal(nextLesson([from.id], from.id)!.index, 101); assert.equal(nextLesson(needed.slice(needed.indexOf(from)).map((l) => l.id), from.id)!.index, 0, "what was skipped is offered at the end"); assert.ok(COURSE[nextLesson(needed.map((l) => l.id))!.module].extra, "extras come last");
});
test("the first lesson is already a song", () => { const l = LESSONS[0], notes = l.steps.flatMap((s) => (s.do === "play" ? parse(s.staff!.r!).flatMap((e) => e.midi) : [])); assert.equal(l.id, "first-song"); assert.ok(notes.length > 30);
  // Nothing is asked for that has not been shown: the hand, the numbers of the fingers and the five keys, each with its finger.
  const first = l.steps.findIndex((s) => s.do === "play"), before = l.steps.slice(0, first); assert.ok(before.some((s) => s.demo === "hand") && before.some((s) => s.do === "read" && s.fingers)); const shown = before.at(-1)!; assert.ok(notes.every((n) => shown.digits?.[n]), "each key of the song has been shown with its finger");
});
test("every stage but the first ends with a real piece, and each passage exists", () => all((say) => {
  const version = new Map(catalog.works.flatMap((w) => w.versions.map((v) => [v.id, { work: w.work, bars: v.bars, hands: v.hands }])));
  for (const st of STAGES) say(COURSE.filter((m) => stageOf(m) === st.n && !m.extra).at(-1)!.lessons.at(-1)!.steps.some((s) => s.do === "piece"), `stage ${st.n}`);
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) if (s.do === "piece") { const v = version.get(s.version); say(v && v.work === s.work, `${l.id} ${i}: ${s.version} is not ${s.work}`); if (v) say(s.from >= 1 && s.to >= s.from && s.to <= v.bars, `${l.id} ${i}: bars ${s.from}-${s.to} of ${v.bars}`); }
}));
test("the course teaches every chord of the bank", () => {
  const said = JSON.stringify(COURSE), seen = new Set<string>(); for (const l of LESSONS) for (const s of l.steps) { if (s.do === "drill") s.kinds?.forEach((k) => seen.add(k)); for (const x of [s.staff, s.hear]) for (const h of [x?.r, x?.l]) for (const m of (h ?? "").matchAll(/\[([^\]]+)\]/g)) seen.add(kindOf(m[1])); }
  assert.ok(said.length > 1e5); assert.deepEqual(CHORD_IDS.filter((k) => !seen.has(k)), []);
});
test("chord questions: every kind, on every root, can be answered on the keys shown", () => all((say) => {
  let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const kind of CHORD_IDS) for (let n = 0; n < 30; n++) for (const level of [1, 2, 3] as const) {
    const q = chordQuestion("chord", level, [kind], undefined, dice), w = `${kind || "major"} ${q.title[1]}`; say(q.set!.length === CHORD_BANK[kind].degrees.split(" ").length && new Set(q.set).size === q.set!.length, w); say(q.set!.every((m) => m >= 48 && m <= 84), `${w} out of the keyboard ${q.set}`);
    let a = START_ANSWER; for (const m of q.set!) a = answerKey(q, a, level === 3 && m + 12 <= 84 ? m + 12 : m); say(a.done && a.right, `${w} not accepted`);
    const r = chordQuestion("symbol", level, [kind], undefined, dice); say(r.choices!.filter((c) => c.ok).length === 1 && new Set(r.choices!.map((c) => c.text![0])).size === 4, `symbol ${w}`);
  }
  for (const n of ["C Eb G Bb", "Db F Ab C"].entries()) say(stack(n[0] ? "Dbmaj7" : "Cm7", n[0] ? "1 3 5 7" : "1 b3 5 b7", 60).names.map((x) => x.replace(/\d/, "")).join(" ") === n[1], n[1]);
}));
test("every text is there in both languages and is not the same text twice", () => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) { const w = `${l.id} ${i}`; if (s.do === "drill" || s.do === "piece") { assert.ok(s.es[0] && s.en[0], w); continue; } assert.ok(s.es[0] && s.en[0], w); assert.equal(Boolean(s.es[1]), Boolean(s.en[1]), w); if (s.es[1] && s.es[1].length > 30) assert.notEqual(s.es[1], s.en[1], w); if (s.do === "ask") { for (const o of s.options) assert.ok(o[0] && o[1], w); assert.equal(new Set(s.options.map((o) => o[0])).size, s.options.length, w); assert.ok(s.options.length >= 2, w); } }
});
test("every lesson has the player do something, not only read", () => all((say) => { for (const l of LESSONS) { say(l.steps.length >= 3, `${l.id} has ${l.steps.length} steps`); say(l.steps.some((s) => s.do !== "read"), `${l.id} only reads`); } }));
test("every step can be completed with the keys on screen", () => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) {
    const w = `${l.id} ${i}`, [lo, hi] = s.do === "press" ? s.keys ?? [48, 84] : s.do === "free" ? s.keys ?? [36, 84] : s.keys ?? [21, 108];
    if (s.do === "press") { assert.ok(s.exact || s.any, w); const from = Math.max(lo, s.low ?? 0), to = Math.min(hi, s.high ?? 127); if (s.exact) for (const m of s.exact) assert.ok(m >= from && m <= to, `${w} ${m}`); else { const n = Array.from({ length: to - from + 1 }, (_, k) => from + k).filter((m) => s.any!.includes(m % 12)).length; assert.ok(n >= (s.count ?? 1), `${w}: ${n} keys for ${s.count}`); } }
    if (s.do === "drill") assert.ok((TYPES as readonly string[]).includes(s.type) || (s.type === "symbol" && s.kinds) || s.card, w);
    if (s.do === "play") assert.ok(s.staff, w);
    if (s.do === "free" && s.only) assert.ok(s.only.every((p) => p >= 0 && p < 12), w);
    for (const m of s.mark ?? []) assert.ok(m >= lo && m <= hi, `${w} mark ${m}`);
  }
});
test("examples: whole bars, voices of the same length, sound for every note", () => all((say) => {
  for (const l of LESSONS) for (const [i, s] of l.steps.entries()) for (const [k, x] of [["staff", s.staff], ["hear", s.hear]] as const) {
    if (!x) continue; const w = `${l.id} ${i} ${k}`, full = ((x.time?.[0] ?? 4) * 4) / (x.time?.[1] ?? 4), len = [x.r, x.l, x.r2, x.l2].flatMap((y) => (y ? [beatsIn(parse(y))] : []));
    if (k === "staff") { say(len.every((n) => Math.abs(n - len[0]) < 0.01), `${w}: ${len.join(" / ")}`); try { toMusicXml(x); } catch (e) { say(false, `${w}: ${(e as Error).message}`); } }
    if (s.do === "play" && k === "staff") for (const h of [x.r, x.l, x.r2, x.l2]) if (h?.includes("|")) for (const [n, bar] of h.split("|").entries()) { const b = beatsIn(parse(bar)); say(Math.abs(b - full) < 0.01 || (n === 0 && b < full) || (n === h.split("|").length - 1 && b < full), `${w} bar ${n + 1}: ${b} of ${full}`); }
    if ([x.r, x.l].some((y) => y && parse(y).some((e) => e.midi.length))) say(toSound(x).length > 0, w);
  }
}));
test("the pieces offered after each module are in the library", () => { const have = new Set(catalog.works.map((w) => w.work)); for (const m of COURSE) for (const p of m.pieces) assert.ok(have.has(p), `${m.id}: ${p}`); });
test("somebody who has never played begins with the right hand, and the left one is shown before it is asked for", () => {
  let shown = false;
  for (const l of LESSONS.slice(0, 32)) for (const s of l.steps) {
    if (s.fingers === "L" || s.fingers === "both") shown = true;
    if (s.staff?.l && s.do !== "read") assert.ok(shown, `${l.id} asks for the left hand before showing it`);
    if (l.index < 17) assert.ok(!s.staff?.l, `${l.id} has a left hand on the page`);
  }
});
