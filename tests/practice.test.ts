import { playedRange } from "../src/engine/sheet";
import test from "node:test";
import assert from "node:assert/strict";
import { letGo, perform, random, rig, score, START, midiOf } from "./helpers";
import { recommend, type PracticeResult } from "../src/engine/practice";

const TUNE = "C4 D4 E4 F4 | G4 F4 E4 D4 | E4 G4 C5 G4 | E4 D4 C4:2";
const BASS = "C3:2 G3:2 | C3:2 G3:2 | C3:2 E3:2 | G2:2 C3:2";

test("a perfect performance at tempo gets full marks and five stars", () => {
  const m = score({ R: TUNE, L: BASS }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(9, perform(m, ["R", "L"], 1));
  assert.equal(r.passes.length, 1);
  const p = r.passes[0];
  assert.equal(p.accuracy, 100); assert.equal(p.rhythm, 100); assert.equal(p.stars, 5); assert.equal(p.wrong, 0); assert.equal(p.missed, 0); assert.equal(p.total, m.notes.length);
  assert.ok(r.events.every((e) => e.state === "good"));
});
for (const speed of [0.4, 0.6, 0.8, 1, 1.05]) test(`timing is judged in real milliseconds at speed ${speed}`, () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo", speed });
  r.session.start(); r.run(9 / speed + 1, perform(m, ["R"], speed, (_, i) => ({ off: [0, 100, -100, 60][i % 4] })));
  assert.deepEqual(r.events.slice(0, 4).map((e) => e.state), ["good", "late", "early", "good"]);
  assert.ok(Math.abs(r.events[1].deltaMs! - 100) < 3, String(r.events[1].deltaMs));
  assert.equal(r.passes[0].accuracy, 100); assert.ok(r.passes[0].rhythm! < 95);
});
test("the margin follows the tempo: what is in time in a slow page is not in a fast one", () => {
  const at = (bpm: number, off: number) => { const m = score({ R: TUNE }, bpm), r = rig(m, { mode: "tempo" }); r.session.start(); r.run(16 * 60 / bpm + 2, perform(m, ["R"], 1, () => ({ off }))); return r.passes[0]; };
  assert.equal(at(60, 80).bars[0].off, 0); assert.equal(at(160, 80).bars[0].off, 4); assert.ok(at(60, 80).goodMs! > at(160, 80).goodMs!);
  assert.equal(at(60, 200).hit, 15); assert.equal(at(200, 200).hit, 0, "in a fast page that is another beat");
});
test("all the notes but off the beat do not reach the best marks, nor a faster tempo", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo", speed: 0.8 }); r.session.start(); r.run(12, perform(m, ["R"], 0.8, (_, i) => ({ off: i % 2 ? 150 : -150 }))); const p = r.passes[0];
  assert.equal(p.accuracy, 100); assert.ok(p.rhythm! < 50, String(p.rhythm)); assert.ok(p.stars <= 3, String(p.stars)); assert.deepEqual(recommend([{ ...p, bars: [] }], 4, ["R"]).map((x) => x.kind), ["beat"]);
});
test("a pedal that was not pressed is not the same as one that cannot be heard", () => {
  const m = score({ R: TUNE }); m.pedal = [0, 4, 8, 12].flatMap((q) => [{ q, down: true }, { q: q + 3.5, down: false }]);
  const go = (o: object, press = false) => { const r = rig(m, { mode: "tempo", ...o }); r.session.start(); if (press) r.session.pedal(true); r.run(9, perform(m, ["R"], 1)); const p = r.passes[0]; return [p.pedalState, p.pedal === null ? null : p.pedal > 0]; };
  assert.deepEqual(go({ hasPedal: true }), ["unused", false]); assert.deepEqual(go({}), ["silent", null]); assert.deepEqual(go({}, true), ["judged", true]);
  m.pedal = m.pedal.slice(0, 2); assert.deepEqual(go({ hasPedal: true }), ["few", null]); m.pedal = []; assert.deepEqual(go({ hasPedal: true }), ["none", null]);
});
test("a note outside the window is missed, and its key is not a second mistake", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(9, perform(m, ["R"], 1, (_, i) => (i === 5 ? { off: 230 } : {})));
  const p = r.passes[0];
  assert.equal(p.missed, 1); assert.equal(p.wrong, 0); assert.equal(p.loose, 1); assert.deepEqual(r.missed.map((n) => n.midi), [midiOf("F4")]);
});
test("skipped notes are missed in their own bar", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(9, perform(m, ["R"], 1, (n) => ({ skip: n.m === 2 })));
  assert.deepEqual(r.passes[0].bars.map((b) => [b.hit, b.total]), [[4, 4], [4, 4], [0, 4], [3, 3]]);
  assert.equal(r.passes[0].missed, 4);
});
test("wrong keys are charged to the bar they were played in", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" }), extra = [1.2, 5.1].map((at) => ({ at: at + START, midi: 90 }));
  r.session.start(); r.run(9, [...perform(m, ["R"], 1), ...extra]);
  assert.deepEqual(r.passes[0].bars.map((b) => b.wrong), [1, 0, 1, 0]);
});
test("chords count note by note and accept a rolled attack", () => {
  const m = score({ R: "C4+E4+G4:2 F4+A4+C5:2 | G4+B4+D5:4" }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(5, perform(m, ["R"], 1, (_, i) => ({ off: (i % 3) * 22 })));
  assert.equal(r.passes[0].hit, 9); assert.equal(r.passes[0].stars, 5);
});
test("repeated notes each need their own press", () => {
  const m = score({ R: "C4 C4 C4 C4 | C4:.5 C4:.5 C4:.5 C4:.5 C4:2" }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(5, perform(m, ["R"], 1, (_, i) => ({ skip: i === 5 })));
  assert.equal(r.passes[0].hit, 8); assert.equal(r.passes[0].missed, 1);
});
test("latency of the sound is discounted", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo", latencyMs: 90, speed: 0.7 });
  r.session.start(); r.run(13, perform(m, ["R"], 0.7, () => ({ off: 90 })));
  assert.ok(Math.abs(r.passes[0].biasMs) < 4, String(r.passes[0].biasMs)); assert.equal(r.passes[0].rhythm, 100);
});
test("the age of the event is discounted: a busy window does not make the player late", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(9, perform(m, ["R"], 1, () => ({ off: 120 })).map((k) => ({ ...k, age: 120 })));
  assert.ok(Math.abs(r.passes[0].biasMs) < 4);
});
test("one hand is judged while the other is played by the app, never the other way round", () => {
  const m = score({ R: TUNE, L: BASS }), r = rig(m, { mode: "tempo", hands: ["R"] });
  r.session.start(); r.run(9, perform(m, ["R"], 1));
  assert.equal(r.passes[0].total, 15);
  assert.deepEqual(r.bench.sounds.map((s) => s.midi), m.notes.filter((n) => n.hand === "L").map((n) => n.midi));
  for (const [i, n] of m.notes.filter((x) => x.hand === "L").entries()) assert.ok(Math.abs(r.bench.sounds[i].at - 10 - START - n.ms / 1000) < 1e-6);
});
test("without accompaniment the app stays silent", () => {
  const m = score({ R: TUNE, L: BASS }), r = rig(m, { mode: "tempo", hands: ["R"], accompany: false });
  r.session.start(); r.run(9, perform(m, ["R"], 1)); assert.equal(r.bench.sounds.length, 0);
});

