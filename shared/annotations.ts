/** What a player writes on a score with a pencil: the hard bars, a reminder, a passage with a name, another finger. */
import { INTERVALS } from "./review.ts";
export interface Annotation {
  id: string; piece: string; at: number;
  /** `text` is a reminder over a bar; `passage` keeps some bars at hand with their own name. */
  kind: "hard" | "text" | "passage" | "finger";
  /** Bars as written, both included. */ from: number; to: number;
  text?: string;
  /** Which note, by its place in the score and not by the number the engraver gives it. */ note?: string;
  finger?: number;
}
export type NewAnnotation = Omit<Annotation, "id" | "at"> & { id?: string };
export const NOTE_LENGTH = 160;

/** The hard bars whose turn it is: the day they are marked and, each time they go well, further away. */
export interface HardTurn { note: Annotation; /** Days on which they went well since they were marked. */ good: number; due: number }
interface Pass { piece: string; at: number; result: { hands: string[]; bars: { written: number; hit: number; total: number; wrong: number; off?: number }[] } }
const midnight = (at: number, days = 0) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); };
export function hardTurns(notes: Annotation[], passes: Pass[]): HardTurn[] {
  return notes.filter((n) => n.kind === "hard").map((note) => {
    const days = new Set<number>(); let last = 0;
    for (const p of [...passes].filter((x) => x.piece === note.piece && x.at >= note.at).sort((a, b) => a.at - b.at)) {
      const bars = p.result.bars.filter((b) => b.written >= note.from && b.written <= note.to), sum = (f: (b: (typeof bars)[number]) => number) => bars.reduce((s, b) => s + f(b), 0), total = sum((b) => b.total);
      if (!total || new Set(bars.map((b) => b.written)).size < note.to - note.from + 1) continue;
      const well = sum((b) => b.hit) / (total + sum((b) => b.wrong) * 0.75) >= 0.9 && sum((b) => b.off ?? 0) <= total * 0.4;
      // One bad day sends them back to the beginning: they are still hard.
      if (well) { days.add(midnight(p.at)); last = p.at; } else if (midnight(p.at) > midnight(last || 0)) { days.clear(); last = 0; }
    }
    const good = days.size; return { note, good, due: good ? midnight(last, INTERVALS[Math.min(INTERVALS.length - 1, good - 1)]) : 0 };
  });
}
/** The one that has waited the longest, if any has its turn today. */
export const hardDue = (notes: Annotation[], passes: Pass[], now: number, known: (piece: string) => boolean = () => true) => hardTurns(notes, passes).filter((x) => x.due <= now && known(x.note.piece)).sort((a, b) => a.due - b.due || a.note.at - b.note.at)[0];
