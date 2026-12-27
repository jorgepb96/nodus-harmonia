import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { type ImportedPiece, DEFAULT_SETTINGS, type AppInfo, type Language, type Progress, type Settings } from "../shared/api";
import type { People } from "../shared/profiles";
import { mic } from "./mic";
import { listen } from "./listen";
import { applySound, bindTyping, hub, synth } from "./audio";
import { LanguageContext, translate } from "./i18n";
import { shelve, Shelf, type Art, type Catalog, type Marks, type Work } from "./music/library";
import { studyFound, type Family } from "./music/studies";
import { exampleFound, setExamples } from "./music/examples";
import type { ComposeRequest } from "../shared/ai/music";
import { dayOf } from "../shared/streak";
import { profileOf, SKILLS, type CoachInput, type Profile } from "./engine/coach";
import type { Stage } from "./music/lesson";
import { LESSON_COUNT, lessonOf } from "./music/course";

export type Route =
  | { at: "home" } | { at: "course"; stage?: Stage; module?: string } | { at: "theory"; topic?: string } | { at: "lesson"; id: string; /** Where one was, on coming back from a piece. */ step?: number; done?: Record<number, boolean> } | { at: "placement" } | { at: "exercises"; type?: string; level?: 1 | 2 | 3 } | { at: "technique"; family?: Family; /** Opened on its own page. */ study?: string } | { at: "progress" }
  | { at: "library"; genre?: string; text?: string; only?: string; collection?: string } | { at: "piece"; work: string; version?: string }
  | { at: "practice"; version: string; from?: number; to?: number; hands?: ("R" | "L")[]; mode?: "listen" | "wait" | "tempo"; speed?: number; loop?: boolean; /** Opened from a lesson, to which it goes back. */ lesson?: boolean; /** Step of the way into the piece. */ path?: string; /** No keys lit, no fingers, no accompaniment. */ alone?: boolean; /** Part of the reading exam of the week. */ sight?: { week: string; n: number; level: number } }
  | { at: "stage"; version: string; /** With the beat and judged, or as one feels it. */ kind?: "tempo" | "free" }
  | { at: "sight" } | { at: "improvise"; id?: string } | { at: "starter"; id: string }
  | { at: "settings"; tab?: string } | { at: "composer"; preset?: Partial<ComposeRequest>; collection?: string } | { at: "tutor"; session?: number };
export interface AppState {
  info: AppInfo; settings: Settings; setSettings: (p: Partial<Settings>) => void;
  progress: Progress; setProgress: (p: Progress) => void; /** Those who share this computer, and who is playing. */ people: People; setPeople: (p: People) => void;
  shelf: Shelf; art: Map<string, Art>; marks: Marks; coach: CoachInput; profile: Profile;
  route: Route; go: (r: Route) => void; back: () => void; /** Changes where one is without adding a step to go back through. */ stay: (r: Route) => void; canBack: boolean;
  notify: (text: string, bad?: boolean) => void; toast: { text: string; bad: boolean; n: number } | null;
  /** Counts time spent playing or learning, not time with the window open. */
  active: () => void;
}
const Ctx = createContext<AppState | null>(null);
export const useApp = () => useContext(Ctx)!;
export const EMPTY: Progress = { pieces: [], lessons: [], theory: [], exercises: [], days: [], imports: [], achievements: [], recent: [], collections: [], tutor: [], reviews: [], log: [], levels: [], notes: [] };

