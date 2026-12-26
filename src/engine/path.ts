/**
 * A piece from nothing to playing it alone: listen, each hand of each section,
 * both together, joined to what came before, then the whole at three tempos and
 * at last without help. What is done is read from the results that are saved
 * anyway, so it is the same on every device and also counts what was practised
 * outside the path.
 */
import type { Hand } from "./model.ts";
import { inTime, RHYTHM_TO_MASTER, RHYTHM_TO_PASS } from "./tolerance.ts";

/** One saved time at a piece, in short. Bars as written, both included. */
export interface Attempt { at: number; mode: "wait" | "tempo"; hands: string; accuracy: number; speed: number; from: number; to: number; alone: boolean; rhythm?: number | null; /** Written since the rhythm counts. */ goodMs?: number }
export type StepKind = "listen" | "right" | "left" | "both" | "join" | "whole" | "alone";
export interface PathStep { id: string; kind: StepKind; section: number; from: number; to: number; hands: Hand[]; mode: "listen" | "wait" | "tempo"; speed: number; /** Accuracy that finishes it. */ need: number; /** And rhythm, when it is played in time. */ beat?: number }

/** Four bars at a time in a short piece, longer stretches in a long one, and never more than twelve. A tail too short to stand alone goes with the last. */
export function sectionsOf(bars: number): { from: number; to: number }[] {
  const size = bars <= 40 ? 4 : bars <= 96 ? 8 : Math.ceil(bars / 12), out: { from: number; to: number }[] = [];
  for (let a = 0; a < bars; a += size) out.push({ from: a, to: Math.min(bars, a + size) - 1 });
  const tail = out[out.length - 1];
  if (out.length > 1 && tail.to - tail.from + 1 <= size / 2) { out.pop(); out[out.length - 1].to = tail.to; }
  return out;
}
export function pathOf(bars: number, hands: number): PathStep[] {
  const two = hands > 1, all: Hand[] = two ? ["R", "L"] : ["R"], list = sectionsOf(Math.max(1, bars)), end = Math.max(0, bars - 1);
  const out: PathStep[] = [{ id: "listen", kind: "listen", section: -1, from: 0, to: end, hands: all, mode: "listen", speed: 1, need: 0 }];
  list.forEach((s, i) => {
    const add = (kind: StepKind, id: string, h: Hand[], from = s.from) => out.push({ id: `${i}${id}`, kind, section: i, from, to: s.to, hands: h, mode: "wait", speed: 1, need: 90 });
    if (two) { add("right", "r", ["R"]); add("left", "l", ["L"]); }
    add("both", "b", all);
    if (i) add("join", "j", all, list[i - 1].from);
  });
  for (const v of [0.6, 0.8, 1]) out.push({ id: `w${v * 100}`, kind: "whole", section: -1, from: 0, to: end, hands: all, mode: "tempo", speed: v, need: 85, beat: RHYTHM_TO_PASS });
  out.push({ id: "alone", kind: "alone", section: -1, from: 0, to: end, hands: all, mode: "tempo", speed: 1, need: 90, beat: RHYTHM_TO_MASTER });
  return out;
}
/** Whether one time at the piece does what a step asks. Playing in time is harder than being waited for, so it also counts for that. */
export function meets(s: PathStep, a: Attempt, hands: number): boolean {
  if (s.kind === "listen") return true;
  if (a.from > s.from || a.to < s.to || (hands > 1 && !s.hands.every((h) => a.hands.includes(h)))) return false;
  if (s.mode === "wait") return a.accuracy >= (a.mode === "tempo" ? 80 : s.need);
  return a.mode === "tempo" && a.speed >= s.speed - 0.011 && a.accuracy >= s.need && inTime(a, s.beat ?? 0) && (s.kind !== "alone" || a.alone);
}
export const doneSteps = (path: PathStep[], log: Attempt[], hands: number) => new Set(path.filter((s) => log.some((a) => meets(s, a, hands))).map((s) => s.id));
export const nextStep = (path: PathStep[], done: Set<string>) => path.find((s) => !done.has(s.id));

/** Three different things that are easily mistaken for one: getting it right when the app waits, in time, and with nothing to lean on. */
export interface Mastery { guided: number | null; tempo: Best | null; alone: Best | null }
export interface Best { accuracy: number; speed: number; rhythm?: number | null; goodMs?: number }
export function masteryOf(log: Attempt[], bars: number, hands: number): Mastery {
  const whole = log.filter((a) => a.from <= 0 && a.to >= bars - 1 && (hands < 2 || a.hands.length > 1)), guided = whole.filter((a) => a.mode === "wait"), timed = whole.filter((a) => a.mode === "tempo");
  // A little slower and clean says more than fast and full of slips.
  const best = (l: Attempt[]) => l.reduce<Attempt | null>((b, a) => (!b || worth(a) > worth(b) ? a : b), null), of = (a: Attempt | null): Best | null => a && { accuracy: a.accuracy, speed: a.speed, ...(a.goodMs === undefined ? {} : { rhythm: a.rhythm, goodMs: a.goodMs }) }, worth = (a: Attempt) => a.accuracy * Math.min(1, a.speed) * (inTime(a, RHYTHM_TO_MASTER) ? 1 : 0.6 + (0.4 * (a.rhythm ?? 0)) / 100);
  return { guided: guided.length ? Math.max(...guided.map((a) => a.accuracy)) : null, tempo: of(best(timed)), alone: of(best(timed.filter((a) => a.alone))) };
}
export const mastered = (m: Best | null) => Boolean(m && m.accuracy >= 90 && m.speed >= 0.95 && inTime(m, RHYTHM_TO_MASTER));
