/** What sounds for a written note: an ornament is several key presses, and the score keeps one note for all of them. */
import type { ScoreNote } from "./model.ts";
export interface Sound { note: ScoreNote; midi: number; ms: number; dms: number; /** Rings on for as long as the note. */ last: boolean }
/** Milliseconds of each note of a trill, and of the quick notes of the others. */
const TRILL = 95, QUICK = 75;
export function soundsOf(n: ScoreNote): Sound[] {
  const o = n.orn, all = n.dms; if (!o || all < 160) return [{ note: n, midi: n.midi, ms: n.ms, dms: n.dms, last: true }];
  const up = n.midi + o.up, down = n.midi - o.down; let keys: number[], step: number;
  if (o.kind === "trill") { let k = Math.max(3, Math.min(60, Math.round(all / TRILL))); if (k % 2 === 0) k--; step = all / k; keys = Array.from({ length: k }, (_, i) => (i % 2 ? up : n.midi)); }
  else { keys = o.kind === "turn" ? [up, n.midi, down, n.midi] : o.kind === "upper" ? [n.midi, up, n.midi] : [n.midi, down, n.midi]; step = Math.min(QUICK, all / (keys.length + 1)); }
  return keys.map((midi, i) => { const last = i === keys.length - 1; return { note: n, midi, ms: n.ms + i * step, dms: last ? all - i * step : step, last }; });
}
