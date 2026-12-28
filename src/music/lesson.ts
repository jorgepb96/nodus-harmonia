import type { ChordId } from "./chords.ts";
import type { Example } from "./notation.ts";
import type { Card } from "./reading.ts";
export type Text = [title: string, body: string];
export type LessonKind = "theory" | "ear" | "keys" | "reading" | "rhythm";
interface Base { es: Text; en: Text; staff?: Example; hear?: Example; /** Keys lit as a guide, with their names. */ mark?: number[]; /** The finger for each of those keys, on the key itself. */ digits?: Record<number, number>; /** Marked, but without their names. */ unnamed?: boolean; keys?: [number, number]; /** A drawing of the hands with their numbers. */ fingers?: "R" | "L" | "both"; /** The movement, animated. */ demo?: "hand" | "relax" | "thumb" | "thumbL" | "pedal" }
export type LessonStep =
  | (Base & { do: "read" })
  /** Presses any key that answers: one pitch class in any octave, or exactly these keys. */
  | (Base & { do: "press"; any?: number[]; exact?: number[]; count?: number; low?: number; high?: number; hint?: Text })
  /** Plays what is written: at one's own pace, in time, or only its rhythm on any key. */
  | (Base & { do: "play"; mode?: "wait" | "tempo" | "tap"; hands?: ("R" | "L")[]; guide?: boolean; /** Read from the page: the keys keep dark and without names, until the same note goes wrong twice. */ eyes?: boolean; goal?: number })
  | (Base & { do: "ask"; options: [es: string, en: string][]; why?: Text })
  | (Base & { do: "drill"; type: string; level: 1 | 2 | 3; n: number; /** Only these kinds of chord, and only on these roots. */ kinds?: ChordId[]; roots?: string[]; /** Only these notes, all of them already taught. */ card?: Card; notes?: string })
  /** Some bars of a piece of the library, on the practice screen. Bars as they are numbered on the page, from 1. */
  | (Base & { do: "piece"; work: string; version: string; from: number; to: number; hands?: ("R" | "L")[]; mode?: "wait" | "tempo"; speed?: number; goal?: number })
  /** Something with no wrong answer: improvising, touch, pedal. */
  | (Base & { do: "free"; notes: number; only?: number[]; check?: "soft" | "loud" | "pedal" | "hands" });
export interface Lesson { id: string; es: string; en: string; kind: LessonKind; steps: LessonStep[] }
/** From never having played to preparing great works. */
export type Stage = 1 | 2 | 3 | 4 | 5;
export interface Module { id: string; stage?: Stage; /** Not needed to go on. */ extra?: boolean; es: string; en: string; goalEs: string; goalEn: string; lessons: Lesson[]; pieces: string[] }

// --- Short ways to write a step. The first option of `ask` is the right one; the window shuffles them.
type More<K extends LessonStep["do"]> = Partial<Omit<Extract<LessonStep, { do: K }>, "do" | "es" | "en">>;
export const read = (es: Text, en: Text, o: More<"read"> = {}): LessonStep => ({ do: "read", es, en, ...o });
export const press = (es: Text, en: Text, o: More<"press">): LessonStep => ({ do: "press", es, en, ...o });
export const play = (es: Text, en: Text, staff: Example, o: More<"play"> = {}): LessonStep => ({ do: "play", es, en, staff, ...o });
export const ask = (es: Text, en: Text, options: [string, string][], o: More<"ask"> = {}): LessonStep => ({ do: "ask", es, en, options, ...o });
export const drill = (es: Text, en: Text, type: string, level: 1 | 2 | 3, n = 5, o: Pick<More<"drill">, "kinds" | "roots" | "card" | "notes"> = {}): LessonStep => ({ do: "drill", es, en, type, level, n, ...o });
export const piece = (es: Text, en: Text, work: string, version: string, bars: [from: number, to: number], o: Pick<More<"piece">, "hands" | "mode" | "speed" | "goal"> = {}): LessonStep => ({ do: "piece", es, en, work, version, from: bars[0], to: bars[1], ...o });
export const free = (es: Text, en: Text, notes: number, o: More<"free"> = {}): LessonStep => ({ do: "free", es, en, notes, ...o });
export const lesson = (id: string, kind: LessonKind, es: string, en: string, ...steps: LessonStep[]): Lesson => ({ id, kind, es, en, steps });
