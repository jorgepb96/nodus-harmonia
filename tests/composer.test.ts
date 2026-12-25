import test from "node:test";
import assert from "node:assert/strict";
import { composePrompt, jsonIn, NEW_PIECE, PIECE_SCHEMA, ROUND_SCHEMA, SCALE_KINDS, CHORD_KINDS, SESSION_SCHEMA, tutorPrompt, DRILL_TYPES, type ComposeRequest, type RawPiece, type Retry, type TutorRequest } from "../shared/ai/music";
import type { Analysis } from "../src/engine/difficulty";
import { compose, fifthsOf, passageOf, readPiece } from "../src/music/composer";
import { prepare, questionOf, readRound, readSession } from "../src/music/custom";
import { answerKey, START_ANSWER } from "../src/music/exercises";
import { toMusicXml, parse } from "../src/music/notation";
import { random, score } from "./helpers";

const ask: ComposeRequest = { ...NEW_PIECE, level: 3 };
const raw = (o: Partial<RawPiece> = {}): RawPiece => ({ title: "Marea", description: "Una.", tonic: "G", mode: "major", beats: 4, unit: 4, bpm: 90, pedal: false, bars: [{ right: "(D4:1 E4:.5 F#4:.5 G4:2)", left: "!p G2+D3:4" }, { right: "A4:1.5 B4:.5 A4:1 r:1", left: "D3:2 D3:2" }, { right: "G4:4", left: "G2:4" }], ...o });
const read = (o: Partial<RawPiece> = {}, r = ask) => readPiece(JSON.stringify(raw(o)), r);
/** Total length of each voice of each bar, from the written page itself. */
const lengths = (xml: string) => [...xml.matchAll(/<measure[\s\S]*?<\/measure>/g)].map(([m]) => m.split("<backup>").map((v) => [...v.replace(/^[\s\S]*?<\/duration><\/backup>/, "").matchAll(/<note>([\s\S]*?)<\/note>/g)].filter((n) => !n[1].includes("<chord/>")).reduce((s, n) => s + Number(/<duration>(\d+)/.exec(n[1])![1]), 0)));

