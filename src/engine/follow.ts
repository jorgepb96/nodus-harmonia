/**
 * Finds what is being played in the score by the notes alone, whatever the tempo: for a performance with rubato
 * there is no beat to compare with. The same path serves to turn the page while it is played and, at the end, to
 * tell which notes were there, which were not, and how the tempo moved.
 *
 * Every step of the score (notes struck together) is a state. For each key pressed, staying in the step, going on,
 * skipping or going back have a price, and the cheapest way through all of them wins (Viterbi).
 */
import { stepsOf, type Hand, type ScoreModel, type ScoreNote, type Step } from "./model.ts";

const HIT = 1, WRONG = -0.7, LEFT_OUT = 0.5, BACK_ONE = 1, JUMP = 3, REACH = 1500, NONE = -1e9;

export class Follower {
  readonly steps: Step[];
  /** How good the best way is that ends in each step, and which of its notes that way has already used. */
  private v: Float64Array;
  private used: Uint16Array;
  private from: { at: number; list: Int32Array }[] = [];
  private best = 0;
  private begun = false;
  constructor(readonly model: ScoreModel, hands: readonly Hand[] = model.hands, private trace = false) {
    this.steps = stepsOf(model.notes.filter((n) => hands.includes(n.hand) && !n.grace));
    this.v = new Float64Array(this.steps.length).fill(NONE); this.used = new Uint16Array(this.steps.length);
  }
  /** Where it is, as a step. */
  get at() { return this.best; }
  /** A key goes down: returns the step it belongs to. */
  on(midi: number): number {
    const { steps, v, used } = this, n = steps.length; if (!n) return 0;
    const lo = Math.max(0, this.best - REACH), hi = Math.min(n, this.best + REACH), next = new Float64Array(hi - lo), masks = new Uint16Array(hi - lo), origin = new Int32Array(hi - lo);
    const slot = (j: number, mask: number) => { const l = steps[j].notes; for (let k = 0; k < l.length && k < 16; k++) if (l[k].midi === midi && !(mask & (1 << k))) return 1 << k; return 0; };
    // What it costs to leave a step: the notes that are still missing in it. `run` carries it on, with those of each step passed over.
    let run = NONE, runAt = lo, top = NONE, topAt = lo; for (let j = lo; j < hi; j++) if (v[j] > top) { top = v[j]; topAt = j; }
    for (let j = lo; j < hi; j++) {
      const size = steps[j].notes.length, k = slot(j, used[j]), near = !k && steps[j].notes.some((x) => x.near?.includes(midi));
      let score = v[j] + (k ? HIT : near ? 0 : WRONG), mask = used[j] | k, by = j;
      const fresh = slot(j, 0), gain = fresh ? HIT : WRONG;
      const arrive = (x: number, who: number) => { if (x + gain > score) { score = x + gain; mask = fresh; by = who; } };
      if (this.begun) { arrive(run, runAt); if (j + 1 < hi) arrive(v[j + 1] - BACK_ONE, j + 1); if (fresh) arrive(top - JUMP, topAt); }
      else { score = gain - Math.min(j * 0.02, 3); mask = fresh; by = j; }
      next[j - lo] = Math.max(NONE, score); masks[j - lo] = mask; origin[j - lo] = by;
      const leave = v[j] - LEFT_OUT * (size - bits(used[j])); run -= LEFT_OUT * size; if (leave >= run) { run = leave; runAt = j; }
    }
    this.begun = true; v.fill(NONE); let b = this.best, s = NONE;
    for (let j = lo; j < hi; j++) { v[j] = next[j - lo]; used[j] = masks[j - lo]; if (v[j] > s + 1e-9) { s = v[j]; b = j; } }
    this.best = b; if (this.trace) this.from.push({ at: lo, list: origin }); return b;
  }
  /** The step of every key pressed, once the end is known. */
  path(): number[] {
    const out: number[] = []; let j = this.best;
    for (let i = this.from.length - 1; i >= 0; i--) { out.push(j); const { at, list } = this.from[i]; j = list[j - at]; }
    return out.reverse();
  }
}
const bits = (x: number) => { let n = 0; for (; x; x &= x - 1) n++; return n; };

