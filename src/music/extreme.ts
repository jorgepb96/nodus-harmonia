/**
 * The impossible level: music no pair of hands can play, as in the pieces for player
 * piano and in black MIDI. A model cannot write thousands of notes one by one, so it
 * uses a few gestures and this writes them out, note by note, on the staff. Pure.
 */
import { IMPOSSIBLE } from "../../shared/ai/music.ts";
import type { Analysis } from "../engine/difficulty.ts";
import { pitch, written, type Ev } from "./notation.ts";

/** A thirty-second note: the grain of every gesture. */
export const GRAIN = 0.125;
/** Keys pressed in the busiest second. Two hands full of quick chords stay well below this. */
export const BEYOND = 90;
/** The most notes one hand is given at once. */
export const HANDFUL = 12;
const WHITE = [0, 2, 4, 5, 7, 9, 11], SHARPS = [5, 0, 7, 2, 9, 4, 11];
/** Pitch classes of a key, from its sharps (or flats, below zero). */
const scaleOf = (key: number) => { const alt = key < 0 ? [...SHARPS].reverse().slice(0, -key) : SHARPS.slice(0, key); return WHITE.map((p) => (alt.includes(p) ? (p + (key < 0 ? 11 : 1)) % 12 : p)).sort((a, b) => a - b); };
const range = (pcs: number[]) => Array.from({ length: 88 }, (_, i) => 21 + i).filter((m) => pcs.includes(m % 12));
const nearest = (list: number[], m: number) => list.reduce((b, x, i) => (Math.abs(x - m) < Math.abs(list[b] - m) ? i : b), 0);
const chord = (s: string) => { const l = s.split("+").map(pitch); if (!l.length || l.length > HANDFUL || l.some((m) => m < 21 || m > 108)) throw new Error("range"); return l.sort((a, b) => a - b); };
export const isGesture = (w: string) => /^(run|chrom|arp|trem|cluster)\(/.test(w);
/**
 *   run(C2-C7-C2):2           up and down the scale of the key, through these points
 *   run(C4+E4-C6+E6):1        the same with a chord in parallel; chrom(…) goes by half steps
 *   arp(C+Eb+G,C2-C7):1       over the notes of a chord
 *   trem(C3+G3-C4+E4):2       between two chords, or hammering one
 *   cluster(C3-C5):1          every key of the scale in between, at once
 */
export function gesture(w: string, key: number): Ev[] {
  const m = /^(run|chrom|arp|trem|cluster)\(([^()]+)\):(\d*\.?\d+)([>'^]*)$/.exec(w); if (!m) throw new Error("gesture");
  const [, kind, inside, length, marks] = m, beats = Number(length), n = Math.round(beats / GRAIN); if (n < 1 || n > 96 || Math.abs(n * GRAIN - beats) > 0.01) throw new Error("length");
  const [head, tail] = kind === "arp" ? inside.split(/[,@]/) : ["", inside]; if (!tail) throw new Error("gesture"); const points = tail.split("-").map(chord), ev = (midi: number[], b = GRAIN, i = 0): Ev => { const l = [...new Set(midi)].sort((a, c) => a - c); return { midi: l, names: l.map((x) => written(x, key >= 0)), beats: b, ...(i === 0 && marks.includes(">") ? { accent: true } : {}) }; };
  if (kind === "cluster") { const [a, b] = [points[0][0], points.at(-1)!.at(-1)!], all = range(scaleOf(key)).filter((x) => x >= Math.min(a, b) && x <= Math.max(a, b)), step = Math.max(1, all.length / HANDFUL); return [ev(Array.from({ length: Math.min(all.length, HANDFUL) }, (_, i) => all[Math.min(all.length - 1, Math.round(i * step))]), beats)]; }
  if (kind === "trem") return Array.from({ length: n }, (_, i) => ev(points[i % points.length], GRAIN, i));
  if (points.length < 2 || points.some((p) => p.length !== points[0].length)) throw new Error("points");
  const list = range(kind === "chrom" ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : kind === "arp" ? head.split("+").map((x) => pitch(`${x}4`) % 12) : scaleOf(key)), path = points.map((p) => p.map((x) => nearest(list, x)));
  return Array.from({ length: n }, (_, i) => { const at = n === 1 ? 0 : (i * (path.length - 1)) / (n - 1), k = Math.min(path.length - 2, Math.floor(at)), f = at - k; return ev(path[k].map((a, v) => list[Math.round(a + (path[k + 1][v] - a) * f)]), GRAIN, i); });
}
/** The level of a piece asked to be impossible: it only is when no one could play it. */
export const beyond = (a: Analysis, asked: number) => (asked >= IMPOSSIBLE && (a.peak ?? 0) >= BEYOND ? IMPOSSIBLE : a.level);