test("guided practice waits as long as it takes and only moves on with the right key", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "wait" });
  r.session.start(); r.run(30);
  assert.equal(r.session.judge!.stepIndex, 0); assert.deepEqual(r.session.next.map((n) => n.midi), [60]);
  r.run(1, [{ at: 0.1, midi: 61 }, { at: 0.5, midi: 62 }]);
  assert.equal(r.session.judge!.stepIndex, 0); assert.deepEqual(r.events.map((e) => e.state), ["wrong", "wrong"]);
  r.run(1, [{ at: 0.1, midi: 60 }]);
  assert.equal(r.session.judge!.stepIndex, 1); assert.deepEqual(r.session.next.map((n) => n.midi), [62]);
});
test("guided practice: chords in any order, one by one", () => {
  const m = score({ R: "C4+E4+G4:2 F4+A4:2" }), r = rig(m, { mode: "wait" });
  r.session.start();
  r.run(3, [{ at: 0.1, midi: 67 }, { at: 1, midi: 60 }]);
  assert.deepEqual(r.session.next.map((n) => n.midi), [64]);
  r.run(1, [{ at: 0.1, midi: 67 }, { at: 0.3, midi: 64 }]); // a finger repeated inside the chord is not a mistake
  assert.equal(r.session.judge!.stepIndex, 1); assert.ok(r.events.every((e) => e.state === "good"));
  r.run(1, [{ at: 0.1, midi: 69 }, { at: 0.12, midi: 65 }]);
  assert.equal(r.passes[0].accuracy, 100); assert.equal(r.passes[0].stars, 5); assert.equal(r.session.active, false);
});
test("guided practice: overlapping fast hands and key bounce are forgiven", () => {
  const m = score({ R: "C4 E4 | G4 C5", L: "C3 G3 | E3 C3" }), r = rig(m, { mode: "wait" });
  r.session.start();
  // Right hand is already on the second beat when the left one completes the first.
  r.run(2, [{ at: 0.1, midi: 60 }, { at: 0.2, midi: 64 }, { at: 0.24, midi: 48 }, { at: 0.3, midi: 55 }, { at: 0.36, midi: 55 }]);
  assert.equal(r.session.judge!.stepIndex, 2); assert.ok(r.events.every((e) => e.state === "good"), JSON.stringify(r.events.map((e) => [e.midi, e.state])));
});
test("guided practice: the other hand sounds with the player, at the player's pace", () => {
  const m = score({ R: "C4:2 E4:2 | G4:2 C5:2", L: "C3 G3 E3 G3 | C3 G3 E3 G3" }), r = rig(m, { mode: "wait", hands: ["R"] });
  r.session.start();
  assert.equal(r.bench.sounds.length, 0);
  r.run(8, [0, 2, 4, 6].map((at, i) => ({ at: at + 0.1, midi: [60, 64, 67, 72][i] })));
  assert.deepEqual(r.bench.sounds.map((s) => s.midi), [48, 55, 52, 55, 48, 55, 52, 55]);
  assert.ok(Math.abs(r.bench.sounds[0].at - 10.1) < 0.01, "with the key"); // the bass of the beat sounds with it
  assert.ok(r.bench.sounds[7].at - r.bench.sounds[6].at > 0.8, "slows down with the player: written 0.5 s, played 1 s");
});
test("guided practice: notes of the other hand before the first one are played first", () => {
  const m = score({ R: "-:2 E4:2", L: "C3 G3 C3 G3" }), r = rig(m, { mode: "wait", hands: ["R"] });
  r.session.start(); assert.deepEqual(r.bench.sounds.map((s) => s.midi), [48, 55]);
});
test("a step can be skipped and counts as missed", () => {
  const m = score({ R: "C4 D4 E4 F4" }), r = rig(m, { mode: "wait" });
  r.session.start(); r.run(1, [{ at: 0.1, midi: 60 }]); r.session.skip(); r.run(1, [{ at: 0.1, midi: 64 }, { at: 0.5, midi: 65 }]);
  assert.equal(r.passes[0].missed, 1); assert.equal(r.passes[0].hit, 3);
});

