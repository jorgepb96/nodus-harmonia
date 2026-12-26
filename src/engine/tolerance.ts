/**
 * How far from the beat a note may fall. A tenth of a second is nothing in a slow page and half a semiquaver
 * in a fast one, so the margin is a part of the beat being played, within what fingers and ears can tell.
 */
import type { ScoreModel } from "./model.ts";

/** In real milliseconds: up to `good` it is in time, up to `window` it still counts as that note. */
export interface Margin { good: number; window: number }
const between = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** The widest there is: what the session waits for before it closes a turn. */
export const WIDEST = 230;
/** A microphone is never sure to the hundredth, so with one the margin does not shrink. */
export function marginOf(beatMs: number, heard = false): Margin { return { good: between(beatMs * 0.13, heard ? 70 : 48, 95), window: between(beatMs * 0.38, heard ? 190 : 130, WIDEST) }; }
/** Length of the beat, in milliseconds at the written tempo, wherever one asks. Three quavers make one beat in 6/8. */
export function beatsOf(model: ScoreModel): (ms: number) => number {
  const { tempo, measures } = model; let i = 0, m = 0;
  return (ms) => {
    if (tempo[i]?.ms > ms) i = 0; while (i + 1 < tempo.length && tempo[i + 1].ms <= ms + 1e-6) i++;
    if (measures[m]?.ms > ms) m = 0; while (m + 1 < measures.length && measures[m + 1].ms <= ms + 1e-6) m++;
    const bar = measures[m], quarters = !bar ? 1 : bar.unit === 8 && bar.beats % 3 === 0 && bar.beats > 3 ? 1.5 : 4 / bar.unit;
    return (60000 / (tempo[i]?.bpm || 120)) * quarters;
  };
}
/** Rhythm that a piece needs, out of 100: to go on with its way, and to be called mastered. */
export const RHYTHM_TO_PASS = 70, RHYTHM_TO_MASTER = 85;
/** What was saved before the rhythm counted has no margin written on it, and is not judged by a rule that did not exist. */
export const inTime = (r: { rhythm?: number | null; goodMs?: number }, need: number) => r.goodMs === undefined || (r.rhythm ?? 100) >= need;
