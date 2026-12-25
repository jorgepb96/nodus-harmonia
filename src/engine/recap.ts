/** What a week at the piano left behind, and what comes closest to the next level. Only from saved data. */
import { GOOD_STARS } from "../../shared/stars.ts";
import type { LevelDay, LogEntry, Progress } from "../../shared/api.ts";
import { dayOf, daysFrom } from "../../shared/streak.ts";
import { SKILLS, type Profile, type Skill } from "./coach.ts";

export interface Recap { minutes: number; days: number; sessions: number; skills: { skill: Skill; from: number; to: number }[]; best: { piece: string; from: number; to: number } | null; mastered: string[] }
export const levelsAt = (all: LevelDay[], day: string) => all.filter((l) => l.day <= day).at(-1);
export function recapOf(p: Pick<Progress, "days" | "log" | "levels" | "reviews">, from: number): Recap {
  const end = new Date(from); end.setDate(end.getDate() + 7); const to = end.getTime(), first = dayOf(from), last = dayOf(to - 432e5), inside = (at: number) => at >= from && at < to;
  const week = daysFrom(p.days, from, 7), log = p.log.filter((s) => inside(s.at));
  const before = new Date(from); before.setDate(before.getDate() - 1);
  // The first week has nothing before it: it starts from its own first day.
  const a = levelsAt(p.levels, dayOf(before.getTime())) ?? p.levels.find((l) => l.day >= first && l.day <= last), b = levelsAt(p.levels, last);
  const skills = a && b ? SKILLS.flatMap((skill) => { const x = a.levels[skill], y = b.levels[skill]; return x !== undefined && y !== undefined && y - x >= 0.1 ? [{ skill, from: x, to: y }] : []; }).sort((x, y) => y.to - y.from - (x.to - x.from)) : [];
  // Like with like: whole passes with the same hands, the first one known against the best of this week.
  const firsts = new Map<string, LogEntry>(), key = (s: LogEntry) => `${s.piece}|${s.hands}|${s.mode}`; let best: Recap["best"] = null;
  for (const s of [...p.log].sort((x, y) => x.at - y.at)) {
    if (!s.whole) continue; const f = firsts.get(key(s)); if (!f) { firsts.set(key(s), s); continue; }
    if (inside(s.at) && s.accuracy - f.accuracy >= 5 && s.speed >= f.speed - 0.05 && (!best || s.accuracy - f.accuracy > best.to - best.from)) best = { piece: s.piece, from: f.accuracy, to: s.accuracy };
  }
  return { minutes: Math.round(week.reduce((s, d) => s + d.seconds, 0) / 60), days: week.filter((d) => d.seconds >= 60).length, sessions: log.length, skills: skills.slice(0, 3), best, mastered: p.reviews.filter((r) => inside(r.since)).map((r) => r.piece) };
}
/** The skills that the overall level is made of. */
const CORE: Skill[] = ["right", "left", "together", "reading", "rhythm"];
export interface NextGoal { level: number; missing: number; share: number; skill: Skill; pieces: number }
export const PIECES_FOR_LEVEL = 3;
export function nextGoal(p: Profile, pieces: { stars: number; level: number }[]): NextGoal | null {
  const level = Math.floor(p.overall) + 1; if (level > 10) return null;
  const known = CORE.filter((k) => p[k].confidence > 0.05), skill = [...(known.length ? known : CORE)].sort((a, b) => p[a].level - p[b].level)[0];
  return { level, missing: Math.round((level - p.overall) * 10) / 10, share: p.overall - level + 1, skill, pieces: Math.min(PIECES_FOR_LEVEL, pieces.filter((x) => x.stars >= GOOD_STARS && x.level >= level).length) };
}
