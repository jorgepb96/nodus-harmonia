/**
 * Judges what is played against the score. No clock, sound or screen in here:
 * the caller passes the time, so a simulated performance and a real one take
 * exactly the same path.
 */
import { MAX_STARS, starsOf, withRhythm, type StarCount } from "../../shared/stars.ts";
import { beatsOf, inTime, marginOf, RHYTHM_TO_PASS, WIDEST, type Margin } from "./tolerance.ts";
import { stepsOf, type Hand, type ScoreModel, type ScoreNote, type Step } from "./model.ts";

export type PracticeMode = "wait" | "tempo";
export type NoteState = "pending" | "good" | "early" | "late" | "missed" | "wrong";

export interface PracticeRange { from: number; to: number } // played bars, inclusive
export interface PracticeOptions { mode: PracticeMode; hands: Hand[]; range?: PracticeRange; speed: number; latencyMs?: number; /** How much later than played a note may be known: a microphone needs a moment to be sure. */ graceMs?: number; /** A pedal has been heard from this piano before: if it stays silent, it was not pressed. */ hasPedal?: boolean }
/** Why there is a mark for the pedal, or why not. `unused` is a fault of the player; `silent` only says that nothing can be told. */
export type PedalState = "judged" | "unused" | "silent" | "guided" | "few" | "none";

export interface BarScore { written: number; hit: number; total: number; wrong: number; /** Mean signed error, and how many came off the beat. */ offMs: number; off?: number }
export interface PracticeResult {
  mode: PracticeMode; hands: Hand[]; speed: number; from: number; to: number;
  total: number; hit: number; missed: number; wrong: number;
  /** Of the missed ones, those whose key was pressed off the beat. */
  loose?: number;
  /** 0–100. */
  accuracy: number; rhythm: number | null; dynamics: number | null; pedal: number | null; score: number;
  stars: StarCount;
  /** Whether each note was held for as long as written, joined where it says so and short where it says so. 0–100, or null when it cannot be told. */
  length?: number | null; joined?: number | null; short?: number | null;
  pedalState?: PedalState;
  /** How far from the beat was still in time, in milliseconds. */
  goodMs?: number;
  /** With no key lit, no fingers and no names. */
  alone?: boolean;
  /** Read at first sight, in the exam of the week. */
  sight?: { week: string; n: number; level: number };
  /** From the first bar to the last, not a passage. */
  whole?: boolean;
  /** The bars that were gone through, numbered as on the page: `from` and `to` count repeats, these do not. */
  span?: { from: number; to: number };
  /** Mean signed error: negative plays early. */
  biasMs: number;
  bars: BarScore[];
  seconds: number;
}

/** The furthest from the beat that a note may count, in real milliseconds, at any tempo. */
export const WINDOW = WIDEST;

export interface JudgeEvent { note?: ScoreNote; midi: number; state: NoteState; deltaMs?: number; step?: number; /** The right key, too far from its beat to count as played in time. */ loose?: boolean }

export class Judge {
  readonly expected: ScoreNote[];
  readonly steps: Step[];
  readonly states = new Map<ScoreNote, NoteState>();
  stepIndex = 0;
  private offs: number[] = [];
  private margins: Margin[] = [];
  private offBeat = new Map<number, number>();
  private offByBar = new Map<number, number[]>();
  /** The keys that are down, with the note each was taken for. */
  private down = new Map<number, { note: ScoreNote; ms: number }>();
  private touches: { art: ScoreNote["art"]; v: number }[] = [];
  private wrongByBar = new Map<number, number>();
  private played: { note: ScoreNote; vel: number }[] = [];
  private pedalSeen: { ms: number; down: boolean }[] = [];
  private wrong = 0;
  /** Notes whose key was pressed, but nowhere near their beat. */
  private loose = new Set<ScoreNote>();
  private sweep = 0;
  private hitStep = new Set<ScoreNote>();
  /** Notes of the next step pressed while a finger of this one is still missing: fast hands overlap. */
  private ahead = new Map<ScoreNote, { vel: number; ms: number }>();
  private paces: number[] = [];
  private lastStep: { index: number; ms: number } | null = null;
  private stepErrors = new Set<number>();
  private lastMeasure = 0;
  private beats = new Map<ScoreNote, number>();
  constructor(readonly model: ScoreModel, readonly options: PracticeOptions) {
    const { from, to } = options.range ?? { from: 0, to: model.measures.length - 1 };
    this.expected = model.notes.filter((n) => n.m >= from && n.m <= to && options.hands.includes(n.hand) && !n.grace);
    this.steps = stepsOf(this.expected);
    const beat = beatsOf(model); for (const n of this.expected) { this.states.set(n, "pending"); this.beats.set(n, beat(n.ms)); }
    this.lastMeasure = from;
  }
  /** The margin of a note at the speed it is being played. */
  margin(n: ScoreNote): Margin { return marginOf((this.beats.get(n) ?? 500) / this.options.speed, Boolean(this.options.graceMs)); }
  get done() {
    return this.options.mode === "wait" ? this.stepIndex >= this.steps.length : this.sweep >= this.expected.length;
  }
  get current(): Step | undefined { return this.steps[this.stepIndex]; }
  /** Notes of the current step that are still to be pressed. */
  get waiting(): ScoreNote[] { return this.current?.notes.filter((n) => !this.hitStep.has(n)) ?? []; }

