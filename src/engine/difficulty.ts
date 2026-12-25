import { stepsOf, type Hand, type ScoreModel, type ScoreNote } from "./model.ts";

export type Technique = "scales" | "chords" | "octaves" | "arpeggios" | "leaps" | "fast" | "independence" | "pedal" | "stepwise";

export interface Analysis {
  notes: number; bars: number; seconds: number; hands: number; key: number; bpm: number; beats: number; unit: number;
  level: number; levelR: number; levelL: number; techniques: Technique[];
  low: number; high: number;
  /** Interval and rhythm of the melody, to compare versions whatever their key. */
  tune: string;
  /** Hash of every onset and pitch: equal means the same music. */
  print: string;
  /** Opening notes: [quarter, length, midi, hand], for covers. */
  incipit: [number, number, number, 0 | 1][];
  /** Keys pressed in its busiest second. The library was measured before this existed. */
  peak?: number;
  /** What the level is computed from. */
  f: number[];
}

const pct = (a: number[], p: number) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const mean = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** 0 (nothing to do) to about 10 (concert repertoire) for one hand. */
function handLoad(notes: ScoreNote[]) {
  const steps = stepsOf(notes.filter((n) => !n.grace));
  if (!steps.length) return { load: 0, speed: 0, top: 0, span: 0, chord: 0, leap: 0, range: 0, black: 0, runs: 0, octaves: 0, arps: 0 };
  // Key presses per second in windows of three seconds.
  const rate: number[] = [];
  let j = 0;
  for (let i = 0; i < steps.length; i++) {
    while (steps[i].ms - steps[j].ms > 3000) j++;
    if (steps[i].ms > 2500 || i === steps.length - 1) rate.push((i - j + 1) / Math.max(1.2, (steps[i].ms - steps[j].ms) / 1000 + 0.25));
  }
  const speed = pct(rate, 0.85);
  const sizes = steps.map((s) => s.notes.length), spans = steps.map((s) => s.notes[s.notes.length - 1].midi - s.notes[0].midi);
  const chord = mean(sizes), span = pct(spans, 0.9);
  const jumps: number[] = [];
  let runs = 0, arps = 0;
  for (let i = 1; i < steps.length; i++) {
    const a = mean(steps[i - 1].notes.map((n) => n.midi)), b = mean(steps[i].notes.map((n) => n.midi)), dt = Math.max(60, steps[i].ms - steps[i - 1].ms);
    const d = Math.abs(b - a);
    if (d > 7) jumps.push((d - 7) * Math.min(1.5, 400 / dt)); else jumps.push(0);
    if (sizes[i] === 1 && sizes[i - 1] === 1) { if (d > 0 && d <= 2) runs++; else if (d >= 3 && d <= 9) arps++; }
  }
  const leap = mean(jumps), range = pct(notes.map((n) => n.midi), 0.97) - pct(notes.map((n) => n.midi), 0.03);
  const black = notes.filter((n) => [1, 3, 6, 8, 10].includes(n.midi % 12)).length / notes.length;
  const load = 1;
  return { load, speed, top: pct(rate, 0.97), range, black, span, chord, leap, runs: runs / steps.length, octaves: spans.filter((s) => s === 12 || (s > 12 && s < 17)).length / steps.length, arps: arps / steps.length };
}

type Load = ReturnType<typeof handLoad>;
/**
 * Level 1–10. The weights were fitted to 55 pieces whose place in the piano
 * repertoire is well known (scripts/library/fit_levels.py), leaving one out
 * each time: the typical error is just under one level.
 */
export function levelOf(R: Load, L: Load, long: number, key: number) {
  const hi = Math.max(R.speed, L.speed), lo = Math.min(R.speed, L.speed);
  const x = 0.335 + 0.326 * hi ** 0.8 + 0.404 * lo ** 0.8 + 0.017 * Math.max(R.top, L.top) ** 0.7
    + 0.091 * (Math.max(R.chord, L.chord) - 1) + 0.066 * (Math.min(R.chord, L.chord) - 1)
    + 0.058 * (Math.max(R.span, L.span) / 12) + 0.068 * Math.min(R.leap + L.leap, 6)
    + 0.41 * (Math.max(R.range, L.range) / 12) + 0.294 * (Math.min(R.range, L.range) / 12)
    + 1.714 * long + 1.111 * (Math.min(6, Math.abs(key)) / 6) + 1.456 * Math.max(R.octaves, L.octaves);
  return Math.max(1, Math.min(10, Math.round(x)));
}
const REST = handLoad([]);

