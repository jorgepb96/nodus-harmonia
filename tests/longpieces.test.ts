import test, { before } from "node:test";
import assert from "node:assert/strict";
import type { VerovioToolkit } from "verovio/esm";
import { composePrompt, keyReach, NEW_PIECE, PART_SCHEMA, partLevel, PIECE_SCHEMA, PLAN_SCHEMA, SIGNS_FROM, type ComposeRequest, type Plan, type PlanPart, type RawBar, type RawPiece, type Step } from "../shared/ai/music";
import { analyse } from "../src/engine/difficulty";
import { buildModel, type ScoreModel } from "../src/engine/model";
import { soundsOf } from "../src/engine/ornaments";
import { Judge } from "../src/engine/practice";
import { alike, compose, readPart, readPiece, readPlan, secondsOf, type Draft } from "../src/music/composer";
import { random, rig } from "./helpers";

let tk: VerovioToolkit; before(async () => { const [{ default: create }, { VerovioToolkit: Toolkit }] = await Promise.all([import("verovio/wasm"), import("verovio/esm")]); tk = new Toolkit(await create({ print() {}, printErr() {} } as never) as never); });
const play = (xml: string): ScoreModel => { assert.ok(tk.loadData(xml)); return buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch); };
const ask: ComposeRequest = { ...NEW_PIECE, level: 7, seconds: 60 };
const bar = (right: string, left = "C3:4", signs = ""): RawBar => ({ right, left, signs });
const raw = (bars: RawBar[], o: Partial<RawPiece> = {}): RawPiece => ({ title: "T", description: "D", tonic: "C", mode: "major", beats: 4, unit: 4, bpm: 60, pedal: false, bars, ...o });
const read = (bars: RawBar[], r = ask, o: Partial<RawPiece> = {}) => readPiece(JSON.stringify(raw(bars, o)), r);
const heard = (bars: RawBar[], r = ask, o: Partial<RawPiece> = {}) => { const x = read(bars, r, o); assert.deepEqual(x.problems, []); return play(x.piece!.xml); };
const right = (m: ScoreModel) => m.notes.filter((n) => n.hand === "R"), near = (a: number, b: number, d = 12) => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b}`);
const PLAIN = "C5:1 D5:1 E5:1 F5:1", OTHER = "G5:1 F5:1 E5:1 D5:1";

test("a hairpin goes little by little from one dynamic to the next, also over a bar line", () => {
  const v = right(heard([bar("!p C5:1 !cresc D5:1 E5:1 F5:1"), bar("G5:1 A5:1 !f B5:2"), bar("!dim C5:2 D5:2"), bar("!p E5:4")])).map((n) => n.vel);
  assert.equal(v[0], v[1]); for (let i = 2; i <= 6; i++) assert.ok(v[i] > v[i - 1], v.join()); assert.ok(v[8] < v[6] && v[9] < v[8], v.join());
  const x = read([bar("!p C5:1 !cresc D5:1 E5:1 F5:1"), bar(OTHER), bar(PLAIN), bar(OTHER)]).piece!.xml; assert.equal((x.match(/<wedge type="stop"/g) ?? []).length, 1); // Forgotten open: it closes by itself.
});
test("a fermata holds the note, and the rest waits for it", () => {
  const a = heard([bar(PLAIN), bar("G5:4"), bar(OTHER)]), b = heard([bar(PLAIN), bar("G5:4^", "C3:4^"), bar(OTHER)]);
  near(b.notes.find((n) => n.midi === 79)!.dms, a.notes.find((n) => n.midi === 79)!.dms / 0.6); near(b.measures[1].ms, a.measures[1].ms); near(b.measures[2].ms - a.measures[2].ms, 4000 / 0.6 - 4000); near(b.totalMs - a.totalMs, 4000 / 0.6 - 4000);
});
test("slowing down lasts until the tempo comes back", () => {
  const m = heard([bar(PLAIN), bar("!rit C5:1 D5:1 E5:1 F5:1"), bar("!atempo C5:1 D5:1 E5:1 G5:1"), bar(OTHER)]), gaps = right(m).slice(1).map((n, i) => n.ms - right(m)[i].ms);
  for (const g of gaps.slice(0, 4)) near(g, 1000); assert.ok(gaps[4] > 1000 && gaps[5] > gaps[4] && gaps[6] > gaps[5] && gaps[7] > gaps[6], gaps.join()); for (const g of gaps.slice(8)) near(g, 1000);
  assert.ok(m.tempo.every((t, i) => !i || t.q > m.tempo[i - 1].q)); assert.ok(m.notes.every((n) => Number.isFinite(n.ms) && n.dms > 0));
});
test("repeats and their two endings are played in order", () => {
  const m = heard([bar(PLAIN, "C3:4", "|:"), bar(OTHER), bar("C5:4", "C3:4", "1. :|"), bar("E5:4", "C3:4", "2."), bar("G5:4")]); assert.deepEqual(m.measures.map((x) => x.written), [0, 1, 2, 0, 1, 3, 4]); assert.equal(m.writtenMeasures, 5);
  const two = heard([bar(PLAIN, "C3:4", "|:"), bar(OTHER), bar("D5:4", "C3:4", "1."), bar("C5:4", "C3:4", ":|"), bar("E5:4", "C3:4", "2."), bar("F5:4"), bar("G5:4")]); assert.deepEqual(two.measures.map((x) => x.written), [0, 1, 2, 3, 0, 1, 4, 5, 6]);
  assert.deepEqual(heard([bar(PLAIN), bar(OTHER, "C3:4", ":|"), bar("C5:4", "C3:4", "|:"), bar("D5:4")]).measures.map((x) => x.written), [0, 1, 0, 1, 2, 3]); // An opening that never closes is not drawn.
});
test("key, time signature and tempo change in the middle", () => {
  const m = heard([bar(PLAIN), bar("F#5:1 G5:1 A5:1", "D3:3", "key=G time=3/4 tempo=120"), bar("F5:3", "G3:3"), bar(PLAIN, "C3:4", "key=C time=4/4 tempo=60")]);
  assert.deepEqual(m.measures.map((x) => `${x.beats}/${x.unit}`), ["4/4", "3/4", "3/4", "4/4"]); near(m.measures[1].ms, 4000); near(m.measures[2].ms, 5500); near(m.measures[3].ms, 7000); near(m.totalMs, 11000);
  assert.match(read([bar(PLAIN), bar("F#5:1 F5:3", "D3:4", "key=G")]).piece!.xml, /<fifths>1<\/fifths>[\s\S]*<step>F<\/step><alter>1<\/alter><octave>5<\/octave><\/pitch><duration>24<\/duration><voice>1<\/voice><type>quarter<\/type><staff>[\s\S]*<accidental>natural/);
});
test("ornaments sound with the neighbours of the key, and end on their note", () => {
  const m = heard([bar("E5:2{tr} C5:1{mordent} D5:1{turn}"), bar("F#5:2{tr} G5:2{B4,A5}", "C3:4", "key=G"), bar("D5:4")]), of = (midi: number) => soundsOf(m.notes.find((n) => n.midi === midi && !n.grace && n.orn)!).map((s) => s.midi);
  const t = of(76); assert.deepEqual([...new Set(t)], [76, 77]); assert.equal(t.at(-1), 76); assert.ok(t.length > 12); assert.deepEqual(of(72), [72, 71, 72]); assert.deepEqual(of(74), [76, 74, 72, 74]); assert.deepEqual([...new Set(of(78))], [78, 79]);
  const g = m.notes.filter((n) => n.grace).map((n) => n.midi); assert.deepEqual(g, [71, 81]);
  for (const n of m.notes) { const s = soundsOf(n); near(s.at(-1)!.ms + s.at(-1)!.dms, n.ms + n.dms, 0.01); }
});
test("the pupil who plays the ornament makes no mistakes, and neither does the one who leaves it out", () => {
  const m = heard([bar("E5:2{tr} C5:2{B4}"), bar("D5:4{turn}"), bar(PLAIN)]), all = right(m).filter((n) => !n.grace);
  for (const mode of ["tempo", "wait"] as const) for (const full of [true, false]) {
    const j = new Judge(m, { mode, hands: ["R"], speed: 1 }), keys = (full ? [...all.flatMap(soundsOf), ...m.notes.filter((n) => n.grace).map((n) => ({ midi: n.midi, ms: n.ms }))] : all).sort((a, b) => a.ms - b.ms);
    for (const k of keys) { j.advance(k.ms); j.noteOn(k.midi, 70, k.ms); } j.advance(Infinity); const r = j.result(1); assert.equal(r.wrong, 0, `${mode} ${full}`); assert.equal(r.hit, r.total);
  }
  const j = new Judge(m, { mode: "tempo", hands: ["R"], speed: 1 }); j.noteOn(61, 70, 100); assert.equal(j.result(1).wrong, 1);
});
test("the app plays the whole trill, at its speed", () => { const m = heard([bar("E5:4{tr}"), bar(PLAIN), bar(OTHER)]), g = rig(m, { mode: "listen" }); g.session.start(); g.run(5); assert.ok(g.bench.sounds.filter((s) => s.midi === 77).length > 15); });
test("what a level has not learnt yet is taken out, and said", () => {
  const { piece, problems } = read([bar("E5:2{tr} C5:2{B4}"), bar("!cresc D5:4{turn}", "C3:4", "key=E tempo=120"), bar(PLAIN)], { ...ask, level: 1 }); assert.ok(problems.length >= 4, problems.join("\n"));
  for (const x of ["trill-mark", "<grace", "wedge", "<turn", "<fifths>4"]) assert.ok(!piece!.xml.includes(x), x);
  for (const level of [1, 2, 3, 4, 5, 6, 10]) { const { system } = composePrompt({ ...ask, level }); assert.equal(system.includes("{tr} right after"), level >= SIGNS_FROM.trill); assert.equal(system.includes('"key=G"'), level >= SIGNS_FROM.key); assert.ok(system.includes("fermata")); }
});
test("the same bar over and over is not a piece", () => { assert.match(read(Array.from({ length: 8 }, () => bar(PLAIN))).problems.join(), /same bar/); assert.match(read([bar(PLAIN), ...Array.from({ length: 5 }, () => bar("r:4", "r:4")), bar(OTHER)]).problems.join(), /silent/); });

const long: ComposeRequest = { ...NEW_PIECE, level: 5, seconds: 300 };
const part = (o: Partial<PlanPart> = {}): PlanPart => ({ name: "Tema", role: "theme", bars: 16, returns: 0, exact: false, repeat: false, tonic: "C", mode: "major", beats: 4, unit: 4, bpm: 90, character: "Canta.", ...o });
const plan = (parts: PlanPart[]): Plan => ({ title: "Viaje", description: "Uno.", pedal: true, motif: [bar("C5:1 E5:1 G5:2")], parts });
const FORM = [part({ role: "introduction", bars: 4, name: "Intro" }), part({ name: "A", repeat: true }), part({ role: "contrast", name: "B", tonic: "A", mode: "minor", bpm: 100 }), part({ role: "return", returns: 2, name: "A2" }), part({ role: "ending", bars: 8, name: "Final" })];
test("the plan is brought to the length asked for, whatever the model counted", () => {
  for (const seconds of [120, 180, 300, 360]) { const { plan: p } = readPlan(JSON.stringify(plan(FORM)), { ...long, seconds }); near(secondsOf(p!.parts), seconds, seconds * 0.2); assert.ok(p!.parts.every((x) => x.bars >= 4 && x.bars <= 32)); }
  const { plan: p } = readPlan(JSON.stringify(plan([part(), part({ role: "contrast" }), part({ returns: 1, exact: true, bars: 4, tonic: "D" })])), long); assert.equal(p!.parts[2].bars, p!.parts[0].bars); assert.equal(p!.parts[2].tonic, "C");
});
test("a plan without return or contrast goes back, and keys stay within reach", () => {
  assert.match(readPlan(JSON.stringify(plan([part(), part(), part()])), long).problems.join(), /No theme comes back/); assert.match(readPlan(JSON.stringify(plan([part(), part({ returns: 1 }), part({ returns: 1 })])), long).problems.join(), /contrast/); assert.equal(readPlan(JSON.stringify(plan([part()])), long).plan, null); assert.equal(readPlan("no", long).plan, null);
  const far = readPlan(JSON.stringify(plan([part(), part({ tonic: "F#", role: "contrast", bpm: 140, beats: 3 }), part({ returns: 1 })])), { ...long, level: 2 }); assert.match(far.problems.join(), /too far/); assert.deepEqual(far.plan!.parts.map((x) => [x.tonic, x.bpm, x.beats]), [["C", 90, 4], ["C", 90, 4], ["C", 90, 4]]);
  assert.deepEqual([1, 3, 5, 7].map(keyReach), [0, 1, 3, 7]); assert.deepEqual([partLevel({ level: 5, seconds: 60 }), partLevel({ level: 5, seconds: 360 }), partLevel({ level: 1, seconds: 360 })], [5, 4, 1]);
});
test("a theme is recognised in another key and with other lengths, and another tune is not", () => {
  const a = [bar("C5:1 E5:1 G5:2"), bar("A5:1 G5:1 E5:2")]; assert.ok(alike(a, [bar("G5:.5 B5:.5 D6:3"), bar("E6:2 D6:1 B5:1")]) > 0.9); assert.ok(alike(a, [bar("G5:1 F5:1 E5:1 D5:1"), bar("C5:1 B4:1 A4:2")]) < 0.45);
});
/** A model that writes what it is asked for: a walk of its own in each part. */
function pen(o: { slip?: (n: number) => boolean; fail?: (n: number, s?: Step) => boolean } = {}) {
  const seen: Step[] = []; let n = 0; const dice = random(11);
  const music = (count: number, beats: number, seed: number): RawBar[] => { let at = 3 + (seed % 3); return Array.from({ length: count }, () => { const S = ["C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"], q = Array.from({ length: beats * 2 }, () => { at = Math.max(0, Math.min(7, at + Math.floor(dice() * 5) - 2)); return `${S[at]}:.5`; }); return { right: q.join(" "), left: Array.from({ length: beats }, (_, k) => (k ? "E3+G3:1" : "C3:1")).join(" ") }; }); };
  const f = async (_: unknown, s?: Step) => {
    n++; seen.push(s!); if (o.fail?.(n, s)) throw new Error("quota"); if (s!.kind === "plan") return JSON.stringify(plan(FORM)); const p = s!.plan.parts[s!.index]; if (o.slip?.(n)) return JSON.stringify({ bars: music(p.bars - 2, (p.beats * 4) / p.unit, n), second_ending: [] });
    const own = p.returns ? s!.done[p.returns - 1].slice(0, p.bars) : []; return JSON.stringify({ bars: [...own, ...music(p.bars - own.length, (p.beats * 4) / p.unit, n)], second_ending: p.repeat ? music(1, 4, 3) : [] });
  };
  return { f, seen };
}
const measure = async (d: Uint8Array) => analyse(play(new TextDecoder().decode(d)));
test("a piece of five minutes: planned, written in parts, joined and played to the end", async () => {
  const m = pen(), stages: string[] = [], c = await compose(long, m.f, measure, (s, at) => stages.push(at ? `${s} ${at.n}/${at.of} ${at.name}` : s)); near(c.analysis.seconds, 300, 60); assert.equal(m.seen[0].kind, "plan"); assert.ok(stages.includes("planning") && stages.includes("writing 2/5 A"), stages.join());
  const s = play(c.piece.xml); assert.deepEqual(readPiece(JSON.stringify(c.piece.raw), { ...long, tonic: "auto" }).problems.filter((x) => !/measures/.test(x)), []); assert.ok(s.measures.length > s.writtenMeasures, "the theme is played twice"); assert.ok(s.tempo.some((t) => Math.round(t.bpm) === 100)); assert.equal(c.piece.raw.bars.filter((b) => b.signs?.includes("key=")).length, 2);
  for (const x of m.seen) if (x.kind === "part") { const { prompt } = composePrompt(long, undefined, x); assert.ok(prompt.includes(`exactly ${x.plan.parts[x.index].bars} bars`)); assert.ok(prompt.includes("The motif")); }
  const last = m.seen.filter((x) => x.kind === "part").at(-1)!; assert.match(composePrompt(long, undefined, last).prompt, /last part: close the piece/);
});
test("a part with the wrong number of bars is written again", async () => { let told = 0; const m = pen({ slip: (n) => n === 3 }); await compose(long, async (r, s) => { if (r?.problems.some((x) => /must be exactly/.test(x))) told++; return m.f(r, s); }, measure); assert.equal(told, 1); });
test("what was written before a failure is not paid for twice", async () => {
  const draft: Draft = { done: [] }, a = pen({ fail: (_, s) => s?.kind === "part" && s.index === 2 }); await assert.rejects(compose(long, a.f, measure, undefined, draft), /quota/); assert.deepEqual(Array.from(draft.done, Boolean), [true, true, false, true, true]);
  const b = pen(); await compose(long, b.f, measure, undefined, draft); assert.ok(b.seen.every((s) => s.kind === "part" && s.index === 2)); assert.equal(draft.done.filter(Boolean).length, 5);
});
test("the parts that do not need one another are written at the same time, and a local model writes one by one", async () => {
  for (const [together, most] of [[4, 3], [1, 1]]) { const m = pen(); let now = 0, peak = 0; await compose(long, async (r, s) => { peak = Math.max(peak, ++now); await new Promise((f) => setTimeout(f, 5)); now--; return m.f(r, s); }, measure, undefined, { done: [] }, together); assert.equal(peak, most); const at = (i: number) => m.seen.findIndex((s) => s.kind === "part" && s.index === i); assert.ok(at(3) > at(1)); for (const s of m.seen) if (s.kind === "part" && s.index > 1) assert.ok(s.done[1].length, "the theme is known"); }
});
test("a return that nobody recognises and a contrast that copies go back", () => {
  const p = plan([part({ bars: 4 }), part({ bars: 4, role: "contrast" }), part({ bars: 4, returns: 1 })]), theme = [bar("C5:1 E5:1 G5:2"), bar("A5:1 G5:1 E5:2"), bar("F5:1 A5:1 C6:2"), bar("G5:2 C5:2")], down = [bar("G5:1 F5:1 E5:1 D5:1"), bar("C5:1 B4:1 A4:2"), bar("F5:1 E5:1 D5:2"), bar("C5:4")], one = { bars: theme, second: [] };
  const say = (b: RawBar[], i: number, done = [one]) => readPart(JSON.stringify({ bars: b, second_ending: [] }), { ...long, level: 4 }, p, i, done).problems.join(); assert.match(say(theme, 1), /melody of part 1/); assert.equal(say(down, 1), ""); assert.match(say(down, 2, [one, { bars: down, second: [] }]), /cannot be recognised/); assert.equal(say(theme, 2, [one, { bars: down, second: [] }]), "");
});
test("the schemas of the plan and the parts are strict", () => { for (const s of [PIECE_SCHEMA, PLAN_SCHEMA, PART_SCHEMA]) (function walk(x: Record<string, unknown>) { if (x.type === "object") { assert.equal(x.additionalProperties, false); assert.deepEqual(x.required, Object.keys(x.properties as object)); for (const v of Object.values(x.properties as object)) walk(v); } if (x.type === "array") walk(x.items as never); })(s.schema as never); });
test("thousands of pieces full of random signs open, play and never lose a beat", () => {
  const dice = random(23), pick = <T,>(a: T[]) => a[Math.floor(dice() * a.length)]; let ok = 0;
  const tok = () => pick(["", "", "", "", "!p ", "!f ", "!cresc ", "!dim ", "!rit ", "!accel ", "!atempo "]) + pick(["C5", "F#5", "Bb4", "r", "C5+E5", "D5"]) + ":1" + pick(["", "", "", "^", "{tr}", "{mordent}", "{turn}", "{B4}", "{B4 A4}", "{zz}", "~", "'", ">^"]);
  for (let i = 0; i < 1500; i++) {
    const count = 3 + Math.floor(dice() * 7); let beats = 4; const bars = Array.from({ length: count }, () => { const s = [pick(["", "", "", "|:", ":|", "1.", "2.", "1. :|"]), pick(["", "", "", "", "key=G", "key=Am", "key=Db"]), pick(["", "", "", "tempo=90", "tempo=900"])]; if (dice() < 0.15) { beats = pick([3, 4, 2]); s.push(`time=${beats}/4`); } const h = () => Array.from({ length: beats }, tok).join(" "); return bar(h(), h(), s.join(" ")); });
    const { piece } = read(bars, { ...ask, level: pick([1, 3, 5, 8]) }); if (!piece) continue; ok++; assert.ok(!/NaN|undefined/.test(piece.xml)); if (i % 5) continue; const m = play(piece.xml);
    assert.equal(m.writtenMeasures, count); assert.ok(m.notes.every((n) => Number.isFinite(n.ms) && Number.isFinite(n.vel) && n.dms >= 0 && n.ms <= m.totalMs + 1), piece.xml); assert.ok(m.notes.every((n, k) => !k || n.ms >= m.notes[k - 1].ms - 0.01)); assert.ok(m.measures.every((x, k) => !k || x.ms > m.measures[k - 1].ms)); near(m.measures.at(-1)!.q + (m.measures.at(-1)!.beats * 4) / m.measures.at(-1)!.unit, m.totalQ, 0.02);
  }
  assert.ok(ok > 1200, String(ok));
});
