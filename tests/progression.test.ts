import test from "node:test";
import assert from "node:assert/strict";
import { COURSE, LESSONS, lessonOf, stageOf } from "../src/music/course";
import { TAUGHT, WARM_UP } from "../src/engine/coach";
import { answerKey, START_ANSWER } from "../src/music/exercises";
import { parse, pitch } from "../src/music/notation";
import { bassy, CARDS, cardQuestion, Deck, onLine } from "../src/music/reading";
/** Which lesson presents each written note. From here on, nobody is asked to read what is not in this list yet. */
const WRITTEN: Record<string, string> = { "treble-clef": "G4", "do-on-staff": "C4", "re-on-staff": "D4", "mi-on-staff": "E4", "fa-on-staff": "F4", "la-on-staff": "A4", "si-on-staff": "B4", "do-re-high": "C5 D5", "mi-fa-high": "E5 F5", "bass-clef": "F3", "do-bass": "C3", "sol-bass": "G3", "re-mi-bass": "D3 E3", "la-si-bass": "A3 B3 bC4", "low-bass": "G2 A2 B2", ledger: "tB3 G5 A5" };
const at = (id: string) => { const l = lessonOf(id); assert.ok(l, id); return l!.index; }, FIRST = LESSONS.filter((l) => stageOf(COURSE[l.module]) === 1);
const key = (n: string, bass: boolean) => (/^[tb]/.test(n) ? n : `${bass ? "b" : "t"}${n}`), names = (h = "") => [...h.matchAll(/\b([A-G][#b]?\d)/g)].map((m) => m[1]);
const all = (f: (say: (ok: unknown, text: string) => void) => void) => { const bad: string[] = []; f((ok, text) => { if (!ok) bad.push(text); }); assert.deepEqual(bad, []); };
test("nobody is asked to read a note that has not been presented, and no lesson presents more than three", () => all((say) => {
  const known = new Set<string>(), end = at("reading-check");
  for (const l of FIRST) {
    const fresh = (WRITTEN[l.id] ?? "").split(" ").filter(Boolean); say(fresh.length <= 3, `${l.id} presents ${fresh.length}`); for (const n of fresh) known.add(key(n, !/^t/.test(n) && bassy(n.replace(/^[tb]/, ""))));
    if (l.index > end) break;
    for (const [i, s] of l.steps.entries()) {
      if (s.do === "play" && s.eyes) for (const [h, bass] of [[s.staff!.r, false], [s.staff!.l, true]] as const) for (const n of names(h)) say(known.has(key(n, bass)), `${l.id} ${i} asks for ${n}`);
      if (s.do === "drill" && ["play", "read"].includes(s.card ?? "")) for (const n of s.notes!.split(" ")) say(known.has(key(n, s.type === "bass")), `${l.id} ${i} asks for ${n}`);
      say(!(s.do === "drill" && !s.card && ["treble", "bass"].includes(s.type)), `${l.id} ${i}: an exercise with notes that may not have been taught`);
      if (l.index >= at("do-on-staff") && s.do === "play" && !s.guide && s.mode !== "tap") say(s.eyes, `${l.id} ${i} says nothing about its lights`);
    }
  }
}));
test("each difficulty has its own lesson before it is used", () => all((say) => {
  const need = (l: { id: string; index: number }, i: number, from: string, what: string) => say(l.index >= at(from), `${l.id} ${i}: ${what} before ${from}`);
  for (const l of FIRST) for (const [i, s] of l.steps.entries()) {
    if (s.do !== "play") continue; const r = parse(s.staff!.r ?? ""), left = parse(s.staff!.l ?? ""), both = [...r, ...left];
    if (s.mode) need(l, i, "long-short", "in time"); if (s.mode === "tempo") need(l, i, "quarters", "in time with its notes");
    if (both.some((e) => e.midi.length && e.beats === 0.5)) need(l, i, "eighths", "eighth notes"); if (both.some((e) => e.beats === 1.5)) need(l, i, "dotted", "dotted notes");
    if (s.staff!.time?.[0] === 3) need(l, i, "three-four", "three beats");
    if (both.some((e) => e.midi.some((m) => [1, 3, 6, 8, 10].includes(m % 12)))) need(l, i, "steps", "black keys");
    if (r.some((e) => e.midi.length > 1) || left.some((e) => e.midi.length > 1)) need(l, i, "two-keys", "two keys at once");
    if (left.some((e) => e.midi.length)) { need(l, i, "fingers", "the left hand");
      const span = (x: typeof r) => { let t = 0; return x.flatMap((e) => { const a = t; t += e.beats; return e.midi.length ? [[a, t]] : []; }); };
      if (span(r).some(([a, b]) => span(left).some(([c, d]) => a < d && c < b))) need(l, i, "same-finger", "both hands at once"); }
  }
}));
// After a rest or a long note there is time to take the hand elsewhere.
test("inside one position the hand reaches every key, and the thumb passes only once it has been taught", () => all((say) => {
  for (const l of FIRST) { if (l.index >= at("open-close")) break; for (const [i, s] of l.steps.entries()) { if (s.do !== "play" || s.mode === "tap") continue;
    for (const [h, side] of [[s.staff!.r, 1], [s.staff!.l, -1]] as const) { let last: { m: number; f: number } | null = null;
      for (const x of (h ?? "").split(/[\s|]+/)) { if (/^r/.test(x)) { last = null; continue; } const n = /^([A-G][#b]?\d)(?:\/(\d))?/.exec(x); if (!n) continue; if (!n[2]) { last = null; continue; } const long = /:[234]/.test(x), now = { m: pitch(n[1]), f: Number(n[2]) };
        if (last && now.f !== last.f) { const d = (now.m - last.m) * side, k = now.f - last.f; say(d === 0 || Math.sign(d) === Math.sign(k), `${l.id} ${i}: ${x} crosses`); say(Math.abs(d) <= Math.abs(k) * 2 + 2, `${l.id} ${i}: ${x} stretches ${Math.abs(d)} with ${Math.abs(k)} fingers`); }
        last = long ? null : now; } } } }
}));
test("what was learnt comes back: no long stretch of the first stage without cards or reading by eye", () => all((say) => {
  let since = 0; for (const l of FIRST.slice(at("cde-find"), at("reading-check"))) { since = l.steps.some((s) => (s.do === "drill") || (s.do === "play" && s.eyes)) ? 0 : since + 1; say(since <= 8, `${since} lessons without review at ${l.id}`); }
}));
test("today's exercises wait for their lesson", () => {
  const after: Record<string, string> = { find: "fa-sol-la-si", name: "fa-sol-la-si", value: "halves-wholes", rhythm: "halves-wholes", treble: "mi-fa-high", bass: "la-si-bass", scale: "c-major", interval: "fourths-fifths", dict: "fourths-fifths", quality: "major-or-minor", chord: "major-or-minor" };
  for (const [t, id] of Object.entries(after)) assert.equal(TAUGHT[t], at(id) + 1, t); assert.equal(WARM_UP, at("first-tunes") + 1);
});
test("cards: one right answer, never two alike, and the key asked for is accepted", () => {
  const pool = "C4 D4 E4 F4 G4 A4 B4 C5".split(" "), low = "G2 A2 B2 C3 D3 E3 F3 G3 A3 B3".split(" ");
  for (const card of CARDS) for (const among of [pool, low, ["C4", "G4"]]) for (const n of among) for (let k = 0; k < 20; k++) {
    const q = cardQuestion(card, n, among); if (q.choices) { assert.equal(q.choices.filter((c) => c.ok).length, 1, `${card} ${n}`); assert.ok(q.choices.length >= 2); assert.equal(new Set(q.choices.map((c) => c.text?.[0] ?? c.pc)).size, q.choices.length); }
    else { assert.ok(answerKey(q, START_ANSWER, pitch(n)).right, `${card} ${n}`); assert.ok(!answerKey(q, START_ANSWER, pitch(n) + 1).right); }
  }
  assert.ok(onLine("E4", false) && onLine("F5", false) && !onLine("F4", false) && onLine("G2", true) && onLine("A3", true) && !onLine("C3", true));
});
test("the deck shows every note, none twice in a row, and what went wrong comes back after two more", () => {
  const notes = ["C4", "D4", "E4", "F4"], d = new Deck(notes), seen = Array.from({ length: 40 }, () => d.next());
  for (const n of notes) assert.equal(seen.filter((x) => x === n).length, 10); assert.ok(seen.every((x, i) => !i || x !== seen[i - 1]));
  for (let k = 0; k < 50; k++) { const e = new Deck(notes); for (let i = 0; i < k % 5; i++) e.next(); const bad = e.next(); e.missed(); const next = [e.next(), e.next(), e.next()]; assert.ok(next.includes(bad), next.join()); assert.notEqual(next[0], bad); }
});
