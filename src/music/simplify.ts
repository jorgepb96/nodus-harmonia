/**
 * An easier version of a score, worked out from its own notes and offline: the tune of the right hand
 * with a plain rhythm, over the bass that the left hand already plays. Nothing is added that is not in
 * the piece; when it has only one hand, the result has one too.
 */
import type { Analysis } from "../engine/difficulty.ts";
import type { ScoreModel, ScoreNote } from "../engine/model.ts";
import { writeBars, type Bar, type Ev } from "./notation.ts";

export type Ease = "easy" | "middle";
export const GOAL: Record<Ease, number> = { easy: 2, middle: 4 };
interface Plan { grid: number; speed: number; bass: 1 | 2 }
const LINE = "FCGDAEB", LENGTHS = [96, 72, 48, 36, 24, 18, 12, 6], E = 1e-3;
/** Name of a key in a key signature: the seven of the scale, and around them the ones nearest on the circle of fifths. */
export function nameIn(midi: number, fifths: number): string {
  for (let k = fifths - 3; k <= fifths + 8; k++) { // k counts fifths from C.
    if ((((k * 7) % 12) + 12) % 12 !== midi % 12) continue;
    const i = k + 1, letter = LINE[((i % 7) + 7) % 7], alter = Math.floor(i / 7), natural = midi - alter;
    return `${letter}${alter > 0 ? "#".repeat(alter) : "b".repeat(-alter)}${Math.floor(natural / 12) - 1}`;
  }
  throw new Error("name");
}
interface Measure { at: number; len: number; beats: number; unit: number }
/** The bars to write: a passage played twice is written once, unless it comes back later as a reprise. */
export function form(m: ScoreModel): Measure[] {
  const all = m.measures.map((x, i) => ({ at: x.q, len: (m.measures[i + 1]?.q ?? m.totalQ) - x.q, beats: x.beats, unit: x.unit, w: x.written })).filter((x) => x.len > 0.1), out: typeof all = [];
  for (let i = 0, top = -1; i < all.length; i++) {
    const x = all[i];
    if (out.length && x.w <= out[out.length - 1].w) {
      const from = out.findIndex((y) => y.w === x.w), ahead = all.slice(i).some((y) => y.w > top);
      if (ahead && from >= 0) out.length = from; // The second time goes on: the first was the repeat.
      else if (!ahead && from >= 0) { const rest = all.slice(i), tail = out.slice(from); if (rest.length === tail.length && rest.every((y, k) => y.w === tail[k].w)) break; }
    }
    out.push(x); top = Math.max(top, x.w);
  }
  return out;
}
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
/** The top line of a hand: a note under a longer one that is still sounding is accompaniment. */
export function topLine(notes: ScoreNote[]): ScoreNote[] {
  // Ornaments take their time from the note they adorn: without them it goes back to its place.
  const graces = notes.filter((n) => n.grace), round = (q: number) => Math.abs(q * 2 - Math.round(q * 2)), back = (n: ScoreNote): ScoreNote => { let q = n.q; for (let go = true; go; ) { const g = graces.find((x) => x.q < q - E && Math.abs(x.q + x.dq - q) < 0.02); go = Boolean(g) && n.q - g!.q < 0.6; if (go) q = g!.q; } return q < n.q && round(q) < round(n.q) - E ? { ...n, q, dq: n.dq + n.q - q } : n; };
  const by = new Map<number, ScoreNote>(); for (const o of notes) { if (o.grace) continue; const n = graces.length ? back(o) : o; const k = Math.round(n.q * 48), top = by.get(k); if (!top || n.midi > top.midi) by.set(k, n); }
  const out: ScoreNote[] = [];
  for (const [, n] of [...by].sort((a, b) => a[0] - b[0])) { const p = out[out.length - 1]; if (p && p.q + p.dq > n.q + 0.05 && p.midi - n.midi >= 3) continue; out.push(n); }
  return out;
}
const THIRD = 1 / 3, pieces = (b: number) => { const out: number[] = []; let n = Math.round(b * 24); if (n === 8) return [THIRD]; for (const l of LENGTHS) while (n >= l) { out.push(l / 24); n -= l; } return out; };

