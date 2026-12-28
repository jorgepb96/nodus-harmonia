/**
 * The teacher: works out the player's level skill by skill from everything
 * they play and answer, and decides what comes next. Pure functions over the
 * saved progress, so the plan is always explained by the data.
 */
import { hardDue, type Annotation } from "../../shared/annotations.ts";
import { MAX_STARS } from "../../shared/stars.ts";
import type { Hand } from "./model.ts";
import type { PracticeResult } from "./practice.ts";
import type { Technique } from "./difficulty.ts";
import { inTime, RHYTHM_TO_PASS } from "./tolerance.ts";

export const SKILLS = ["reading", "rhythm", "right", "left", "together", "chords", "speed", "ear", "theory"] as const;
export type Skill = (typeof SKILLS)[number];
export interface SkillLevel { level: number; confidence: number }
export type Profile = Record<Skill, SkillLevel> & { overall: number };

export interface PieceFacts { id: string; level: number; levelR: number; levelL: number; hands: number; techniques: Technique[]; seconds: number }
export interface CoachInput {
  experience: "none" | "some" | "good";
  sessions: { piece: string; at: number; result: PracticeResult }[]; // newest first
  exercises: { type: string; level: number; right: number; total: number; best: number; rounds: number; last: number }[];
  lessonsDone: number; lessonsTotal: number;
  /** Level found by the test at the start, and how far into the course one is counting from where it said to begin. */
  placed?: number; reached?: number;
  piece: (id: string) => PieceFacts | undefined;
}
/** Which skill each exercise trains. */
export const EXERCISE_SKILL: Record<string, Skill> = {
  find: "reading", name: "reading", treble: "reading", bass: "reading", value: "rhythm", rhythm: "rhythm",
  high: "ear", interval: "ear", quality: "ear", dict: "ear", scale: "theory", chord: "chords",
};
const START = { none: 1, some: 2.6, good: 4.6 };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Level that a performance shows: the piece's own, moved by how well and how fast it went. */
export function shownLevel(level: number, r: PracticeResult): number {
  const speed = r.mode === "wait" ? 0.6 : clamp(r.speed, 0.4, 1.2);
  const good = (r.accuracy - 85) / 15; // 1 at 100 %, 0 at 85 %, −1 at 70 %
  // Right notes with no beat show less than they seem to.
  const loose = r.mode === "tempo" && !inTime(r, RHYTHM_TO_PASS) ? (RHYTHM_TO_PASS - (r.rhythm ?? 0)) / 70 : 0;
  return clamp(level * (0.55 + 0.45 * speed) + (r.mode === "wait" ? 0.35 : 0.9) * clamp(good - loose, -2.5, 1), 0.8, 10);
}

export function profileOf(x: CoachInput): Profile {
  // A test says more than an answer to "have you played before?".
  const start = x.placed ? 3 : 1.5, reached = x.reached ?? x.lessonsDone;
  const acc = Object.fromEntries(SKILLS.map((s) => [s, { sum: (x.placed || START[x.experience]) * start, w: start, n: 0 }])) as Record<Skill, { sum: number; w: number; n: number }>;
  const put = (s: Skill, level: number, w: number) => { acc[s].sum += level * w; acc[s].w += w; acc[s].n += w; };
  x.sessions.slice(0, 60).forEach((s, i) => {
    const p = x.piece(s.piece);
    if (!p || s.result.total < 6) return;
    const age = 0.94 ** i, size = Math.min(1, s.result.total / 60), w = age * size, both = s.result.hands.length > 1 && p.hands > 1;
    const lv = shownLevel(both ? p.level : s.result.hands[0] === "L" ? p.levelL || p.level : p.levelR || p.level, s.result);
    if (both) put("together", lv, w); else put(s.result.hands[0] === "L" ? "left" : "right", lv, w);
    if (both) { put("right", Math.min(lv, p.levelR + 1), w * 0.5); put("left", Math.min(lv, p.levelL + 1), w * 0.5); }
    put("reading", lv, w * 0.4);
    if (s.result.rhythm !== null) put("rhythm", clamp(lv + (s.result.rhythm - 78) / 18, 0.8, 10), w * 0.8);
    if (p.techniques.includes("chords")) put("chords", lv, w * 0.6);
    if (p.techniques.includes("fast") && s.result.mode === "tempo") put("speed", lv, w);
  });
  for (const e of x.exercises) {
    const s = EXERCISE_SKILL[e.type];
    if (!s || !e.total) continue;
    const rate = e.right / e.total;
    put(s, clamp((e.level - 1) * 2.4 + 1 + (rate - 0.6) * 4.5, 0.8, 8.5), Math.min(3, 0.5 * e.rounds));
  }
  if (x.lessonsDone) { const lv = 1 + 8.5 * (reached / x.lessonsTotal) ** 0.7; put("theory", lv, 1 + x.lessonsDone / 8); put("reading", lv, 0.5 + x.lessonsDone / 20); }
  const out = Object.fromEntries(SKILLS.map((s) => [s, { level: Math.round((10 * acc[s].sum) / acc[s].w) / 10, confidence: clamp(acc[s].n / 4, 0, 1) }])) as Record<Skill, SkillLevel>;
  const hands = [out.right, out.left, out.together, out.reading, out.rhythm], w = hands.map((h) => 0.25 + h.confidence);
  const overall = hands.reduce((s, h, i) => s + h.level * w[i], 0) / w.reduce((s, y) => s + y, 0);
  return { ...out, overall: Math.round(overall * 10) / 10 };
}