  /** A key goes down. `ms` is the position in the score (at the written tempo); when waiting, any real clock in ms. */
  noteOn(midi: number, vel: number, ms: number): JudgeEvent {
    return this.options.mode === "wait" ? this.waitOn(midi, vel, ms) : this.tempoOn(midi, vel, ms);
  }
  private waitOn(midi: number, vel: number, ms: number): JudgeEvent {
    const step = this.current;
    if (!step) return { midi, state: "wrong" };
    this.lastMeasure = step.m;
    const n = step.notes.find((x) => x.midi === midi && !this.hitStep.has(x));
    if (!n) {
      // A finger that comes back to a key already right in this chord is not a mistake.
      if (step.notes.some((x) => x.midi === midi)) return { midi, state: "good", step: this.stepIndex };
      const next = this.steps[this.stepIndex + 1]?.notes.find((x) => x.midi === midi && !this.ahead.has(x));
      if (next && this.hitStep.size > 0) { this.ahead.set(next, { vel, ms }); return { note: next, midi, state: "good", step: this.stepIndex + 1 }; }
      // The other keys of an ornament, before its note or after it. One of them may have been taken as the next notes of the tune.
      if ([0, 1, 2, 3].some((k) => this.steps[this.stepIndex - k]?.notes.some((x) => x.near?.includes(midi)))) return { midi, state: "good", step: this.stepIndex };
      // The key just played bounces, or the finger settles again: not a mistake either.
      if (this.lastStep && ms - this.lastStep.ms < 140 && this.steps[this.lastStep.index]?.notes.some((x) => x.midi === midi)) return { midi, state: "good", step: this.stepIndex };
      this.addWrong(step.m); this.stepErrors.add(this.stepIndex);
      return { midi, state: "wrong", step: this.stepIndex };
    }
    const at = this.stepIndex;
    this.take(n, vel);
    if (this.hitStep.size === step.notes.length) this.nextStep(ms);
    return { note: n, midi, state: "good", step: at };
  }
  private take(n: ScoreNote, vel: number) { this.hitStep.add(n); this.states.set(n, "good"); this.played.push({ note: n, vel }); }
  private nextStep(ms: number) {
    this.hitStep.clear();
    const done = this.steps[this.stepIndex], prev = this.lastStep;
    if (prev && this.stepIndex === prev.index + 1) {
      const real = ms - prev.ms, written = done.ms - this.steps[prev.index].ms;
      if (real > 40 && real < 6000 && written > 20) this.paces.push(written / real);
      if (this.paces.length > 8) this.paces.shift();
    }
    this.lastStep = { index: this.stepIndex, ms };
    this.stepIndex++;
    const cur = this.current;
    if (cur) for (const n of cur.notes) { const a = this.ahead.get(n); if (a && ms - a.ms < 900) this.take(n, a.vel); }
    this.ahead.clear();
    if (cur && this.hitStep.size === cur.notes.length) this.nextStep(ms);
  }
  /** The speed the player is really going at, against the written tempo: the other hand follows it. */
  get pace(): number {
    if (this.paces.length < 2) return this.options.speed;
    const p = [...this.paces].sort((a, b) => a - b);
    return Math.max(0.25, Math.min(1.6, p[p.length >> 1]));
  }
  private tempoOn(midi: number, vel: number, scoreMs: number): JudgeEvent {
    const e = this.tryOn(midi, vel, scoreMs);
    if (e) return e;
    if (this.adorns(midi, scoreMs)) return { midi, state: "good" };
    const ms = scoreMs - (this.options.latencyMs ?? 0) * this.options.speed, stray = this.strayed(midi, ms);
    if (stray) { this.loose.add(stray); return { note: stray, midi, state: ms < stray.ms ? "early" : "late", deltaMs: (ms - stray.ms) / this.options.speed, loose: true }; }
    this.addWrong(this.barAt(ms));
    return { midi, state: "wrong" };
  }
  /** The note a key was meant for, when the tune is right and the beat is not: the nearest one not yet played, up to two beats away. */
  private strayed(midi: number, ms: number): ScoreNote | null {
    let best: ScoreNote | null = null, gap = Infinity;
    for (const n of this.expected) { const d = Math.abs(ms - n.ms); if (n.midi !== midi || d >= gap || d > 2.05 * (this.beats.get(n) ?? 500) || this.loose.has(n) || !["pending", "missed"].includes(this.states.get(n)!)) continue; best = n; gap = d; }
    return best;
  }
  /** Whether a key belongs to an ornament that is being played now. */
  private adorns(midi: number, scoreMs: number) {
    const { speed } = this.options, ms = scoreMs - (this.options.latencyMs ?? 0) * speed;
    for (let i = Math.max(0, this.sweep - 40); i < this.expected.length; i++) { const n = this.expected[i], d = (ms - n.ms) / speed; if (d < -WINDOW) break; const { window } = this.margin(n); if (d >= -window && n.near?.includes(midi) && ms <= n.ms + n.dms + window * speed) return true; }
    return false;
  }
  /** The key press as one of the notes still open, or null: nothing is counted against the player. */
  tryOn(midi: number, vel: number, scoreMs: number): JudgeEvent | null {
    const { speed } = this.options, ms = scoreMs - (this.options.latencyMs ?? 0) * speed;
    let best: ScoreNote | undefined, gap = Infinity;
    for (let i = this.sweep; i < this.expected.length; i++) {
      const n = this.expected[i], d = (ms - n.ms) / speed;
      if (d < -WINDOW) break;
      if (n.midi !== midi || this.states.get(n) !== "pending" || Math.abs(d) >= Math.abs(gap) || Math.abs(d) > this.margin(n).window) continue;
      // A key repeated very fast: while the earlier one is still in time it goes first, or the last would be left over.
      if (best && gap <= this.margin(best).good) break;
      best = n; gap = d;
    }
    if (!best) return null;
    const { good, window } = this.margin(best), state: NoteState = Math.abs(gap) <= good ? "good" : gap < 0 ? "early" : "late";
    this.states.set(best, state); this.offs.push(gap); this.margins.push({ good, window }); if (state !== "good") this.offBeat.set(best.m, (this.offBeat.get(best.m) ?? 0) + 1); { const l = this.offByBar.get(best.m); if (l) l.push(gap); else this.offByBar.set(best.m, [gap]); }
    this.down.set(midi, { note: best, ms: scoreMs }); this.played.push({ note: best, vel }); this.lastMeasure = best.m;
    return { note: best, midi, state, deltaMs: gap };
  }
  /** Marks as missed what can no longer be played in time. Returns the notes that just went by. */
  advance(scoreMs: number): ScoreNote[] {
    if (this.options.mode === "wait") return [];
    const out: ScoreNote[] = [], { speed } = this.options, ms = scoreMs - (this.options.latencyMs ?? 0) * speed;
    while (this.sweep < this.expected.length && (ms - this.expected[this.sweep].ms) / speed > this.margin(this.expected[this.sweep]).window + (this.options.graceMs ?? 0)) {
      const n = this.expected[this.sweep++];
      if (this.states.get(n) === "pending") { this.states.set(n, "missed"); out.push(n); }
    }
    return out;
  }
  pedal(down: boolean, ms: number) { this.pedalSeen.push({ ms, down }); }
  /** A key comes up. A microphone cannot tell when, and with the pedal down the note goes on by itself. */
  noteOff(midi: number, scoreMs: number) {
    const d = this.down.get(midi); if (!d) return; this.down.delete(midi);
    if (this.options.graceMs || this.pedalSeen[this.pedalSeen.length - 1]?.down) return;
    const { note: n } = d, { speed } = this.options, v = held(n.art, scoreMs - d.ms, n.dms, speed); if (v !== null && !n.orn) this.touches.push({ art: n.art, v });
  }
  /** Moves past a step without playing it. */
  skip() {
    const s = this.current;
    if (!s) return;
    for (const n of s.notes) if (!this.hitStep.has(n)) this.states.set(n, "missed");
    this.hitStep.clear(); this.ahead.clear(); this.lastStep = null; this.stepIndex++;
  }
  private addWrong(bar: number) { this.wrong++; this.wrongByBar.set(bar, (this.wrongByBar.get(bar) ?? 0) + 1); }
  private barAt(ms: number) {
    const b = this.model.measures;
    let i = this.lastMeasure;
    while (i > 0 && b[i].ms > ms) i--;
    while (i + 1 < b.length && b[i + 1].ms <= ms) i++;
    return i;
  }
  result(seconds: number, upToMs = Infinity): PracticeResult {
    const { mode, hands, speed } = this.options, range = this.options.range ?? { from: 0, to: this.model.measures.length - 1 };
    const considered = this.expected.filter((n) => this.states.get(n) !== "pending" || (n.ms <= upToMs && upToMs !== Infinity) || (upToMs === Infinity));
    const hit = considered.filter((n) => ["good", "early", "late"].includes(this.states.get(n)!)).length;
    const total = considered.length, missed = total - hit;
    const lastBar = upToMs === Infinity ? range.to : considered.reduce((m, n) => Math.max(m, n.m), range.from), gone = this.model.measures.slice(range.from, lastBar + 1).map((m) => m.written), span = gone.length ? { from: Math.min(...gone), to: Math.max(...gone) } : undefined;
    const bars = new Map<number, BarScore>();
    const bar = (m: number) => {
      const w = this.model.measures[m]?.written ?? 0;
      let b = bars.get(w);
      if (!b) bars.set(w, (b = { written: w, hit: 0, total: 0, wrong: 0, offMs: 0 }));
      return b;
    };
    for (const n of considered) { const b = bar(n.m); b.total++; if (["good", "early", "late"].includes(this.states.get(n)!)) b.hit++; }
    for (const [m, k] of this.wrongByBar) bar(m).wrong += k;
    const gaps = new Map<BarScore, number[]>(); for (const [m, l] of this.offByBar) { const b = bar(m); gaps.set(b, [...(gaps.get(b) ?? []), ...l]); }
    for (const [b, l] of gaps) { b.offMs = Math.round(l.reduce((x, y) => x + y, 0) / l.length); b.off = 0; } for (const [m, k] of this.offBeat) { const b = bar(m); b.off = (b.off ?? 0) + k; }
    const accuracy = total ? Math.max(0, (100 * hit) / (total + this.wrong * 0.75)) : 0;
    const biasMs = this.offs.length ? this.offs.reduce((a, b) => a + b, 0) / this.offs.length : 0;
    // Full marks well inside the margin, counted from the player's own steady offset; none at the edge of the window.
    const steady = Math.max(-60, Math.min(60, biasMs));
    const rhythm = mode === "tempo" && this.offs.length ? (100 * this.offs.reduce((s, d, i) => { const { good, window } = this.margins[i]; return s + Math.max(0, Math.min(1, 1 - (Math.abs(d - steady * 0.5) - good / 2) / (window - good / 2))); }, 0)) / this.offs.length : null;
    const dynamics = this.dynamicsScore(), { pedal, pedalState } = this.pedalScore(range);
    const mean = (l: { v: number }[], least: number) => (l.length < least ? null : round((100 * l.reduce((s, x) => s + x.v, 0)) / l.length));
    const length = mean(this.touches, 8), joined = mean(this.touches.filter((x) => x.art === "joined"), 4), short = mean(this.touches.filter((x) => x.art === "short"), 4);
    // The right notes in time are most of it; letting them go too soon also shows.
    const notes = accuracy * (rhythm === null ? 1 : 0.72) + (rhythm ?? 0) * (rhythm === null ? 0 : 0.28), score = length === null ? notes : notes * 0.9 + Math.min(length, accuracy) * 0.1;
    const whole = total >= this.expected.length * 0.98;
    const stars = !whole || !total ? 0 : withRhythm(starsOf(score), rhythm);
    return {
      mode, hands, speed, from: range.from, to: range.to, total, hit, missed, wrong: this.wrong, ...(mode === "tempo" ? { loose: considered.filter((n) => this.loose.has(n) && this.states.get(n) === "missed").length } : {}),
      accuracy: round(accuracy), rhythm: rhythm === null ? null : round(rhythm), dynamics, pedal, pedalState, ...(this.margins.length ? { goodMs: Math.round(this.margins.reduce((s, x) => s + x.good, 0) / this.margins.length) } : {}), length, joined, short, score: round(score), stars, whole: whole && total > 0 && range.from === 0 && range.to === this.model.measures.length - 1, span,
      biasMs: Math.round(biasMs), bars: [...bars.values()].sort((a, b) => a.written - b.written), seconds: Math.round(seconds),
    };
  }
  /** Whether loud and soft follow the page. Only when the page asks for both and the keyboard has touch. */
  private dynamicsScore(): number | null {
    const p = this.played;
    if (p.length < 12) return null;
    const want = p.map((x) => x.note.vel), got = p.map((x) => x.vel);
    if (Math.max(...want) - Math.min(...want) < 18 || new Set(got).size < 4) return null;
    const c = correlation(want, got);
    return round(Math.max(0, Math.min(100, 50 + 62 * c)));
  }
  private pedalScore(range: PracticeRange): { pedal: number | null; pedalState: PedalState } {
    const m = this.model.measures, a = m[range.from]?.q ?? 0, b = m[range.to + 1]?.q ?? this.model.totalQ;
    const marks = this.model.pedal.filter((p) => p.down && p.q >= a && p.q < b);
    const none = (pedalState: PedalState, pedal: number | null = null) => ({ pedal, pedalState });
    if (!marks.length) return none("none"); if (this.options.mode === "wait") return none("guided"); if (marks.length < 3) return none("few");
    // Not one press: a fault only if this piano is known to have a pedal that is heard. Otherwise it may not be plugged in.
    if (!this.pedalSeen.some((p) => p.down)) return this.options.hasPedal ? none("unused", 0) : none("silent");
    const ms = (q: number) => { const t = this.model.tempo; let i = 0; while (i + 1 < t.length && t[i + 1].q <= q) i++; return t[i].ms + ((q - t[i].q) * 60000) / t[i].bpm; };
    const downs = this.pedalSeen.filter((p) => p.down);
    const beat = beatsOf(this.model), near = (list: { ms: number }[], q: number) => { const at = ms(q), room = Math.max(250, Math.min(450, (beat(at) / this.options.speed) * 0.6)); return list.some((d) => Math.abs(d.ms - at) / this.options.speed < room); };
    // Letting it go matters as much as pressing it: that is what keeps one harmony from running into the next.
    const lifts = this.model.pedal.filter((p) => !p.down && p.q > a && p.q <= b), ups = this.pedalSeen.filter((p) => !p.down);
    const ok = marks.filter((p) => near(downs, p.q)).length + lifts.filter((p) => near(ups, p.q)).length;
    return none("judged", round((100 * ok) / (marks.length + lifts.length)));
  }
}
/** How well a note was held, from 0 to 1, for what the page asks. Null when it is too short to tell. */
export function held(art: ScoreNote["art"], ms: number, written: number, speed: number): number | null {
  const real = written / speed, part = ms / written, ramp = (x: number, none: number, all: number) => Math.max(0, Math.min(1, (x - none) / (all - none)));
  if (art === "short") return real < 220 ? null : ramp(part, 1, 0.65);
  if (real < 180) return null;
  const enough = art === "joined" ? ramp(part, 0.45, 0.85) : art === "held" ? ramp(part, 0.4, 0.8) : ramp(part, 0.2, 0.6);
  // Left down well into what follows, it blurs.
  return part > 1 && (ms - written) / speed > 220 ? Math.min(enough, ramp(part, 2.6, 1.4)) : enough;
}
const round = (x: number) => Math.round(x * 10) / 10;
function correlation(a: number[], b: number[]) {
  const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length;
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return da && db ? n / Math.sqrt(da * db) : 0;
}