test("a range is practised alone, and in a loop each turn is judged by itself", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo", range: { from: 1, to: 2 }, loop: true });
  r.session.start();
  const bars = m.notes.filter((n) => n.m === 1 || n.m === 2), turn = (k: number, f = (_: number) => 0) => bars.map((n, i) => ({ at: START + (n.ms - 2000) / 1000 + 4 * k + f(i) / 1000, midi: n.midi }));
  r.run(12.5, [...turn(0), ...turn(1, (i) => (i === 0 ? -80 : 0)), ...turn(2).slice(0, 4)]);
  assert.equal(r.passes.length, 3);
  assert.deepEqual(r.passes.map((p) => [p.hit, p.wrong]), [[8, 0], [8, 0], [4, 0]]);
  assert.equal(r.passes[0].from, 1); assert.equal(r.passes[0].to, 2);
});
test("a loop accepts the last note a hair late, after the turn", () => {
  const m = score({ R: "C4 D4 E4 F4:.5 G4:.5" }), r = rig(m, { mode: "tempo", loop: true }), at = (k: number, late: number) => m.notes.map((n, i) => ({ at: START + n.ms / 1000 + 2 * k + (i === 4 ? late : 0), midi: n.midi }));
  // G4 is due 250 ms before the end; a finger 180 ms late still belongs to it.
  r.session.start(); r.run(6.5, [...at(0, 0.18), ...at(1, 0), ...at(2, 0)]);
  assert.deepEqual(r.passes.slice(0, 2).map((p) => p.hit), [5, 5]);
});
test("ten loops do not drift", () => {
  const m = score({ R: "C4 D4 E4 F4" }, 137), r = rig(m, { mode: "listen", loop: true, speed: 0.73 });
  r.session.start(); r.run(26);
  const turn = m.totalMs / 1000 / 0.73, first = r.bench.sounds.filter((s) => s.midi === 60);
  assert.ok(first.length >= 10);
  first.forEach((s, i) => assert.ok(Math.abs(s.at - (10 + START + i * turn)) < 1e-6, `${i}`));
});
test("count-in: one bar of clicks and then the music, on the beat", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo", countIn: true, metronome: true });
  r.session.start(); r.run(0.1); assert.equal(r.session.player.countdown, 4);
  r.run(11.5, perform(m, ["R"], 1).map((k) => ({ ...k, at: k.at + 2 - 0.1 })));
  assert.deepEqual(r.bench.clicks.slice(0, 8).map((c) => c.strong), [true, false, false, false, true, false, false, false]);
  r.bench.clicks.forEach((c, i) => assert.ok(Math.abs(c.at - (10 + START + i * 0.5)) < 1e-6));
  assert.equal(r.passes[0].accuracy, 100);
});
test("pausing keeps the place; the pass goes on where it was", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" }), keys = perform(m, ["R"], 1);
  r.session.start(); r.run(2.3, keys.filter((k) => k.at < 2.3)); r.session.pause();
  const at = r.session.position; r.run(5); assert.equal(r.session.position, at);
  r.session.start(); r.run(8, keys.filter((k) => k.at >= 2.3).map((k) => ({ ...k, at: k.at - 2.3 + START })));
  assert.equal(r.passes[0].accuracy, 100);
});
test("ending early gives a result without stars", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" });
  r.session.start(); r.run(3, perform(m, ["R"], 1)); const p = r.session.finish()!;
  assert.equal(p.stars, 0); assert.equal(p.accuracy, 100); assert.ok(p.total >= 5 && p.total <= 7);
});
test("loud and soft are judged only when the page asks for them", () => {
  const m = score({ R: "C4 D4 E4 F4 | G4 F4 E4 D4 | E4 G4 C5 G4 | E4 D4 C4 C4" });
  m.notes.forEach((n) => { n.vel = n.m < 2 ? 40 : 100; });
  const go = (vel: (m: number) => number) => { const r = rig(m, { mode: "tempo" }); r.session.start(); r.run(9, perform(m, ["R"], 1, (n, i) => ({ vel: vel(n.m) + (i % 3) }))); return r.passes[0].dynamics!; };
  assert.ok(go((b) => (b < 2 ? 40 : 100)) > 95); assert.ok(go((b) => (b < 2 ? 100 : 40)) < 5);
  const flat = score({ R: TUNE }), r = rig(flat, { mode: "tempo" }); r.session.start(); r.run(9, perform(flat, ["R"], 1)); assert.equal(r.passes[0].dynamics, null);
});
test("the pedal is judged against its marks", () => {
  const m = score({ R: TUNE });
  for (let i = 0; i < 4; i++) m.pedal.push({ q: i * 4, down: true }, { q: i * 4 + 3.8, down: false });
  const go = (off: number, up = true) => { const r = rig(m, { mode: "tempo" }); r.session.start(); let k = 0; for (let i = 0; i < 90; i++) { r.run(0.1); if (k < 4 && r.session.position >= k * 2000 + off) { r.session.pedal(true); k++; } if (up && k && r.session.position >= k * 2000 - 100 + off) r.session.pedal(false); } return r.passes[0].pedal; };
  assert.ok(go(50)! >= 85, String(go(50))); assert.equal(go(900), 0); assert.ok(go(50, false)! <= 50, "never let go");
});