/** The two skills furthest behind, only among those with some evidence. */
export function weakest(p: Profile): Skill[] {
  return SKILLS.filter((s) => p[s].confidence > 0.12 && p[s].level < p.overall + 0.4).sort((a, b) => p[a].level - p[b].level).slice(0, 2);
}

/** Pieces for right now: one step in reach, a few comfortable ones, one to aim for. */
export function pickPieces<T extends PieceFacts & { rank: number }>(all: T[], p: Profile, played: Map<string, number>, n = 6): T[] {
  const target = p.overall, weak = new Set(weakest(p));
  const fit = (x: T) => {
    const lv = p.together.confidence < 0.15 && target < 2.6 && x.hands > 1 ? x.level + 0.8 : x.level, d = lv - (target + 0.35);
    let s = -Math.abs(d) * (d > 0 ? 1.7 : 1) + x.rank * 1.5;
    if (weak.has("left") && x.levelL >= x.levelR) s += 0.4;
    if (weak.has("chords") && x.techniques.includes("chords")) s += 0.3;
    if (weak.has("speed") && x.techniques.includes("scales")) s += 0.3;
    const stars = played.get(x.id);
    return stars === MAX_STARS ? s - 4 : stars !== undefined ? s + 0.35 : s;
  };
  return all.map((x) => ({ x, s: fit(x) })).sort((a, b) => b.s - a.s).slice(0, n).map((y) => y.x);
}

/** Exercise level that keeps answers between roughly 70 % and 90 % right. */
export function exerciseLevel(type: string, x: CoachInput["exercises"], p: Profile): 1 | 2 | 3 {
  const mine = x.filter((e) => e.type === type && e.total >= 8).sort((a, b) => b.level - a.level)[0];
  if (!mine) return p[EXERCISE_SKILL[type]]?.level > 5.5 ? 2 : 1;
  const rate = mine.right / mine.total;
  return clamp(rate >= 0.86 || mine.best === 100 ? mine.level + 1 : rate < 0.55 ? mine.level - 1 : mine.level, 1, 3) as 1 | 2 | 3;
}

