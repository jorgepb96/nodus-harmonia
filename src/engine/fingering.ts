/**
 * Which finger for each note, for one hand at a time.
 *
 * Every way of placing the fingers on a note or chord is a state, and the cheapest path
 * through all of them wins. The cost of a stretch between two fingers follows the spans of
 * Parncutt and others (1997), in semitones; the left hand is the right one in a mirror.
 * Numbers printed in the score are respected, and the rest is fitted around them.
 */
import type { Hand, ScoreModel, ScoreNote } from "./model.ts";

/** For fingers a < b, b above a: smallest practical, comfortable and relaxed; largest relaxed, comfortable and practical. */
const SPAN: Record<number, number[]> = {
  12: [-5, -3, 1, 5, 8, 10], 13: [-4, -2, 3, 7, 10, 12], 14: [-3, -1, 5, 9, 12, 14], 15: [-1, 1, 7, 10, 13, 15], 23: [1, 1, 1, 2, 3, 5],
  24: [1, 1, 3, 4, 5, 7], 25: [2, 2, 5, 6, 8, 10], 34: [1, 1, 1, 2, 2, 4], 35: [1, 1, 3, 4, 5, 7], 45: [1, 1, 1, 2, 3, 5],
};
/** Weights of the costs, fitted to the numbers that editors printed in the library's scores (`scripts/check-fingering.ts`). */
export const W = { near: 1, far: 0.87, tight: 2.42, wide: 1.08, four: 0.33, five: 0.27, thumbBlack: 6.22, fiveBlack: 1.49, chord: 0.77, outer: 0.16, same: 9.08, sameBy: 4.27, repeat: 1.07, leap: 13.16, leapBy: 0.34, pass: 2.81, passBy: 1.07, passBlack: 15.65, passTwo: 0.11, passFive: 5.69, worst: 0.38, turn: 0.35, back: 0.14, again: 1.51 };
const BLACK = [false, true, false, true, false, false, true, false, true, false, true, false];
/** How far from comfortable two fingers are at `d` semitones; 0 is at ease, 40 cannot be done. */
function stretch(a: number, b: number, d: number): number {
  if (a > b) return stretch(b, a, -d);
  const [pMin, cMin, rMin, rMax, cMax, pMax] = SPAN[a * 10 + b], k = a === 1 ? 1 : 2;
  if (d < pMin || d > pMax) return 24 + Math.min(16, d < pMin ? pMin - d : d - pMax);
  let c = 0; if (d < rMin) c += W.near * k * (rMin - d); if (d > rMax) c += k * (d - rMax) * W.far; if (d < cMin) c += W.tight * (cMin - d); if (d > cMax) c += W.wide * (d - cMax);
  return c;
}
interface Step { ms: number; end: number; /** Low to high for the right hand; mirrored for the left. */ notes: { n: ScoreNote; p: number; black: boolean; held: boolean }[] }
const COMBOS: number[][][] = [[], [], [], [], [], []];
(function fill(from: number, cur: number[]) { if (cur.length) COMBOS[cur.length].push(cur); for (let f = from; f <= 5; f++) fill(f + 1, [...cur, f]); })(1, []);