test("a good answer becomes a score, with nothing to complain about", () => {
  const { piece, problems } = read(); assert.deepEqual(problems, []); assert.equal(piece!.title, "Marea"); assert.match(piece!.xml, /<fifths>1<\/fifths>/); assert.match(piece!.xml, /<staves>2<\/staves>/);
  assert.deepEqual(lengths(piece!.xml).flat(), Array(6).fill(96)); assert.match(piece!.xml, /<dynamics><p\/><\/dynamics>/); assert.match(piece!.xml, /<slur type="start"/);
});
test("the answer is found inside words, fences or thoughts", () => {
  for (const s of ["```json\n{\"a\":1}\n```", "Here: {\"a\":1} enjoy", "<think>{no}</think>{\"a\":1}"]) assert.deepEqual(jsonIn(s), { a: 1 });
  assert.throws(() => jsonIn("nothing")); assert.equal(readPiece("nothing", ask).piece, null);
});
test("bars that do not add up are reported and mended", () => {
  const { piece, problems } = read({ bars: [{ right: "C4:1 D4:1", left: "C3:4" }, { right: "C4:3 D4:3", left: "C3:4" }, { right: "C4:1 E4:1 G4:2", left: "C3:4" }, { right: "C4:1 E4:1 G4:2", left: "C3:4" }, { right: "C4:4", left: "C3:4" }] });
  assert.equal(problems.length, 2); assert.match(problems[0], /bar 1, right.*2 and must be 4/); assert.deepEqual(lengths(piece!.xml).flat(), Array(10).fill(96));
});
test("mostly broken answers are not passed off as music", () => { assert.equal(read({ bars: Array.from({ length: 4 }, () => ({ right: "C4:1 D4:1 E4:.5 F4:.5", left: "C3+G3:1" })) }, { ...ask, hands: "both" }).piece, null); });
test("nonsense tokens, impossible notes and wide chords are caught", () => {
  const { piece, problems } = read({ bars: [{ right: "H4:1 C4:1 D4:1 E4:1", left: "C3:4" }, { right: "C4+C6:4", left: "C3+D3+E3+F3+G3+A3:4" }, { right: "C4:1 D4:1 E4:1 F4:1", left: "C3:4" }] });
  assert.ok(problems.some((p) => p.includes("H4:1"))); assert.ok(problems.some((p) => p.includes("too wide"))); assert.ok(!piece!.xml.includes("NaN"));
});
test("triplets, ties and compound time are written whole", () => {
  const a = read({ bars: [{ right: "C4:.333 D4:.333 E4:.333 F4:1 G4:2~", left: "C3:4" }, { right: "G4:1 A4:.33 B4:.33 C5:.34 D5:2", left: "C3:4" }] });
  assert.deepEqual(a.problems, []); assert.deepEqual(lengths(a.piece!.xml).flat(), [96, 96, 96, 96]); assert.match(a.piece!.xml, /<tie type="start"\/>/); assert.match(a.piece!.xml, /<actual-notes>3/);
  const b = read({ beats: 6, unit: 8, bars: [{ right: "C4:.5 D4:.5 E4:.5 F4:1.5", left: "C3:3" }, { right: "G4:3", left: "C3:1.5 G3:1.5" }] }); assert.deepEqual(b.problems, []); assert.deepEqual(lengths(b.piece!.xml).flat(), [72, 72, 72, 72]);
  assert.equal(parse("C4:1~ C4:2 D4:1").length, 2); assert.equal(parse("C4:1~ D4:2").length, 2);
});
test("a tie towards another note is dropped, not guessed", () => { assert.ok(!read({ bars: [{ right: "C4:1 D4:1 E4:2~", left: "C3:4" }, { right: "F4:1 G4:1 A4:2~", left: "C3:4" }] }).piece!.xml.includes("<tie ")); });
test("the resting hand rests, whatever the model writes", () => {
  const { piece, problems } = read({ bars: [...raw().bars, ...raw().bars] }, { ...ask, hands: "L" }); assert.ok(problems.some((p) => p.includes("must rest"))); assert.ok(![...piece!.xml.matchAll(/<note>[\s\S]*?<\/note>/g)].some(([n]) => n.includes("<pitch>") && n.includes("<staff>1</staff>")));
});
test("key signatures, minor and enharmonic", () => { assert.deepEqual([fifthsOf("C", "major"), fifthsOf("A", "minor"), fifthsOf("D", "minor"), fifthsOf("Eb", "major"), fifthsOf("C#", "minor"), fifthsOf("Db", "minor"), fifthsOf("Ab", "minor")], [0, 0, -1, -3, 4, 4, -7]); });
test("ten thousand random answers never break the page nor its bars", () => {
  const dice = random(5), pick = <T,>(a: T[]) => a[Math.floor(dice() * a.length)]; let ok = 0;
  const tok = () => pick(["C4", "F#4", "Bb3", "r", "C4+E4+G4", "C3+C5", "Z", "C99", "", "Cb4", "E#5", "C4+C4"]) + pick([":1", ":.5", ":.25", ":.333", ":.667", ":2", ":4", ":1.3", ":0", "", ":-1", ":1/3", ":1'", ":.75>"]) + pick(["", "", "", "~", ")"]);
  for (let i = 0; i < 10000; i++) {
    const beats = pick([2, 3, 4, 5, 6, 7, 12]), unit = pick([2, 4, 8]), good = () => Array.from({ length: (beats * 8) / unit }, () => pick(["C4", "D4", "r", "E4+G4"]) + ":.5").join(" "), wild = () => Array.from({ length: Math.floor(dice() * 7) }, tok).join(" "), side = () => (dice() < 0.65 ? good() : wild());
    const bars = Array.from({ length: 1 + Math.floor(dice() * 6) }, () => ({ right: side(), left: side() }));
    const { piece } = readPiece(JSON.stringify(raw({ beats, unit, bars })), ask); if (!piece) continue; ok++;
    assert.ok(!/NaN|undefined|null/.test(piece.xml)); for (const n of lengths(piece.xml).flat()) assert.equal(n, (beats * 96) / unit, piece.xml);
  }
  assert.ok(ok > 4000, String(ok));
});
const measured = (level: number, seconds = 60) => ({ level, seconds, notes: 40 }) as Analysis;
test("wrong bars and a missed level go back to the model; the nearest result stays", async () => {
  const told: (Retry | undefined)[] = [], levels = [7, 3]; const c = await compose(ask, async (r) => { told.push(r); return JSON.stringify(raw({ title: `T${told.length}` })); }, async () => measured(levels[told.length - 1]));
  assert.equal(told.length, 2); assert.equal(told[0], undefined); assert.match(told[1]!.problems.join(), /7 of 10 and 3 was asked/); assert.equal(c.piece.title, "T2"); assert.equal(c.tries, 2);
  let n = 0; const d = await compose(ask, async () => { if (n++) throw new Error("quota"); return JSON.stringify(raw()); }, async () => measured(6)); assert.equal(d.analysis.level, 6); // The first draft survives a failed retouch.
  n = 0; await assert.rejects(compose(ask, async () => { n++; return "sorry"; }, async () => measured(3)), /compose-unusable/); assert.equal(n, 3);
  await assert.rejects(compose(ask, async () => { throw new Error("no key"); }, async () => measured(3)), /no key/);
});
test("the request reaches the model whole, and films ask for atmosphere, not for their tunes", () => {
  const { system, prompt } = composePrompt({ ...ask, idea: "como el Señor de los Anillos", styles: ["cinematic"], mood: "epic", hands: "R", tonic: "D", mode: "minor", meter: "6/8", tempo: "slow", focus: "arpeggios", passage: "right: C4:1" });
  for (const s of ["Señor de los Anillos", "cinematic", "epic", "right hand plays", "Tonic D, minor", "6/8", "50 to 72", "arpeggios", "<bars>", "level 3 of 10"]) assert.ok(prompt.includes(s), s);
  assert.match(system, /Never reproduce/); assert.match(composePrompt(ask, { answer: "x", problems: ["y"] }).prompt, /- y/); assert.match(composePrompt({ ...ask, base: "{}", change: "easier" }).prompt, /make it easier/);
});
test("schemas are strict all the way down, as providers demand", () => {
  const walk = (s: Record<string, unknown>) => { if (s.type === "object") { assert.equal(s.additionalProperties, false); assert.deepEqual(s.required, Object.keys(s.properties as object)); for (const v of Object.values(s.properties as object)) walk(v); } if (s.type === "array") walk(s.items as never); for (const k of ["minItems", "minimum", "maxLength"]) assert.ok(!(k in s)); };
  for (const s of [PIECE_SCHEMA, SESSION_SCHEMA, ROUND_SCHEMA]) walk(s.schema as never);
});
const it = (notes: string[], kind = "", beats: number[] = []) => ({ notes, kind, beats });
test("the app works out the answers of the tutor's questions", () => {
  assert.equal(questionOf("find", 1, it(["F#4"]))!.pc, 6); assert.equal(questionOf("treble", 1, it(["Bb4"]))!.key, 70); assert.equal(questionOf("bass", 1, it(["C6"])), null);
  for (const k of SCALE_KINDS) { const q = questionOf("scale", 2, it(["D4"], k))!; assert.equal(q.seq![0], 62); assert.equal(q.seq!.at(-1), 74); }
  for (const k of CHORD_KINDS) { const q = questionOf("chord", 2, it(["C4"], k))!; let a = START_ANSWER; for (const m of q.set!) a = answerKey(q, a, m); assert.ok(a.right, k); }
  assert.deepEqual(questionOf("chord", 1, it(["C4"], "major7"))!.set, [60, 64, 67, 71]);
  for (const t of ["name", "interval", "quality", "value", "high"] as const) { const q = questionOf(t, 3, t === "value" ? it([], "", [1.5]) : t === "quality" ? it(["C4"], "augmented") : t === "name" ? it(["Eb4"]) : it(["C4", "A4"]))!; assert.equal(q.choices!.filter((c) => c.ok).length, 1, t); }
  assert.equal(questionOf("interval", 3, it(["A4", "C4"]))!.choices!.find((c) => c.ok)!.text![1], "Major sixth");
  assert.equal(questionOf("rhythm", 1, it([], "", [1, 1, 1])), null); assert.deepEqual(questionOf("rhythm", 1, it([], "", [1, 1, 2]))!.rhythm, [1, 1, 2]); assert.equal(questionOf("scale", 1, it(["C4"], "major7")), null); assert.equal(questionOf("find", 1, it(["Q"])), null);
});
test("every drawn question has a page the engraver accepts", () => { for (const [t, x] of [["treble", it(["F#5"])], ["bass", it(["Eb2"])], ["rhythm", it([], "", [1.5, 0.5, 2])], ["value", it([], "", [3])]] as const) assert.match(toMusicXml(questionOf(t, 2, x)!.staff!), /<note>/); });
const drill = (type: string, items: object[]) => ({ type, level: 2, title: "t", why: "w", items });
const five = ["C4", "D4", "E4", "F4", "G4"].map((n) => it([n]));
test("a session keeps what is valid, says what is not, and never invents", () => {
  const s = readSession(JSON.stringify({ title: "S", diagnosis: "d", advice: "a", study: { idea: "x", focus: "weird", hands: "Q", level: 40 }, drills: [drill("find", [...five, five[0]]), drill("juggling", five), drill("bass", [it(["C7"])])] }));
  assert.equal(s.session!.drills.length, 1); assert.equal(s.session!.drills[0].questions.length, 5); assert.equal(s.problems.length, 4); assert.deepEqual(s.session!.study, { idea: "x", focus: "", hands: "both", level: 10 });
  assert.equal(readSession("{}").session, null); assert.equal(readRound(JSON.stringify(drill("find", five)), "find", 3).session!.level, 3);
});
test("the tutor is asked again only when needed", async () => {
  let n = 0; const good = JSON.stringify(drill("find", five)), read2 = (a: string) => readRound(a, "find", 1);
  await prepare(async () => { n++; return good; }, read2); assert.equal(n, 1); n = 0; await prepare(async () => (n++ ? good : "no"), read2); assert.equal(n, 2); await assert.rejects(prepare(async () => "no", read2), /tutor-unusable/);
});
test("the tutor's request carries what the app knows and nothing else", () => {
  const r: TutorRequest = { language: "es", goal: "mano izquierda", minutes: 15, overall: 2.4, skills: [{ skill: "left", level: 1.6, sure: 0.7 }], lessons: "12 of 85", exercises: [{ type: "bass", level: 1, rate: 55 }], pieces: [], before: ["Bajos firmes"] }, p = tutorPrompt(r);
  for (const s of ["mano izquierda", "left 1.6", "bass level 1 55 %", "Bajos firmes", "3 drills"]) assert.ok(p.prompt.includes(s), s); for (const t of DRILL_TYPES) assert.ok(p.system.includes(`- ${t}:`), t); assert.match(tutorPrompt({ ...r, only: "bass", onlyLevel: 2 }).prompt, /one round of 10 items of the kind "bass" at level 2/);
});
test("the bars that fail are told in the same notation", () => { const p = passageOf(score({ R: "C4:1 D4:1 E4:2 | F4:4", L: "C3+G3:4 | -:4" }), [0, 1]); assert.equal(p, "right: C4:1 D4:1 E4:2 | left: C3+G3:4\nright: F4:4 | left: rest"); });