export function AppProvider({ children, loading }: { children: ReactNode; loading: ReactNode }) {
  const [base, setBase] = useState<{ info: AppInfo; works: Work[]; art: Map<string, Art> } | null>(null);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS), [progress, setProgress] = useState<Progress>(EMPTY), [people, setPeople] = useState<People>({ active: "", list: [] });
  const [stack, setStack] = useState<Route[]>([{ at: "home" }]), [toast, setToast] = useState<AppState["toast"]>(null), [failed, setFailed] = useState<string | null>(null);
  const current = useRef(settings);
  const lang: Language = settings.language;
  const notify = useCallback((text: string, bad = false) => setToast((t) => ({ text: translate(current.current.language, text), bad, n: (t?.n ?? 0) + 1 })), []);
  useEffect(() => {
    void (async () => {
      try {
        const get = async (f: string) => { const r = await fetch(new URL(f, document.baseURI)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };
        const [who, info, s, p, catalog, art, made] = await Promise.all([window.harmonia.call("profiles"), window.harmonia.call("appInfo"), window.harmonia.call("settingsGet"), window.harmonia.call("progress"), get("library/catalog.json") as Promise<Catalog>, get("library/art.json") as Promise<Art[]>, (get("library/ai/index.json") as Promise<ImportedPiece[]>).catch(() => [])]); setExamples(made);
        current.current = s; setSettingsState(s); applySound(s); setProgress(p); setPeople(who); setBase({ info, works: catalog.works, art: new Map(art.map((a) => [a.id, a])) });
        void hub.start(s.midi); mic.configure(s.mic);
        void synth.load().catch((e: Error) => notify(translate(s.language, "No se pudo cargar el sonido del piano.", "The piano sound could not be loaded.") + " " + e.message, true));
      } catch (e) { setFailed(e instanceof Error ? e.message : String(e)); }
    })();
    const off = bindTyping(), wake = () => void synth.resume();
    window.addEventListener("pointerdown", wake); window.addEventListener("keydown", wake);
    const change = window.harmonia.onChange((scope) => { if (scope === "data") void Promise.all([window.harmonia.call("settingsGet"), window.harmonia.call("progress"), window.harmonia.call("profiles")]).then(([s, p, who]) => { setPeople(who); current.current = s; setSettingsState(s); applySound(s); hub.configure(s.midi); mic.configure(s.mic); setProgress(p); }); });
    return () => { off(); change(); window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
  }, [notify]);
  const setSettings = useCallback((p: Partial<Settings>) => {
    const next = { ...current.current, ...p };
    current.current = next; setSettingsState(next); applySound(next);
    if (p.midi) hub.configure(next.midi); if (p.mic) mic.configure(next.mic);
    void window.harmonia.call("settingsSet", p).catch((e: Error) => notify(e.message, true));
  }, [notify]);
  useEffect(() => { listen.piano = settings; }, [settings]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    const dark = matchMedia("(prefers-color-scheme: dark)"), set = () => { const v = settings.theme === "system" ? (dark.matches ? "dark" : "light") : settings.theme; document.documentElement.dataset.theme = v; document.documentElement.classList.toggle("dark", v === "dark"); document.documentElement.classList.toggle("dark-paper", v === "dark" && settings.paper !== "white"); };
    set(); dark.addEventListener("change", set); return () => dark.removeEventListener("change", set);
  }, [settings.theme, settings.paper]);
  // Active time is added up here and saved every quarter of a minute.
  const lastActive = useRef(0), pending = useRef(0);
  const active = useCallback(() => { lastActive.current = Date.now(); }, []);
  useEffect(() => {
    const flush = () => { const s = pending.current; if (s < 1) return; pending.current = 0; void window.harmonia.call("activityAdd", { seconds: s }).then((d) => setProgress((p) => ({ ...p, days: [...p.days.filter((x) => x.day !== d.day), d] }))).catch(() => {}); };
    const t = setInterval(() => { if (Date.now() - lastActive.current < 12000) pending.current++; if (pending.current >= 15) flush(); }, 1000);
    for (const e of ["pagehide", "harmonia:leave"]) window.addEventListener(e, flush);
    return () => { clearInterval(t); flush(); for (const e of ["pagehide", "harmonia:leave"]) window.removeEventListener(e, flush); };
  }, []);
  const go = useCallback((r: Route) => setStack((s) => [...s.slice(-30), r]), []), stay = useCallback((r: Route) => setStack((s) => [...s.slice(0, -1), r]), []), back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  useEffect(() => (window as { __router?: (f: typeof go) => void }).__router?.(go), [go]); // Only the tests listen here.
  const shelf = useMemo(() => new Shelf(shelve(base?.works ?? [], progress.imports), (id) => exampleFound(id) ?? studyFound(id)), [base?.works, progress.imports]);
  const marks = useMemo<Marks>(() => ({ favourite: new Set(progress.pieces.filter((p) => p.favourite).map((p) => p.piece)), stars: new Map(progress.pieces.filter((p) => p.plays).map((p) => [p.piece, p.stars])), last: new Map(progress.pieces.map((p) => [p.piece, p.last])), collections: new Map(progress.collections.map((c) => [c.id, new Set(c.pieces)])), mastered: new Set(progress.reviews.map((r) => r.piece)) }), [progress.pieces, progress.collections, progress.reviews]);
  const coach = useMemo<CoachInput>(() => ({ experience: settings.experience, sessions: progress.recent, exercises: progress.exercises, lessonsDone: progress.lessons.length, lessonsTotal: LESSON_COUNT, ...(settings.placed.lesson ? { placed: settings.placed.level, reached: Math.max(progress.lessons.length, (lessonOf(settings.placed.lesson)?.index ?? 0) + progress.lessons.filter((l) => (lessonOf(l.id)?.index ?? 0) >= (lessonOf(settings.placed.lesson)?.index ?? 0)).length) } : {}), piece: shelf.facts }), [settings.experience, settings.placed, progress, shelf]);
  const profile = useMemo(() => profileOf(coach), [coach]);
  // The level of each day is kept, to be able to look back at it.
  useEffect(() => {
    if (!base || !(progress.recent.length || progress.exercises.length || progress.lessons.length)) return;
    const levels: Record<string, number> = { overall: profile.overall }, last = progress.levels.at(-1); for (const k of SKILLS) if (profile[k].confidence > 0.05) levels[k] = profile[k].level;
    if (last && (last.day === dayOf(Date.now()) || progress.recent[0]?.at < Date.now() - 864e5) && JSON.stringify(last.levels) === JSON.stringify(levels)) return;
    const timer = setTimeout(() => void window.harmonia.call("levelsSet", { levels }).then((p) => setProgress((q) => ({ ...q, levels: p.levels }))).catch(() => {}), 600);
    return () => clearTimeout(timer);
  }, [base, profile, progress.levels, progress.recent, progress.exercises.length, progress.lessons.length]);
  if (failed) return <main className="page"><div className="empty" role="alert"><h2>Nodus Harmonia</h2><p>{failed}</p></div></main>;
  if (!base) return <>{loading}</>;
  return (
    <Ctx.Provider value={{ info: base.info, settings, setSettings, progress, setProgress, people, setPeople, shelf, art: base.art, marks, coach, profile, route: stack[stack.length - 1], go, back, stay, canBack: stack.length > 1, notify, toast, active }}>
      <LanguageContext.Provider value={lang}>{children}</LanguageContext.Provider>
    </Ctx.Provider>
  );
}
