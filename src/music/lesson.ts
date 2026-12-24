import type { Example } from "./notation.ts";
export type Text = [title: string, body: string];
export type LessonKind = "theory" | "ear" | "keys" | "reading" | "rhythm";
interface Base { es: Text; en: Text; staff?: Example; hear?: Example; /** Keys lit as a guide, with their names. */ mark?: number[]; keys?: [number, number] }
export type LessonStep =
  | (Base & { do: "read" })
  /** Presses any key that answers: one pitch class in any octave, or exactly these keys. */
  | (Base & { do: "press"; any?: number[]; exact?: number[]; count?: number; low?: number; high?: number; hint?: Text })
  /** Plays what is written: at one's own pace, in time, or only its rhythm on any key. */
  | (Base & { do: "play"; mode?: "wait" | "tempo" | "tap"; hands?: ("R" | "L")[]; guide?: boolean; goal?: number })
  | (Base & { do: "ask"; options: [es: string, en: string][]; why?: Text })
  | (Base & { do: "drill"; type: string; level: 1 | 2 | 3; n: number })
  /** Something with no wrong answer: improvising, touch, pedal. */
  | (Base & { do: "free"; notes: number; only?: number[]; check?: "soft" | "loud" | "pedal" | "hands" });
export interface Lesson { id: string; es: string; en: string; kind: LessonKind; steps: LessonStep[] }
export interface Module { id: string; es: string; en: string; goalEs: string; goalEn: string; lessons: Lesson[]; pieces: string[] }

// --- Short ways to write a step. The first option of `ask` is the right one; the window shuffles them.
type More<K extends LessonStep["do"]> = Partial<Omit<Extract<LessonStep, { do: K }>, "do" | "es" | "en">>;
export const read = (es: Text, en: Text, o: More<"read"> = {}): LessonStep => ({ do: "read", es, en, ...o });
export const press = (es: Text, en: Text, o: More<"press">): LessonStep => ({ do: "press", es, en, ...o });
export const play = (es: Text, en: Text, staff: Example, o: More<"play"> = {}): LessonStep => ({ do: "play", es, en, staff, ...o });
export const ask = (es: Text, en: Text, options: [string, string][], o: More<"ask"> = {}): LessonStep => ({ do: "ask", es, en, options, ...o });
export const drill = (es: Text, en: Text, type: string, level: 1 | 2 | 3, n = 5): LessonStep => ({ do: "drill", es, en, type, level, n });
export const free = (es: Text, en: Text, notes: number, o: More<"free"> = {}): LessonStep => ({ do: "free", es, en, notes, ...o });
export const lesson = (id: string, kind: LessonKind, es: string, en: string, ...steps: LessonStep[]): Lesson => ({ id, kind, es, en, steps });