export interface BarReading { written: number; hit: number; total: number; wrong: number; /** Quarter notes a minute; null when too little was played to tell. */ bpm: number | null; /** How hard the keys were pressed, on average. */ vel: number | null }
export interface Reading {
  states: Map<ScoreNote, "good" | "missed">;
  /** In the order they were played, repeats included. */ bars: (BarReading & { m: number })[];
  total: number; hit: number; missed: number; wrong: number; accuracy: number;
  /** Times that something was started again. */ again: number;
  /** Bars, as written, in which the music stopped. */ stops: number[];
  bpm: number | null; /** How far the tempo moved around its centre, in per cent. */ sway: number | null;
  /** Softest and loudest, without the odd ones out. */ soft: number; loud: number;
  seconds: number;
}
const middle = (l: number[]) => { const s = [...l].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[(s.length >> 1) - 1] + s[s.length >> 1]) / 2; };
const part = (l: number[], p: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))];
/** Reads a whole performance: `notes` goes start, key, force, length, one after another. What lies beyond where it ended does not count as missed. */
export function readPerformance(model: ScoreModel, hands: readonly Hand[], notes: readonly number[]): Reading {
  const f = new Follower(model, hands, true), n = notes.length / 4, { steps } = f; for (let i = 0; i < n; i++) f.on(notes[i * 4 + 1]);
  const path = f.path(), when = new Map<number, number[]>(), states: Reading["states"] = new Map(), wrongs = new Map<number, number>(), force = new Map<number, number[]>(); let wrong = 0, again = 0, first = Infinity, last = -1, before = -1;
  path.forEach((j, i) => {
    const t = notes[i * 4], midi = notes[i * 4 + 1], s = steps[j], x = s.notes.find((y) => y.midi === midi && !states.has(y)); if (before - j > 1) again++; before = j;
    if (x) { states.set(x, "good"); first = Math.min(first, j); last = Math.max(last, j); (when.get(j) ?? when.set(j, []).get(j)!).push(t); (force.get(s.m) ?? force.set(s.m, []).get(s.m)!).push(notes[i * 4 + 2]); return; }
    // The same key again after going back, a neighbour in an ornament or a grace note are not mistakes.
    if (s.notes.some((y) => y.midi === midi) || [j - 1, j, j + 1].some((k) => steps[k]?.notes.some((y) => y.near?.includes(midi)))) return;
    wrong++; wrongs.set(s.m, (wrongs.get(s.m) ?? 0) + 1);
  });
  let total = 0; if (last >= 0) for (let j = first; j <= last; j++) for (const x of steps[j].notes) { total++; if (!states.has(x)) states.set(x, "missed"); }
  const hit = [...states.values()].filter((x) => x === "good").length;
  // The moment of each step is that of the note played nearest the middle of the chord: hands are never quite together.
  const marks = [...when].map(([j, l]) => ({ j, q: steps[j].q, m: steps[j].m, t: middle(l) })).sort((a, b) => a.j - b.j), going = marks.filter((x, i) => i === 0 || x.t > marks[i - 1].t);
  const rates: { m: number; bpm: number; dt: number; dq: number }[] = []; for (let i = 1; i < going.length; i++) { const dt = going[i].t - going[i - 1].t, dq = going[i].q - going[i - 1].q; if (dt > 30 && dq > 0) rates.push({ m: going[i - 1].m, bpm: (60000 * dq) / dt, dt, dq }); }
  const usual = rates.length ? middle(rates.map((r) => r.bpm)) : null, stops = new Set<number>();
  // A note that takes three times as long as it should, and at least a second more: that is not rubato, it is a stop.
  if (usual) for (const r of rates) { const near = middle(rates.filter((x) => Math.abs(x.m - r.m) <= 1).map((x) => x.bpm)), due = (60000 * r.dq) / near; if (r.dt > due * 2.5 && r.dt - due > 900) stops.add(r.m); }
  const from = last >= 0 ? steps[first].m : 0, to = last >= 0 ? steps[last].m : -1, bars: Reading["bars"] = [];
  for (let m = from; m <= to; m++) {
    const own = rates.filter((r) => r.m === m && !(stops.has(m) && r.dt > ((60000 * r.dq) / (usual ?? 100)) * 2.5)), dt = own.reduce((s, r) => s + r.dt, 0), dq = own.reduce((s, r) => s + r.dq, 0), mine = steps.slice(first, last + 1).filter((s) => s.m === m).flatMap((s) => s.notes), v = force.get(m);
    bars.push({ m, written: model.measures[m]?.written ?? m, total: mine.length, hit: mine.filter((x) => states.get(x) === "good").length, wrong: wrongs.get(m) ?? 0, bpm: dt > 0 && dq >= 0.9 ? Math.round((60000 * dq) / dt) : null, vel: v ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null });
  }
  const paces = bars.flatMap((b) => (b.bpm ? [b.bpm] : [])), centre = paces.length ? middle(paces) : null, vels = notes.filter((_, i) => i % 4 === 2);
  return { states, bars, total, hit, missed: total - hit, wrong, accuracy: total ? Math.round((1000 * hit) / (total + wrong * 0.75)) / 10 : 0, again, stops: [...stops].sort((a, b) => a - b).map((m) => model.measures[m].written), bpm: centre && Math.round(centre), sway: centre && paces.length > 2 ? Math.round((100 * (part(paces, 0.9) - part(paces, 0.1))) / 2 / centre) : null,
    soft: vels.length ? part(vels, 0.1) : 0, loud: vels.length ? part(vels, 0.9) : 0, seconds: n ? Math.round((notes[(n - 1) * 4] + notes[(n - 1) * 4 + 3]) / 1000) : 0 };
}
