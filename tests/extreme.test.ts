import test from "node:test";
import assert from "node:assert/strict";
import { composePrompt, IMPOSSIBLE, NEW_PIECE, partLevel, STYLES, stylesOf, type ComposeRequest } from "../shared/ai/music";
import type { Analysis } from "../src/engine/difficulty";
import { compose, readPiece } from "../src/music/composer";
import { BEYOND, beyond, gesture } from "../src/music/extreme";

const wild: ComposeRequest = { ...NEW_PIECE, level: IMPOSSIBLE, styles: ["circus", "metal"] };
const bar = { signs: "", right: "!ff E5+E6:.5> trem(E5+E6):.5 run(E4+G4+C5-E7+G7+C8):2 cluster(C5-C7):1>", left: "arp(C+E+G,C1-C5-C1):2 trem(C2+C3+G3-C4+E4+G4):2" };
const calm = { signs: "", right: "E4:1 E4:1 E4:1 E4:1", left: "C3:4" };
const raw = { title: "Bestia", description: "x", tonic: "C", mode: "major", beats: 4, unit: 4, bpm: 180, pedal: false, bars: [calm, bar, { ...bar, right: "chrom(C2-C8):4" }, bar] };
test("gestures are written out note by note and last what they say", () => {
  const run = gesture("run(C2-C7-C2):2", 0); assert.equal(run.length, 16); assert.equal(run[0].midi[0], 36); assert.ok(Math.max(...run.map((e) => e.midi[0])) >= 90); assert.ok(run.every((e) => e.beats === 0.125 && [0, 2, 4, 5, 7, 9, 11].includes(e.midi[0] % 12)));
  assert.ok(gesture("run(D4-D6):1", 2).every((e) => [2, 4, 6, 7, 9, 11, 1].includes(e.midi[0] % 12)), "in the key"); assert.deepEqual(gesture("trem(C3+G3-C4):.5>", 0).map((e) => e.midi), [[48, 55], [60], [48, 55], [60]]); assert.ok(gesture("trem(C3):.5>", 0)[0].accent);
  const c = gesture("cluster(C3-C6):1", 0); assert.equal(c.length, 1); assert.equal(c[0].midi.length, 12); assert.ok(gesture("arp(C+Eb+G,C2-C7):1", -3).every((e) => [0, 3, 7].includes(e.midi[0] % 12)));
  for (const w of ["run(C2):1", "run(C2-H9):1", "run(C2-C7):.3", "trem():1", "run(C2+E2-C7):1", "arp(C2-C7):1", "run(C2-C7):400"]) assert.throws(() => gesture(w, 0), w);
});
test("an impossible bar is accepted whole; the same bar at level 10 is not", () => {
  const { piece, problems } = readPiece(JSON.stringify(raw), wild); assert.deepEqual(problems, []); assert.ok(piece!.xml.split("<note>").length > 250); assert.match(piece!.xml, /<type>32nd<\/type>/);
  assert.ok(readPiece(JSON.stringify(raw), { ...wild, level: 10 }).problems.length > 0);
});
test("it is only impossible when nobody could play it, and the model is told", async () => {
  const a = (peak: number) => ({ level: 10, seconds: 60, notes: 900, peak }) as Analysis; assert.equal(beyond(a(BEYOND), IMPOSSIBLE), IMPOSSIBLE); assert.equal(beyond(a(BEYOND - 1), IMPOSSIBLE), 10); assert.equal(beyond(a(500), 10), 10);
  const told: string[] = []; let n = 0; const c = await compose(wild, async (retry) => { told.push(...(retry?.problems ?? [])); return JSON.stringify(raw); }, async () => a(n++ ? 200 : 30)); assert.equal(c.analysis.level, IMPOSSIBLE); assert.match(told.join(), /30 keys/);
});
test("the prompt explains the gestures only then, and names every style", () => {
  const p = composePrompt(wild); assert.match(p.system, /trem\(/); assert.match(p.prompt, /circus, metal/); assert.match(p.prompt, /crash/); assert.doesNotMatch(composePrompt({ ...wild, level: 10 }).system, /trem\(|IMPOSSIBLE/); assert.equal(partLevel({ level: IMPOSSIBLE, seconds: 300 }), IMPOSSIBLE);
  assert.match(composePrompt({ ...NEW_PIECE, styles: ["jazz"] }).prompt, /Style: jazz\./); assert.doesNotMatch(composePrompt(NEW_PIECE).prompt, /Style/); assert.match(composePrompt({ ...NEW_PIECE, styles: ["jazz", "tango"] }).prompt, /Blend/);
  assert.deepEqual(stylesOf({ style: "jazz" }), ["jazz"]); assert.deepEqual(stylesOf({ style: "free" }), []); assert.equal(new Set(STYLES).size, STYLES.length);
});