test("adaptive tempo: rises with someone who plays well, never above the target", () => {
  const long = Array.from({ length: 20 }, () => "C4 D4 E4 F4").join(" "), m = score({ R: long }), r = rig(m, { mode: "tempo", speed: 0.7, adaptive: true });
  r.session.start();
  for (let i = 0; i < 14000 && r.session.active; i++) { const pos = r.session.position, n = r.session.next[0]; if (n && Math.abs(n.ms - pos) < 4) r.session.noteOn(n.midi, 80); r.run(0.004); r.bench.tick(); r.session.frame(); }
  assert.ok(r.speeds.length >= 4, `${r.speeds}`); assert.equal(Math.max(...r.speeds), 1); assert.equal(r.passes[0].accuracy, 100);
  for (let i = 1; i < r.speeds.length; i++) assert.ok(r.speeds[i] - r.speeds[i - 1] <= 0.0501);
  assert.ok(r.passes[0].speed > 0.7 && r.passes[0].speed <= 1);
});
test("adaptive tempo: slows down for someone who is lost, with a floor", () => {
  const m = score({ R: Array.from({ length: 16 }, () => "C4 D4 E4 F4").join(" ") }), r = rig(m, { mode: "tempo", speed: 1, adaptive: true });
  r.session.start(); r.run(90);
  assert.ok(r.speeds[0] < 1); assert.equal(Math.min(...r.speeds), 0.4);
});