/** How to begin a piece, given its difficulty for this player. */
export function startFor(p: Profile, x: PieceFacts, before?: PracticeResult): { mode: "listen" | "wait" | "tempo"; hands: Hand[]; speed: number } {
  if (before) {
    const both: Hand[] = x.hands > 1 ? ["R", "L"] : before.hands;
    if (before.mode === "wait") return before.accuracy >= 90 ? { mode: "tempo", hands: before.hands, speed: 0.7 } : { mode: "wait", hands: before.hands, speed: before.speed };
    const steady = inTime(before, RHYTHM_TO_PASS);
    if (steady && before.accuracy >= 92 && before.speed >= 0.85 && before.hands.length < x.hands) return { mode: "wait", hands: both, speed: 0.7 };
    const speed = before.accuracy >= 92 && steady ? before.speed + 0.1 : before.accuracy < 72 ? before.speed - 0.15 : before.speed;
    return { mode: "tempo", hands: before.hands, speed: clamp(Math.round(speed * 20) / 20, 0.4, 1) };
  }
  const gap = x.level - p.overall;
  if (gap <= -1.5) return { mode: "tempo", hands: x.hands > 1 ? ["R", "L"] : ["R"], speed: 0.9 };
  if (gap <= 0.3) return { mode: "wait", hands: x.hands > 1 && p.together.level >= 2 ? ["R", "L"] : ["R"], speed: 0.8 };
  return { mode: "wait", hands: ["R"], speed: 0.6 };
}

/**
 * Live tempo: after each stretch of a few bars the speed moves with the
 * player's own accuracy, never by more than one small step.
 */
export function adaptSpeed(speed: number, recent: { hit: number; total: number; wrong: number; /** Of those, how many came off the beat. */ off?: number }, target = 1): number {
  if (recent.total < 6) return speed;
  const good = recent.hit / (recent.total + recent.wrong * 0.75);
  const next = good >= 0.95 && (recent.off ?? 0) > recent.total * 0.4 ? speed : good >= 0.95 ? speed + 0.05 : good < 0.6 ? speed - 0.1 : good < 0.75 ? speed - 0.05 : speed;
  return clamp(Math.round(next * 100) / 100, 0.4, target);
}

/** A few bars that went wrong another day, with what they were played with. Written bars, inclusive. */
export interface Trouble { piece: string; from: number; to: number; hands: Hand[]; mode: "wait" | "tempo"; speed: number; /** The player marked them. */ marked?: boolean }
/** Bars marked with the pencil whose turn has come: what somebody says is hard goes before what the app works out. */
export function hardTrouble(notes: Annotation[], sessions: CoachInput["sessions"], dayStart: number, known: (id: string) => boolean = () => true): Trouble | undefined {
  const x = hardDue(notes, sessions, dayStart + 864e5 - 1, known); if (!x) return undefined;
  const { piece, from, to } = x.note, last = sessions.find((s) => s.piece === piece && s.result.bars.some((b) => b.written === from))?.result, still = x.good === 0;
  return { piece, from, to, hands: still || !last ? ["R", "L"] : last.hands, mode: still || !last ? "wait" : last.mode, speed: still || !last || last.mode === "wait" ? 1 : last.speed, marked: true };
}
/** What slipped before today and has not gone well since: the memory of a passage settles between one day and the next. */
export function troubleOf(sessions: CoachInput["sessions"], dayStart: number, known: (id: string) => boolean = () => true): Trouble | undefined {
  const seen = new Map<string, Hand[][]>(), old = sessions.filter((s) => s.at < dayStart && s.at > dayStart - 14 * 864e5 && !s.piece.startsWith("st.") && known(s.piece));
  for (const s of old) {
    const r = s.result, bad = r.bars.filter((b) => {
      // A later pass with the same hands, or with both, has the last word on that bar.
      const k = `${s.piece}|${b.written}`, l = seen.get(k) ?? [], told = l.some((h) => r.hands.every((x) => h.includes(x)));
      seen.set(k, [...l, r.hands]);
      return !told && b.total > 0 && (b.hit - b.wrong * 0.5) / b.total < 0.8;
    });
    if (!bad.length) continue;
    const rate = (b: (typeof bad)[number]) => (b.hit - b.wrong * 0.5) / b.total, worst = bad.reduce((a, b) => (rate(b) < rate(a) ? b : a)).written, is = new Set(bad.map((b) => b.written)), all = new Set(r.bars.map((b) => b.written));
    let from = worst, to = worst;
    while (to - from < 3 && is.has(to + 1)) to++;
    while (to - from < 3 && is.has(from - 1)) from--;
    // One bar alone is practised with the one that leads into it.
    if (from === to) { if (all.has(from - 1)) from--; else if (all.has(to + 1)) to++; }
    return { piece: s.piece, from, to, hands: r.hands, mode: r.mode, speed: r.mode === "wait" ? r.speed : clamp(Math.round((r.speed - 0.1) * 20) / 20, 0.5, 1) };
  }
  return undefined;
}