export interface Suggestion {
  kind: "passage" | "hand" | "beat" | "slower" | "faster" | "full" | "next";
  from?: number; to?: number; hand?: Hand; speed?: number; errorRate?: number;
}
/**
 * What to practise next, from the last results of the piece (newest first).
 * The weakest group of up to four written bars comes first; then tempo, step by step.
 */
export function recommend(results: PracticeResult[], writtenMeasures: number, hands: Hand[]): Suggestion[] {
  const last = results[0];
  if (!last) return hands.length > 1 ? [{ kind: "hand", hand: "R", speed: 0.7 }] : [{ kind: "slower", speed: 0.7 }];
  const out: Suggestion[] = [], err = new Array<number>(writtenMeasures).fill(0), seen = new Array<number>(writtenMeasures).fill(0);
  results.slice(0, 6).forEach((r, age) => {
    const w = 0.65 ** age;
    for (const b of r.bars) if (b.written < writtenMeasures && b.total + b.wrong > 0) { err[b.written] += w * Math.min(1, (b.total - b.hit + b.wrong + 0.35 * (b.off ?? 0)) / Math.max(1, b.total)); seen[b.written] += w; }
  });
  const rate = err.map((e, i) => (seen[i] ? e / seen[i] : 0));
  let best = { from: 0, to: 0, v: 0 };
  for (let i = 0; i < writtenMeasures; i++) {
    if (rate[i] < 0.12) continue;
    let from = i, to = i;
    while (to - from < 3) {
      const a = from > 0 ? rate[from - 1] : -1, b = to + 1 < writtenMeasures ? rate[to + 1] : -1;
      if (Math.max(a, b) < 0.08) break;
      if (a >= b) from--; else to++;
    }
    const v = rate.slice(from, to + 1).reduce((s, x) => s + x, 0) / Math.sqrt(to - from + 1);
    if (v > best.v + 1e-9) best = { from, to, v };
  }
  if (best.v > 0) {
    // A bar of run-up when there is only one weak bar.
    const from = best.from === best.to && best.from > 0 ? best.from - 1 : best.from;
    out.push({ kind: "passage", from, to: best.to, errorRate: Math.round(100 * Math.max(...rate.slice(best.from, best.to + 1))), speed: Math.max(0.5, round2(last.speed - 0.1)) });
  }
  if (last.accuracy < 70 && last.hands.length > 1) out.push({ kind: "hand", hand: "L", speed: last.speed }, { kind: "hand", hand: "R", speed: last.speed });
  const steady = last.mode !== "tempo" || inTime(last, RHYTHM_TO_PASS);
  if (last.accuracy < 75) out.push({ kind: "slower", speed: Math.max(0.4, round2(last.speed - 0.15)) });
  // The notes are there and the beat is not: going faster would only hide it.
  else if (!steady) out.push({ kind: "beat", speed: last.speed });
  else if (last.accuracy >= 90 && last.speed < 0.995 && last.mode === "tempo") out.push({ kind: "faster", speed: Math.min(1, round2(last.speed + (last.accuracy >= 96 ? 0.15 : 0.1))) });
  else if (last.accuracy >= 90 && last.mode === "wait") out.push({ kind: "faster", speed: 0.7 });
  if (last.accuracy >= 90 && last.hands.length < hands.length) out.push({ kind: "full", speed: last.speed });
  if (last.stars === MAX_STARS && last.speed >= 0.995 && last.hands.length === hands.length) out.push({ kind: "next" });
  // All the stars: moving on comes before polishing a slip.
  if (last.stars === MAX_STARS && out[0]?.kind === "passage") out.push(out.shift()!);
  return out;
}
const round2 = (x: number) => Math.round(x * 100) / 100;
