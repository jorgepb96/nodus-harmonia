/**
 * What each key of a piano really sends. A keyboard split in two, with its octave moved or transposed, sends
 * other numbers than those of its keys, sometimes only in one part. Playing every white key once, from left to
 * right, is enough to know which number belongs to which key. Pure.
 */
import { isBlack } from "../music/theory.ts";
export interface Strike { channel: number; midi: number }
/** From what arrives, "channel:number", to the key that was pressed. Only what is not already right. */
export type KeyMap = Record<string, number>;
export const codeOf = (channel: number, midi: number) => `${channel}:${midi}`;
export const whitesOf = ([low, high]: readonly [number, number]) => Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((m) => !isBlack(m));
/** `count`: a key was missed or played twice. `order`: they do not go up as keys do. `same`: two keys send the same, and nobody could tell them apart. */
export type Reading = { ok: true; map: KeyMap; moved: number } | { ok: false; why: "count" | "order" | "same" };

export function readKeys(strikes: readonly Strike[], range: readonly [number, number]): Reading {
  const whites = whitesOf(range); if (strikes.length !== whites.length) return { ok: false, why: "count" };
  const by = strikes.map((s, i) => s.midi - whites[i]);
  // A piano has two or three parts, not more: many changes mean that the keys were not played in order.
  if (by.filter((d, i) => i > 0 && d !== by[i - 1]).length > 2) return { ok: false, why: "order" };
  const from = new Map<string, number>(), put = (channel: number, midi: number, key: number) => { const c = codeOf(channel, midi), was = from.get(c); if (was !== undefined && was !== key) return false; from.set(c, key); return true; };
  for (const [i, s] of strikes.entries()) if (!put(s.channel, s.midi, whites[i])) return { ok: false, why: "same" };
  // A black key goes with the white ones beside it. Where the piano is split it may go with either, so both are kept unless a white key already has it.
  for (let key = range[0]; key <= range[1]; key++) if (isBlack(key)) {
    const beside = [key - 1, key + 1].map((w) => whites.indexOf(w)).filter((i) => i >= 0), split = beside.length === 2 && (by[beside[0]] !== by[beside[1]] || strikes[beside[0]].channel !== strikes[beside[1]].channel);
    for (const i of beside) if (!put(strikes[i].channel, key + by[i], key) && !split) return { ok: false, why: "same" };
  }
  const map: KeyMap = {}; for (const [c, key] of from) if (Number(c.slice(c.indexOf(":") + 1)) !== key) map[c] = key;
  return { ok: true, map, moved: by.filter(Boolean).length };
}

/** Counts right notes heard in another octave, one after another: once may be a slip, three are the piano. */
export class OctaveWatch {
  private n = 0;
  /** True when it is time to say so. */
  saw(midi: number, wanted: readonly number[]) {
    if (!wanted.length) return false;
    if (wanted.includes(midi) || !wanted.some((w) => (w - midi) % 12 === 0)) { this.n = 0; return false; }
    if (++this.n < 3) return false; this.n = 0; return true;
  }
}
