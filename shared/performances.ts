/** A performance kept to be heard again: what was played, as it was played. */
export interface PerformanceFacts { seconds: number; notes: number; /** Right notes, out of 100; not for what is made up on the spot. */ accuracy?: number; /** Quarter notes a minute, in the middle of what was played. */ bpm?: number; /** The accompaniment it was played over. */ jam?: { id: string; pc: number; bpm: number; part: string; at: number } }
export interface Performance { id: string; piece: string; at: number; kind: "free" | "stage" | "jam"; facts: PerformanceFacts }
/** Of each piece, only the latest are kept. */
export const KEPT = 20;