test("a hundred random performances: hits, misses and mistakes always add up", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const rnd = random(seed), names = ["C4", "D4", "E4", "F4", "G4", "A4", "C5"];
    const part = () => Array.from({ length: 24 }, () => { const k = 1 + Math.floor(rnd() * 3), s = new Set<string>(); while (s.size < k) s.add(names[Math.floor(rnd() * 7)]); return `${[...s].join("+")}:${[0.5, 1, 1, 2][Math.floor(rnd() * 4)]}`; }).join(" ");
    const m = score({ R: part() }, 60 + Math.floor(rnd() * 90)), speed = 0.5 + Math.round(rnd() * 10) / 20, r = rig(m, { mode: "tempo", speed });
    let skipped = 0, extra = 0;
    const keys = perform(m, ["R"], speed, () => { const x = rnd(); if (x < 0.1) { skipped++; return { skip: true }; } return { off: (rnd() - 0.5) * 60 }; });
    for (let i = 0; i < 3; i++) { extra++; keys.push({ at: START + rnd() * (m.totalMs / 1000 / speed - 0.3), midi: 100 + i, vel: 80 }); }
    r.session.start(); r.run(m.totalMs / 1000 / speed + 1, keys);
    const p = r.passes[0];
    assert.equal(p.total, m.notes.length); assert.equal(p.hit, m.notes.length - skipped, `seed ${seed}`); assert.equal(p.missed, skipped); assert.equal(p.wrong, extra);
    assert.equal(p.bars.reduce((s, b) => s + b.hit, 0), p.hit); assert.equal(p.bars.reduce((s, b) => s + b.wrong, 0), extra);
  }
});

const res = (o: Partial<PracticeResult>): PracticeResult => ({ mode: "tempo", hands: ["R", "L"], speed: 0.8, from: 0, to: 7, total: 40, hit: 40, missed: 0, wrong: 0, accuracy: 100, rhythm: 95, dynamics: null, pedal: null, score: 98, stars: 5, biasMs: 0, bars: Array.from({ length: 8 }, (_, i) => ({ written: i, hit: 5, total: 5, wrong: 0, offMs: 0 })), seconds: 30, ...o });
test("recommendations point at the weak bars, then tempo, then the whole piece", () => {
  const bad = res({ accuracy: 82, hit: 33, bars: res({}).bars.map((b, i) => (i === 4 || i === 5 ? { ...b, hit: 2, wrong: 1 } : b)) }), s = recommend([bad], 8, ["R", "L"]);
  assert.equal(s[0].kind, "passage"); assert.deepEqual([s[0].from, s[0].to], [4, 5]); assert.equal(s[0].errorRate, 80);
  assert.deepEqual(recommend([res({})], 8, ["R", "L"]).map((x) => [x.kind, x.speed]), [["faster", 0.95]]);
  assert.deepEqual(recommend([res({ hands: ["R"] })], 8, ["R", "L"]).map((x) => x.kind), ["faster", "full"]);
  assert.equal(recommend([res({ speed: 1 })], 8, ["R", "L"])[0].kind, "next");
  assert.deepEqual(recommend([res({ accuracy: 55, hit: 22 })], 8, ["R", "L"]).map((x) => x.kind), ["hand", "hand", "slower"]);
  assert.equal(recommend([], 8, ["R", "L"])[0].kind, "hand");
});

