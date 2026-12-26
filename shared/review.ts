import { GOOD_STARS, MAX_STARS } from "./stars";
/** When a piece already mastered comes back: each good return sends it further away. */
export interface Review { piece: string; /** Good returns so far. */ step: number; due: number; /** The last time it counted, and when it was due then. */ seen: number; was: number; /** When it was mastered. */ since: number }
export const INTERVALS = [3, 7, 16, 35, 75, 150];
const later = (now: number, days: number) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); };
/** What a whole pass changes. Undefined: nothing, because it was not mastered or not its turn yet. */
/** With `guided` the app waited for the player: that keeps a piece in its place, but does not say it is mastered. */
export function reviewed(old: Review | undefined, piece: string, got: number, now: number, guided = false): Review | undefined {
  const stars = guided ? Math.min(got, GOOD_STARS) : got;
  if (!old) return stars === MAX_STARS ? { piece, step: 0, due: later(now, INTERVALS[0]), seen: now, was: 0, since: now } : undefined;
  if (now < old.due) return undefined;
  const step = stars === MAX_STARS ? Math.min(INTERVALS.length - 1, old.step + 1) : stars >= GOOD_STARS ? old.step : 0;
  return { ...old, step, due: later(now, stars < GOOD_STARS ? 1 : INTERVALS[step]), seen: now, was: old.due };
}
/** Those whose turn is today, the longest overdue first; one already done today keeps its place. */
export function dueToday(all: Review[], now: number): (Review & { done: boolean; late: boolean })[] {
  const start = later(now, 0), end = later(now, 1), when = (r: Review) => (r.seen >= start && r.was ? r.was : r.due);
  return all.filter((r) => when(r) < end).sort((a, b) => when(a) - when(b)).map((r) => ({ ...r, done: r.seen >= start && r.was > 0, late: when(r) < later(now, -2) }));
}
