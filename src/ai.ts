/** Work asked of a model. It goes on when the player leaves the screen: an answer already paid for is never lost. */
import { useSyncExternalStore } from "react";
import { STUDY_COLLECTION, AI_COLLECTION, type Language, type Progress } from "../shared/api";
import { isLoopbackUrl, PROVIDERS, type AiSettings, type ModelChoice } from "../shared/ai/config";
import type { ComposeRequest, DrillType, Retry, Step, TutorRequest } from "../shared/ai/music";
import { SKILLS, type CoachInput, type Profile } from "./engine/coach";
import type { Analysis } from "./engine/difficulty";
import { Engraver } from "./engine/score";
import type { T } from "./i18n";
import { compose, type At, type Draft, type Stage } from "./music/composer";
import { prepare, readRound, readSession, type CustomDrill } from "./music/custom";
import type { Level } from "./music/exercises";
import type { Shelf } from "./music/library";

export type JobState = { busy: boolean; stage: Stage | null; at?: At; error: string; result: string };
const IDLE: JobState = { busy: false, stage: null, error: "", result: "" };
class Job {
  state = IDLE; private listeners = new Set<() => void>(); private id = "";
  set(p: Partial<JobState>) { this.state = { ...this.state, ...p }; for (const l of this.listeners) l(); }
  on = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  cancel = () => { if (this.id) void window.harmonia.call("aiCancel", { id: this.id }); this.id = ""; this.set(IDLE); };
  clear = () => { if (!this.state.busy) this.set(IDLE); };
  /** Null when it failed or was cancelled; the reason is in `state.error`. */
  async run<R>(work: (id: string, alive: () => boolean) => Promise<R>, key: (r: R) => string): Promise<R | null> {
    if (this.state.busy) return null;
    const id = (this.id = crypto.randomUUID()), alive = () => this.id === id; this.set({ ...IDLE, busy: true, stage: "writing" });
    try { const r = await work(id, alive); if (!alive()) return null; this.id = ""; this.set({ ...IDLE, result: key(r) }); return r; }
    catch (e) { if (alive()) { this.id = ""; this.set({ ...IDLE, error: e instanceof Error ? e.message : String(e) }); } return null; }
  }
}
export const composing = new Job(), tutoring = new Job();
export const useJob = (j: Job) => useSyncExternalStore(j.on, () => j.state);
export const modelName = (c: ModelChoice) => `${PROVIDERS[c.provider].label} · ${c.model}`;
export const failure = (e: string, t: T) => (e === "compose-unusable" ? t("El modelo no ha escrito una partitura que se pueda tocar, ni al corregirla. Prueba otra vez o con un modelo más capaz.", "The model did not write a playable score, even after correcting it. Try again, or use a more capable model.") : e === "tutor-unusable" ? t("El modelo no ha preparado ejercicios válidos. Prueba otra vez o con un modelo más capaz.", "The model did not prepare valid exercises. Try again, or use a more capable model.") : t(e));
/** Favourites ready to use, the ones every selector offers. */
export const favourites = (ai: AiSettings): ModelChoice[] => (Object.entries(ai.profiles) as [ModelChoice["provider"], { models: string[] }][]).flatMap(([provider, p]) => p.models.map((model) => ({ provider, model })));