function write(m: ScoreModel, ease: Ease, plan: Plan, title: string): string {
  const R = m.notes.filter((n) => n.hand === "R"), L = m.notes.filter((n) => n.hand === "L"), tune = topLine(R.length ? R : L), low = R.length ? L.filter((n) => !n.grace) : [], bars = form(m);
  // A page full of semiquavers is written in longer values: the same tune, easier to read.
  const gaps = tune.slice(1).map((n, i) => n.q - tune[i].q).filter((x) => x > 0.05), scale = median(gaps) <= 0.26 ? 2 : 1;
  const wide = ease === "easy" ? 1 : 3, fifths = Math.abs(m.key) <= wide ? m.key : 0; let shift = 0;
  if (fifths !== m.key) { shift = (((-7 * m.key) % 12) + 12) % 12; if (shift > 6) shift -= 12; }
  // The whole tune moves by octaves to the middle of the keyboard.
  const middle = () => median(tune.map((n) => n.midi + shift)); if (R.length) { while (middle() > 79) shift -= 12; while (middle() < 60) shift += 12; }
  const fold = (x: number, a: number, b: number) => { while (x > b) x -= 12; while (x < a) x += 12; return x; };
  const held = (e: Ev[], notes: number[], beats: number, p = pieces(beats)) => { p.forEach((b, i) => e.push(notes.length ? { midi: notes, names: notes.map((x) => nameIn(x, fifths)), beats: b, tie: p.length < 2 ? undefined : i === 0 ? "start" : i === p.length - 1 ? "stop" : "both" } : { midi: [], names: [], beats: b })); };
  const out: Bar[] = [];
  for (const x of bars) {
    const len = Math.round(x.len * scale * 4) / 4, compound = x.unit === 8 && x.beats % 3 === 0 && scale === 1, cell = plan.grid >= 1 && compound ? 1.5 : plan.grid;
    const inside = (n: ScoreNote) => n.q >= x.at - 0.02 && n.q < x.at + x.len - 0.02, slots = new Map<number, { n: ScoreNote; off: number }>();
    const mine = tune.filter(inside), done = new Set<ScoreNote>();
    // Three even notes in a beat stay three.
    if (scale === 1 && x.unit !== 8 && plan.grid < 1) for (let b = 0; b + 1 <= len + E; b++) {
      const g = mine.filter((n) => n.q - x.at >= b - 0.04 && n.q - x.at < b + 0.96), d = g.map((n) => n.q - x.at - b);
      if (g.length === 3 && d.every((v, i) => Math.abs(v - i * THIRD) < 0.05)) g.forEach((n, i) => { slots.set(b + i * THIRD, { n, off: 0 }); done.add(n); });
    }
    for (const n of mine) {
      if (done.has(n)) continue;
      const q = Math.max(0, (n.q - x.at) * scale), k = Math.floor(q / cell + 0.2), at = k * cell, off = Math.abs(q - at); if (at >= len - E || (scale === 1 && slots.has(Math.floor(at) + THIRD))) continue;
      const o = slots.get(at); if (!o || off < o.off - 0.01) slots.set(at, { n, off });
      // In compound time the last quaver of each beat gives the lilt.
      if (cell === 1.5 && Math.abs(q - at - 1) < 0.1) slots.set(at + 1, { n, off: 0 });
    }
    const right: Ev[] = [], on = [...slots].sort((a, b) => a[0] - b[0]); let at = 0;
    on.forEach(([s, { n }], i) => {
      if (s > at) held(right, [], s - at);
      const next = on[i + 1]?.[0] ?? len; const last = Math.abs((s % 1) - 2 * THIRD) < 0.01; let d = next - s; const sounds = Math.max(plan.grid, Math.ceil((n.dq * scale) / 0.5 - 0.1) * 0.5);
      if (d - sounds >= 1 && !last) d = sounds; // A real silence stays.
      held(right, [fold(n.midi + shift, R.length ? 55 : 36, R.length ? 86 : 60)], d, last && d > THIRD + E ? [THIRD, ...pieces(d - THIRD)] : undefined); at = s + d;
    });
    if (at < len - E) held(right, [], len - at);
    const left: Ev[] = [];
    if (low.length) {
      const here = low.filter(inside), parts = plan.bass === 2 && len >= 3.9 ? 2 : 1, half = compound && x.beats === 6 ? 1.5 : len / 2;
      const roots = (parts === 2 ? [0, half] : [0]).map((from, i, a) => {
        const to = a[i + 1] ?? len, g = here.filter((n) => (n.q - x.at) * scale >= from - 0.05 && (n.q - x.at) * scale < to - 0.05), first = g[0]?.q, start = g.filter((n) => n.q < first + 0.1).sort((p, q) => p.midi - q.midi)[0];
        if (!start) return { from, to, notes: [] as number[] };
        const root = fold(start.midi + shift, 43, 57), notes = [root];
        if (ease === "middle") { const more = g.map((n) => fold(n.midi + shift, root + 1, root + 12)).filter((n) => n - root === 7 || n - root === 8 || n - root === 9 || n - root === 3 || n - root === 4).sort((p, q) => Math.abs(7 - (p - root)) - Math.abs(7 - (q - root)))[0]; if (more) notes.push(more); }
        return { from: g.length && (start.q - x.at) * scale >= 0.9 ? Math.min(Math.floor((start.q - x.at) * scale), to - 0.5) : from, to, notes };
      });
      let t = 0; for (const r of roots) { if (!r.notes.length) continue; if (r.from > t) held(left, [], r.from - t); held(left, r.notes, r.to - r.from); t = r.to; } if (t < len - E) held(left, [], len - t);
    }
    const nominal = (x.beats * 4 * scale) / x.unit; let beats = x.beats, unit = scale === 2 && x.unit > 2 ? x.unit / 2 : x.unit; if (scale === 2 && x.unit <= 2) beats *= 2;
    // Twice as long makes bars too wide to read: they are cut in two.
    const cut = scale === 2 && beats % 2 === 0 && nominal > 4 && Math.abs(len - nominal) < E ? 2 : 1;
    if (cut === 2) { beats /= 2; if (unit === 2) { beats *= 2; unit = 4; } const [r1, r2] = split(right, len / 2), [l1, l2] = split(left, len / 2); out.push({ r: r1, l: l1, beats, unit, len: len / 2 }, { r: r2, l: l2, beats, unit, len: len / 2 }); }
    else out.push({ r: right, l: left, beats, unit, len });
  }
  const bpm = Math.max(40, Math.round((m.tempo[0]?.bpm ?? 90) * scale * plan.speed));
  return writeBars(R.length ? out : out.map((b) => ({ ...b, l: b.r, r: [] })), { key: fifths, bpm, title, hands: R.length ? (low.length ? "both" : "R") : "L" });
}
function split(e: Ev[], at: number): [Ev[], Ev[]] {
  const a: Ev[] = [], b: Ev[] = []; let t = 0;
  for (const x of e) {
    if (t + x.beats <= at + E) a.push(x); else if (t >= at - E) b.push(x);
    else for (const [side, d, first] of [[a, at - t, true], [b, t + x.beats - at, false]] as [Ev[], number, boolean][]) { const p = pieces(d); p.forEach((beats, i) => side.push({ ...x, beats, tie: !x.midi.length ? undefined : first ? (i === 0 && x.tie !== "stop" && x.tie !== "both" ? "start" : "both") : i === p.length - 1 && x.tie !== "start" && x.tie !== "both" ? "stop" : "both" })); }
    t += x.beats;
  }
  return [a, b];
}
const PLANS: Record<Ease, Plan[]> = {
  easy: [...[1, 0.85, 0.7, 0.55].map((speed) => ({ grid: 0.5, speed, bass: 1 as const })), ...[1, 0.8, 0.6].map((speed) => ({ grid: 1, speed, bass: 1 as const }))],
  middle: [{ grid: 0.25, speed: 1, bass: 2 }, { grid: 0.5, speed: 1, bass: 2 }, { grid: 0.5, speed: 0.85, bass: 2 }, { grid: 0.5, speed: 0.7, bass: 1 }],
};
export interface Easier { xml: string; data: Uint8Array; analysis: Analysis; ease: Ease }
/** Tries from the fullest version to the barest and keeps the first at the level wanted; null when none comes out easier. Playing it slower comes before leaving notes of the tune out. */
export async function simplify(m: ScoreModel, from: number, ease: Ease, title: string, analyse: (d: Uint8Array) => Promise<Analysis>): Promise<Easier | null> {
  let best: Easier | null = null;
  for (const p of PLANS[ease]) {
    if (p.grid >= 1 && best && best.analysis.level <= GOAL[ease] + 2) break;
    const xml = write(m, ease, p, title), data = new TextEncoder().encode(xml), analysis = await analyse(data);
    if (analysis.notes >= 8 && analysis.level < from && (!best || analysis.level < best.analysis.level)) best = { xml, data, analysis, ease };
    if (best && best.analysis.level <= GOAL[ease]) break;
  }
  return best;
}