test("a passage that begins in a first ending goes on to its last bar", () => {
  const model = (w: number[]) => ({ measures: w.map((written) => ({ written })) }) as unknown as Parameters<typeof playedRange>[0], m = model([0, 1, 2, 3, 0, 1, 2, 4, 5, 6]);
  assert.deepEqual(playedRange(m, 2, 5), { from: 6, to: 8 }); assert.deepEqual(playedRange(m, 0, 3), { from: 0, to: 3 }); assert.deepEqual(playedRange(m, 4, 6), { from: 7, to: 9 }); assert.deepEqual(playedRange(m, 3, 5), { from: 7, to: 8 }); assert.deepEqual(playedRange(model([0, 1, 2]), 1, 1), { from: 1, to: 1 });
});

test("how long each note is held is heard, and only pulls the mark a little", () => {
  const m = score({ R: TUNE }), go = (part: (n: (typeof m.notes)[number]) => number, o = {}) => { const r = rig(m, { mode: "tempo", ...o }); r.session.start(); r.run(9, letGo(m, ["R"], 1, part)); return r.passes[0]; };
  const well = go(() => 0.9), short = go(() => 0.15), late = go(() => 2.9); assert.equal(well.length, 100); assert.equal(well.score, 100); assert.equal(well.stars, 5); assert.equal(well.joined, null);
  assert.ok(short.length! < 10, String(short.length)); assert.equal(short.accuracy, 100); assert.ok(short.score >= 88 && short.score < 95, String(short.score)); assert.ok(late.length! < 60, String(late.length));
  assert.equal(go(() => 0.15, { graceMs: 200 }).length, null, "a microphone cannot tell");
});
test("a slur asks to join and a dot to let go", () => {
  const m = score({ R: "C4 D4 E4 F4 | G4 F4 E4 D4 | E4 G4 C5 G4 | E4 D4 C4 C4" }); m.notes.forEach((n) => { n.art = n.m < 2 ? "joined" : "short"; });
  const go = (part: (n: (typeof m.notes)[number]) => number) => { const r = rig(m, { mode: "tempo" }); r.session.start(); r.run(9, letGo(m, ["R"], 1, part)); return r.passes[0]; };
  const well = go((n) => (n.m < 2 ? 1 : 0.4)), back = go((n) => (n.m < 2 ? 0.4 : 0.99)); assert.deepEqual([well.joined, well.short], [100, 100]); assert.equal(back.joined, 0); assert.ok(back.short! < 5);
});
test("with the pedal down the key may be let go", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" }); r.session.start(); r.session.pedal(true); r.run(9, letGo(m, ["R"], 1, () => 0.1)); assert.equal(r.passes[0].length, null);
});
test("each bar tells how much of it came off the beat", () => {
  const m = score({ R: TUNE }), r = rig(m, { mode: "tempo" }); r.session.start(); r.run(9, perform(m, ["R"], 1, (n) => ({ off: n.m === 1 ? 130 : 0 }))); const b = r.passes[0].bars; assert.deepEqual(b.map((x) => x.off), [0, 4, 0, 0]); assert.ok(b[1].offMs > 110); assert.ok(recommend(r.passes, 4, ["R"]).some((x) => x.kind === "passage"));
});
test("the right notes off the beat are not mistakes, but they are not in time either", () => {
  const m = score({ R: TUNE }), go = (off: number) => { const r = rig(m, { mode: "tempo" }); r.session.start(); r.run(12, perform(m, ["R"], 1, () => ({ off }))); return r; };
  const late = go(300), p = late.passes[0]; assert.equal(p.wrong, 0); assert.ok(p.loose! >= p.total * 0.6, JSON.stringify(p)); assert.ok(p.accuracy < 50); assert.ok(late.events.every((e) => e.state !== "wrong"));
  assert.equal(go(0).passes[0].loose, 0);
  const r = rig(m, { mode: "tempo" }); r.session.start(); r.run(9, [...perform(m, ["R"], 1), { at: START + 1.2, midi: 90 }]); assert.equal(r.passes[0].wrong, 1, "another key is still a mistake");
});
