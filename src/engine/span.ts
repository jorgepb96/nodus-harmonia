/** How much of the keyboard to show where there is no room for all of it: what is played, with keys a finger can press. */
import { isBlack, whiteIndex } from "../music/theory.ts";
export interface Span { low: number; high: number; /** Width of a white key, in pixels. */ key: number }
const whites = (a: number, b: number) => whiteIndex(b) - whiteIndex(a) + 1;
/**
 * From the notes that will be played and the room there is. `good` is a comfortable key and `least` the thinnest one;
 * past that the keyboard is wider than the screen and follows the hands. `held` is how many white keys have to be seen at once.
 */
export function spanOf(notes: readonly number[], room: number, good: number, least: number, [first, last]: readonly [number, number] = [21, 108], held = 0): Span {
  let low = Math.max(first, Math.min(...notes)), high = Math.min(last, Math.max(...notes)); const want = Math.max(8, Math.floor(room / good));
  if (isBlack(low)) low--; if (isBlack(high)) high++;
  const down = () => { low--; if (isBlack(low)) low--; }, up = () => { high++; if (isBlack(high)) high++; };
  // One more on each side, so a hand sees what is next to it.
  if (low > first) down(); if (high < last) up();
  for (let k = 0; whites(low, high) < want && (low > first || high < last); k++) if ((k % 2 === 0 && high < last) || low <= first) up(); else down();
  const all = whites(low, high), fit = room / all;
  return { low, high, key: fit >= least ? fit : Math.max(Math.min(least, room / Math.max(1, held + 1)), fit, 13) };
}
/** White keys that nearly everything played at once takes, with both hands. */
export function heldOf(bars: readonly (readonly number[])[]): number {
  const n = bars.filter((b) => b.length).map((b) => whites(Math.min(...b), Math.max(...b))).sort((a, b) => a - b); return n.length ? n[Math.floor((n.length - 1) * 0.9)] : 0;
}