export function analyse(model: ScoreModel): Analysis {
  const { notes } = model;
  if (notes.length < 8) throw new Error("too short");
  const of = (h: Hand) => notes.filter((n) => n.hand === h);
  const R = handLoad(of("R")), L = handLoad(of("L"));
  const both = R.load > 0 && L.load > 0;
  // How often the hands do different things at different moments.
  const onR = new Set(of("R").map((n) => n.q.toFixed(3))), onL = new Set(of("L").map((n) => n.q.toFixed(3)));
  let apart = 0;
  for (const q of onL) if (!onR.has(q)) apart++;
  const indep = both ? apart / onL.size : 0;
  const long = clamp(Math.log2(model.totalMs / 45000), 0, 3) * 0.28;
  const tech: Technique[] = [];
  if (Math.max(R.speed, L.speed) > 7.5) tech.push("fast");
  if (Math.max(R.octaves, L.octaves) > 0.14) tech.push("octaves");
  if (Math.max(R.chord, L.chord) > 1.8) tech.push("chords");
  if (Math.max(R.leap, L.leap) > 1.1) tech.push("leaps");
  if (Math.max(R.runs, L.runs) > 0.55 && Math.max(R.speed, L.speed) > 3.5) tech.push("scales");
  if (Math.max(R.arps, L.arps) > 0.5) tech.push("arpeggios");
  if (indep > 0.45) tech.push("independence");
  if (model.pedal.length > 4) tech.push("pedal");
  if (!tech.length) tech.push("stepwise");
  const top = stepsOf(of("R").length > 12 ? of("R").filter((n) => !n.grace) : notes).map((s) => ({ q: s.q, p: s.notes[s.notes.length - 1].midi }));
  const tune: string[] = [];
  for (let i = 1; i < top.length && tune.length < 400; i++) if (top[i].p !== top[i - 1].p) tune.push(String.fromCharCode(clamp(top[i].p - top[i - 1].p, -24, 24) + 77));
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  const lowest = Math.min(...notes.map((n) => n.midi));
  for (const n of notes) for (const x of [Math.round((n.q - notes[0].q) * 12), n.midi - lowest]) { h1 = Math.imul(h1 ^ x, 16777619) >>> 0; h2 = (Math.imul(h2, 31) + x) >>> 0; }
  const times = notes.map((n) => n.ms).sort((a, b) => a - b); let peak = 0; for (let i = 0, j = 0; i < times.length; i++) { while (times[i] - times[j] >= 1000) j++; peak = Math.max(peak, i - j + 1); }
  const q0 = notes[0].q, r3 = (x: number) => Math.round(x * 1000) / 1000;
  return {
    notes: notes.length, bars: model.writtenMeasures, seconds: Math.round(model.totalMs / 1000), hands: model.hands.length, key: model.key,
    bpm: Math.round(model.tempo[0].bpm), beats: model.measures[0]?.beats ?? 4, unit: model.measures[0]?.unit ?? 4,
    level: levelOf(R, L, long, model.key), levelR: R.load ? levelOf(R, REST, long, model.key) : 0, levelL: L.load ? levelOf(REST, L, long, model.key) : 0, techniques: tech.slice(0, 4),
    low: Math.min(...notes.map((n) => n.midi)), high: Math.max(...notes.map((n) => n.midi)),
    peak, f: [R.speed, L.speed, R.top, L.top, R.chord, L.chord, R.span, L.span, R.leap, L.leap, R.range, L.range, Math.max(R.black, L.black), indep, long, Math.abs(model.key), R.octaves, L.octaves].map((x) => Math.round(x * 100) / 100),
    tune: tune.join(""), print: h1.toString(36) + h2.toString(36),
    incipit: notes.filter((n) => n.q - q0 < 16).slice(0, 48).map((n) => [r3(n.q - q0), r3(n.dq), n.midi, n.hand === "R" ? 0 : 1]),
  };
}