export type PlanItem =
  | ({ kind: "passage"; minutes: number } & Trouble)
  | { kind: "keep"; piece: string; minutes: number }
  | { kind: "lesson"; minutes: number }
  | { kind: "review"; piece: string; minutes: number }
  | { kind: "piece"; piece: string; minutes: number }
  | { kind: "study"; piece: string; minutes: number }
  | { kind: "exercise"; type: string; level: 1 | 2 | 3; skill: Skill; minutes: number };
/** After how many lessons each kind of exercise makes sense: nobody is asked for what the course has not taught. */
export const TAUGHT: Record<string, number> = { high: 0, find: 13, name: 13, value: 30, rhythm: 30, treble: 67, bass: 81, scale: 129, interval: 142, dict: 142, quality: 149, chord: 149 };
/** The course has shown the five fingers by then. */
export const WARM_UP = 27;
/** Today's session: something new, the weakest skill, the piece in hand. Fills the daily goal. */
export function planToday(x: CoachInput, p: Profile, goalMinutes: number, picks: string[], day: number, study = "", due: { passage?: Trouble; keep?: { piece: string; late: boolean } } = {}): PlanItem[] {
  const out: PlanItem[] = [], weak = weakest(p)[0];
  const warm = study !== "" && (x.experience !== "none" || x.lessonsDone >= WARM_UP);
  if (warm) out.push({ kind: "study", piece: study, minutes: 3 });
  if (x.lessonsDone < x.lessonsTotal) out.push({ kind: "lesson", minutes: 5 });
  // Someone who has never played begins with the keys, not with reading, and with two lessons rather than a piece.
  if (x.experience === "none" && x.lessonsDone < WARM_UP && !x.sessions.length) {
    const type = x.lessonsDone < TAUGHT.find ? "high" : day % 2 ? "name" : "find";
    out.push({ kind: "exercise", type, level: 1, skill: EXERCISE_SKILL[type], minutes: 3 });
    if (due.passage?.marked) out.push({ kind: "passage", minutes: 3, ...due.passage });
    if (x.lessonsDone >= 19 && picks[0]) out.push({ kind: "piece", piece: picks[0], minutes: 5 });
    return out;
  }
  const known = (t: string) => x.experience !== "none" || (x.reached ?? x.lessonsDone) >= TAUGHT[t];
  const of = Object.keys(EXERCISE_SKILL).filter((t) => known(t) && (weak ? EXERCISE_SKILL[t] === weak : ["name", "find", "treble", "rhythm"].includes(t)));
  const pool = of.length ? of : ["treble", "bass", "rhythm", "interval", "name", "high"].filter(known), type = pool[day % pool.length];
  out.push({ kind: "exercise", type, level: exerciseLevel(type, x.exercises, p), skill: EXERCISE_SKILL[type], minutes: 3 });
  const last = x.sessions.find((s) => !s.piece.startsWith("st.") && x.piece(s.piece) && s.result.stars < MAX_STARS);
  // On short days only one of the two comes back: a piece that has waited too long goes first.
  const both = goalMinutes >= 20 || !due.passage || !due.keep, passage = both || !due.keep?.late ? due.passage : undefined, keep = both || due.keep?.late ? due.keep : undefined;
  if (passage) out.push({ kind: "passage", minutes: 3, ...passage });
  if (keep && keep.piece !== last?.piece) out.push({ kind: "keep", piece: keep.piece, minutes: 4 });
  if (last) out.push({ kind: "review", piece: last.piece, minutes: (passage || keep) && goalMinutes < 20 ? 5 : 7 });
  const fresh = picks.find((id) => id !== last?.piece && id !== keep?.piece);
  if (fresh && (!last || goalMinutes >= 20)) out.push({ kind: "piece", piece: fresh, minutes: Math.max(5, goalMinutes - out.reduce((s, i) => s + i.minutes, 0)) });
  return out;
}
