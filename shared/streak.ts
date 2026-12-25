/** Days in a row, by the calendar of whoever is playing. */
export const dayOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** Midnight of the Monday, `ago` weeks before. */
export function weekStart(ms: number, ago = 0) { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * ago); return d.getTime(); }
/** Days that may go by without playing, from Monday to Sunday. Never more than two: with longer gaps hands forget. */
export const restsOf = (weekDays: number) => Math.max(0, Math.min(2, 7 - weekDays));
/** Days played without a break. The rests of each week do not count as days, but do not break it either. */
export function streakOf(days: Set<string>, now: number, rests = 0) {
  const d = new Date(now); d.setHours(12, 0, 0, 0);
  if (!days.has(dayOf(d.getTime()))) d.setDate(d.getDate() - 1); // Today still counts as open.
  let n = 0; const used = new Map<number, number>();
  for (;; d.setDate(d.getDate() - 1)) {
    if (days.has(dayOf(d.getTime()))) { n++; continue; }
    const w = weekStart(d.getTime()), k = (used.get(w) ?? 0) + 1;
    if (k > rests) return n;
    used.set(w, k);
  }
}
/** Rests left this week, once today is over without playing or not. */
export function restsLeft(days: Set<string>, now: number, rests: number) {
  const today = dayOf(now), d = new Date(weekStart(now)); d.setHours(12); let gone = 0;
  for (; dayOf(d.getTime()) !== today; d.setDate(d.getDate() + 1)) if (!days.has(dayOf(d.getTime()))) gone++;
  return Math.max(0, rests - gone);
}
type Day = { day: string; seconds: number };
/** The last days, oldest first, with the seconds practised on each. */
export function lastDays(days: Day[], n: number, now: number) { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n + 1); return daysFrom(days, d.getTime(), n); }
/** `n` days from the one of `at`. */
export function daysFrom(days: Day[], at: number, n: number) {
  const by = new Map(days.map((d) => [d.day, d.seconds])), d = new Date(at); d.setHours(12, 0, 0, 0);
  return Array.from({ length: n }, () => { const k = dayOf(d.getTime()), r = { day: k, at: d.getTime(), seconds: by.get(k) ?? 0 }; d.setDate(d.getDate() + 1); return r; });
}
/** A day counts from its first minute at the piano. */
export const playedDays = (days: Day[]) => new Set(days.filter((d) => d.seconds >= 60).map((d) => d.day));
