/** The reading exam of each week: three passages never seen, with nothing lit and one chance each. Its level follows how the last one went. */
import type { Hand } from "./model.ts";

export const SIGHT_PARTS = 3, SIGHT_BARS = 8;
export interface SightEntry { piece: string; at: number; score: number; accuracy: number; rhythm: number | null; week: string; n: number; level: number; from: number; to: number }
export interface SightWeek { week: string; level: number; parts: SightEntry[]; mean: number | null }
/** ISO week: it begins on Monday, and the year is that of its Thursday. */
export function weekOf(at: number): string {
  const d = new Date(at), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const year = t.getUTCFullYear(); return `${year}-W${String(Math.ceil(((t.getTime() - Date.UTC(year, 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0")}`;
}
const half = (x: number) => Math.max(1, Math.min(10, Math.round(x * 2) / 2));
/** Newest week first. If the same part was read on two devices, the first one counts: the second time it was no longer new. */
export function weeksOf(log: SightEntry[]): SightWeek[] {
  const by = new Map<string, SightEntry[]>(); for (const e of [...log].sort((a, b) => a.at - b.at)) { const l = by.get(e.week) ?? []; if (!l.some((x) => x.n === e.n)) l.push(e); by.set(e.week, l); }
  return [...by].map(([week, l]) => ({ week, level: l[0].level, parts: l.sort((a, b) => a.n - b.n), mean: l.length >= SIGHT_PARTS ? Math.round(l.reduce((s, x) => s + x.score, 0) / l.length) : null })).sort((a, b) => (a.week < b.week ? 1 : -1));
}
export const stepFor = (mean: number) => (mean >= 92 ? 1 : mean >= 80 ? 0.5 : mean < 60 ? -0.5 : 0);
/** What this week asks. Sight-reading always sits below what one can play after practising it. */
export function sightNow(log: SightEntry[], now: number, reading: number) {
  const weeks = weeksOf(log), week = weekOf(now), mine = weeks.find((w) => w.week === week), last = weeks.find((w) => w.week !== week && w.mean !== null);
  const level = mine?.level ?? half(last ? last.level + stepFor(last.mean!) : Math.min(6, reading - 1));
  return { week, level, parts: mine?.parts ?? [], next: [1, 2, 3].find((n) => !mine?.parts.some((p) => p.n === n)) ?? null, mean: mine?.mean ?? null, weeks };
}
interface Candidate { id: string; work: string; level: number; hands: number; bars: number; rank: number }
export interface SightPart { id: string; from: number; to: number; hands: Hand[]; speed: number }
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** The same passage for the same week and part, until it is played. `seen` are works, since another version of a known tune is not new. */
export function pickSight(all: Candidate[], level: number, seen: Set<string>, week: string, n: number): SightPart | null {
  const want = n % 2 ? Math.floor(level) : Math.ceil(level), fit = (v: Candidate, d: number) => Math.abs(v.level - want) <= d && v.bars >= SIGHT_BARS && !seen.has(v.work);
  let list = all.filter((v) => fit(v, 0)); for (let d = 1; list.length < 4 && d < 10; d++) list = all.filter((v) => fit(v, d)); if (!list.length) return null;
  // Little-known pieces first: nobody reads at sight what they can hum.
  const pool = list.sort((a, b) => a.rank - b.rank || (a.id < b.id ? -1 : 1)).slice(0, Math.max(4, Math.ceil(list.length * 0.7)));
  const h = hash(`${week}.${n}`), v = pool.reduce((a, b) => (hash(`${week}.${n}.${b.id}`) < hash(`${week}.${n}.${a.id}`) ? b : a)), starts = Math.max(1, Math.floor((v.bars - SIGHT_BARS) / 4) + 1), from = 4 * (h % starts);
  return { id: v.id, from, to: from + SIGHT_BARS - 1, hands: v.hands > 1 ? ["R", "L"] : ["R"], speed: level < 3 ? 0.7 : 0.8 };
}