/** The long piece that was left half written by a failure, to go on from there: what is written has been paid for. */
let left: { key: string; draft: Draft } | null = null;
const same = (r: ComposeRequest, c: ModelChoice) => JSON.stringify([r, c.provider]);
export const halfDone = (r: ComposeRequest, c: ModelChoice | null) => (c && left?.key === same(r, c) && left.draft.done.some(Boolean) ? { done: left.draft.done.filter(Boolean).length, of: left.draft.plan!.parts.length } : null);
export const forgetHalf = () => { left = null; };
/** A model on this computer answers one thing at a time. */
const local = async (c: ModelChoice) => { const { ai } = await window.harmonia.call("settingsGet"), base = ai.profiles[c.provider]?.baseUrl || PROVIDERS[c.provider].baseUrl; return !!base && isLoopbackUrl(base); };
/** Writes a piece, puts it in the library and in its collection, and returns its id. */
export function composePiece(request: ComposeRequest, choice: ModelChoice, setProgress: (p: Progress) => void, collection: string = request.kind === "study" ? STUDY_COLLECTION : AI_COLLECTION) {
  return composing.run(async (id, alive) => {
    const engraver = new Engraver();
    try {
      const key = same(request, choice); if (left?.key !== key) left = { key, draft: { done: [] } }; const mine = left;
      const c = await compose(request, (retry?: Retry, step?: Step) => { if (!alive()) throw new Error("cancelled"); return window.harmonia.call("aiCompose", { id, choice, request, retry, step }); }, (d): Promise<Analysis> => engraver.analyse(d), (stage, at) => alive() && composing.set({ stage, at: at && { ...at, done: mine.draft.done.filter(Boolean).length } }), mine.draft, await local(choice) ? 1 : 4);
      if (left === mine) left = null; if (!alive()) return "";
      const { base: _base, ...asked } = request; void _base;
      const r = await window.harmonia.call("importAdd", { title: c.piece.title, composer: "", analysis: c.analysis, data: c.data, ai: { model: modelName(choice), note: c.piece.description, request: asked, piece: JSON.stringify(c.piece.raw).slice(0, 120000) }, collection });
      setProgress(r.progress); return r.id;
    } finally { engraver.close(); }
  }, (r) => r);
}
/** What the tutor is told: levels, results and titles. No name, no dates, no files. */
export function tutorRequest(o: { language: Language; goal: string; minutes: number; coach: CoachInput; profile: Profile; shelf: Shelf; before?: string[]; only?: DrillType; onlyLevel?: Level }): TutorRequest {
  const { coach, profile, shelf } = o, seen = new Set<string>();
  return {
    language: o.language, goal: o.goal, minutes: o.minutes, only: o.only, onlyLevel: o.onlyLevel, overall: profile.overall, lessons: `${coach.lessonsDone} of ${coach.lessonsTotal}`, before: (o.before ?? []).slice(0, 4).map((x) => x.slice(0, 120)),
    skills: SKILLS.map((s) => ({ skill: s, level: profile[s].level, sure: Math.round(profile[s].confidence * 10) / 10 })),
    exercises: coach.exercises.filter((e) => e.total).slice(0, 40).map((e) => ({ type: e.type, level: e.level, rate: Math.round((100 * e.right) / e.total) })),
    pieces: coach.sessions.filter((s) => !seen.has(s.piece) && seen.add(s.piece)).slice(0, 6).flatMap((s) => { const f = shelf.byVersion.get(s.piece), r = s.result; return f ? [{ title: f.work[o.language === "es" ? "es" : "en"].slice(0, 200), level: f.version.level, mode: r.mode === "wait" ? "guided" : "in time", hands: r.hands.join("+"), speed: Math.round(r.speed * 100), accuracy: Math.round(r.accuracy), rhythm: r.rhythm === null ? null : Math.round(r.rhythm), techniques: f.version.techniques, weakBars: r.bars.filter((b) => b.total && b.hit / b.total < 0.75).length }] : []; }),
  };
}
export function prepareSession(request: TutorRequest, choice: ModelChoice, setProgress: (p: Progress) => void) {
  return tutoring.run(async (id, alive) => {
    const session = await prepare((retry) => window.harmonia.call("aiTutor", { id, choice, request, retry }), readSession); if (!alive()) return 0;
    const r = await window.harmonia.call("tutorAdd", { model: modelName(choice), goal: request.goal, session }); setProgress(r.progress); return r.id;
  }, String);
}
export const prepareRound = (request: TutorRequest & { only: DrillType; onlyLevel: Level }, choice: ModelChoice): Promise<CustomDrill | null> =>
  tutoring.run((id) => prepare((retry) => window.harmonia.call("aiTutor", { id, choice, request, retry }), (a) => readRound(a, request.only, request.onlyLevel)), () => "round");