function stepsOfHand(notes: ScoreNote[], left: boolean): Step[] {
  const out: Step[] = []; let i = 0, ringing: ScoreNote[] = [];
  while (i < notes.length) {
    const now: ScoreNote[] = [], ms = notes[i].ms, grace = Boolean(notes[i].grace); while (i < notes.length && notes[i].ms - ms < 12 && Boolean(notes[i].grace) === grace) now.push(notes[i++]);
    ringing = ringing.filter((n) => n.ms + n.dms > ms + 40 && !now.some((x) => x.midi === n.midi));
    const place = (n: ScoreNote, held: boolean) => ({ n, p: left ? -n.midi : n.midi, black: BLACK[n.midi % 12], held });
    let all = now.map((n) => place(n, false));
    // A long note under a moving voice keeps its finger, while the hand can still reach it.
    for (const h of ringing) { const p = place(h, true), k = [...all, p]; if (k.length <= 5 && Math.max(...k.map((x) => x.p)) - Math.min(...k.map((x) => x.p)) <= 13) all = k; }
    all.sort((a, b) => a.p - b.p); if (all.length > 5) all = [...all.slice(0, 4), all[all.length - 1]];
    out.push({ ms, end: Math.max(...now.map((n) => n.ms + n.dms)), notes: all }); ringing.push(...now);
  }
  return out;
}
/** What it costs to hold these notes with these fingers. */
function shape(s: Step, f: number[], printed: Map<string, number>): number {
  let c = 0;
  for (let i = 0; i < f.length; i++) {
    const x = s.notes[i], want = printed.get(x.n.id); if (want !== undefined && want !== f[i]) c += 200;
    if (f[i] === 4) c += W.four; else if (f[i] === 5) c += f.length > 1 ? W.five / 4 : W.five;
    if (x.black) { if (f[i] === 1) c += f.length > 1 ? W.thumbBlack / 2 : W.thumbBlack; if (f[i] === 5) c += f.length > 1 ? W.fiveBlack / 2 : W.fiveBlack; }
    if (i) c += W.chord * stretch(f[i - 1], f[i], x.p - s.notes[i - 1].p);
  }
  if (f.length > 2) c += W.outer * stretch(f[0], f[f.length - 1], s.notes[f.length - 1].p - s.notes[0].p);
  return c;
}
/** What it costs to go from one to the next. With time in between, the hand simply moves. */
function move(a: Step, fa: number[], b: Step, fb: number[]): number {
  let c = 0;
  for (let i = 0; i < fb.length; i++) if (b.notes[i].held) { const j = a.notes.findIndex((x) => x.n === b.notes[i].n); if (j >= 0 && fa[j] !== fb[i]) c += 14; }
  const gap = b.ms - a.end, ease = gap > 900 ? 0.15 : gap > 350 ? 0.45 : 1; let worst = 0, sum = 0, n = 0;
  for (let i = 0; i < fa.length; i++) for (let j = 0; j < fb.length; j++) {
    const d = b.notes[j].p - a.notes[i].p; let x: number;
    if (b.notes[j].held || (a.notes[i].held && fa.length > 1)) continue;
    if (fa[i] === fb[j]) x = d === 0 ? 0 : W.same + Math.min(5, Math.abs(d) * W.sameBy);
    else if (d === 0) x = W.repeat;
    else {
      x = Math.min(stretch(fa[i], fb[j], d), W.leap + Math.min(4, Math.abs(d) * W.leapBy));
      const up = fa[i] !== 1 && fb[j] === 1 && d > 0, over = fa[i] === 1 && fb[j] !== 1 && d < 0;
      // The thumb passes under, or a finger over it: easy from a black key to a white one, awkward the other way.
      if ((up || over) && x < W.leap) { const thumb = up ? b.notes[j] : a.notes[i], other = up ? a.notes[i] : b.notes[j]; x = W.pass + Math.abs(d) * W.passBy + (thumb.black ? (other.black ? W.passBlack * 0.4 : W.passBlack) : other.black ? -0.6 : 0) + ((up ? fa[i] : fb[j]) === 5 ? W.passFive : (up ? fa[i] : fb[j]) === 2 ? W.passTwo : 0); }
      else if (Math.abs(fa[i] - fb[j]) === 1 && fa[i] + fb[j] === 7) x += 0.4;
    }
    worst = Math.max(worst, x); sum += x; n++;
  }
  return c + ease * (n ? W.worst * worst + ((1 - W.worst) * sum) / n : 0);
}
/** Three single notes in a row: whether the hand had to change its place for them. */
function turn(a: Step, fa: number[], b: Step, fb: number[], c: Step, fc: number[]): number {
  if (fa.length !== 1 || fb.length !== 1 || fc.length !== 1) return 0;
  const d = c.notes[0].p - a.notes[0].p; if (d === 0) return fa[0] === fc[0] ? 0 : W.back; if (fa[0] === fc[0]) return W.again;
  return Math.min(4, W.turn * stretch(fa[0], fc[0], d)) * (fb[0] === 1 && (b.notes[0].p - a.notes[0].p) * (c.notes[0].p - b.notes[0].p) > 0 ? 0.5 : 1);
}
export function fingerHand(notes: ScoreNote[], hand: Hand, printed: Map<string, number> = new Map()): Map<ScoreNote, number> {
  const steps = stepsOfHand(notes, hand === "L"), out = new Map<ScoreNote, number>(); if (!steps.length) return out;
  // A state is the fingers of two steps in a row, so that a change of position can be seen coming.
  const own = steps.map((s) => { const all = COMBOS[s.notes.length].map((f) => ({ f, c: shape(s, f, printed) })).sort((a, b) => a.c - b.c); return s.notes.length === 1 ? all : all.slice(0, 6); });
  let best: number[][] = [own[0].map((x) => x.c)]; const back: Uint8Array[][] = [];
  for (let i = 1; i < steps.length; i++) {
    const A = own[i - 1], B = own[i], next: number[][] = A.map(() => new Array(B.length).fill(Infinity)), from = A.map(() => new Uint8Array(B.length));
    for (let a = 0; a < A.length; a++) for (let b = 0; b < B.length; b++) {
      const step = move(steps[i - 1], A[a].f, steps[i], B[b].f) + B[b].c;
      for (let z = 0; z < best.length; z++) { const v = best[z][a] + step + (i > 1 ? turn(steps[i - 2], own[i - 2][z].f, steps[i - 1], A[a].f, steps[i], B[b].f) : 0); if (v < next[a][b]) { next[a][b] = v; from[a][b] = z; } }
    }
    best = next; back.push(from);
  }
  let a = 0, b = 0, low = Infinity; best.forEach((r, i) => r.forEach((v, j) => { if (v < low) { low = v; a = i; b = j; } }));
  for (let i = steps.length - 1; i >= 0; i--) {
    steps[i].notes.forEach((x, k) => { if (!x.held) out.set(x.n, own[i][b].f[k]); });
    if (i > 0) { const z = back[i - 1][a][b]; b = a; a = z; }
  }
  return out;
}
/** Finger of each written note, by its id in the score. Where a passage is repeated, the first time decides. */
export function fingerings(model: ScoreModel, printed: Map<string, number> = new Map()): Map<string, number> {
  const out = new Map<string, number>();
  for (const h of model.hands) for (const [n, f] of fingerHand(model.notes.filter((n) => n.hand === h), h, printed)) if (!out.has(n.id)) out.set(n.id, f);
  for (const [id, f] of printed) out.set(id, f);
  return out;
}
/** The numbers printed in a score, as the engraver exports them. */
export function printedFingers(mei: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of mei.matchAll(/<fing\b([^>]*)>([\s\S]*?)<\/fing>/g)) { const id = /startid="#([^"]+)"/.exec(m[1])?.[1], f = Number(/[1-5]/.exec(m[2].replace(/<[^>]*>/g, ""))?.[0]); if (id && f) out.set(id, f); }
  return out;
}
