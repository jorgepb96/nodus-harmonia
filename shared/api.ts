/** Everything the window can ask of the main process. */
import type { UpdatePreferences, UpdateStatus } from "./updates";
import type { AnnouncementRefreshResult, AnnouncementsState } from "./announcements";
import type { PracticeResult } from "../src/engine/practice";
import type { Attempt } from "../src/engine/path";
import type { SightEntry } from "../src/engine/sight";
import type { Analysis } from "../src/engine/difficulty";
import { DEFAULT_AI, type AiSettings, type AiStatus, type ApiProvider, type ModelChoice, type ProviderModel } from "./ai/config";
import type { ComposeRequest, Retry, Step, TutorRequest } from "./ai/music";
import type { ModelInfo } from "./ai/reasoning";
import type { CustomSession } from "../src/music/custom";
import type { Review } from "./review";
import type { Annotation, NewAnnotation } from "./annotations";
import type { Performance } from "./performances";
import type { Face, People, Person } from "./profiles";

export type Language = "es" | "en" | "fr" | "pt";
export type SoundOutput = "computer" | "piano" | "both";
export interface Settings {
  language: Language; theme: "system" | "light" | "dark"; /** Scores follow the theme, or stay on white paper. */ paper: "theme" | "white";
  goalMinutes: number; /** Days a week at the piano; the others are rests. */ weekDays: number; /** How the theory is studied: next to the piano course, on its own, or before touching the piano. */ theory: "with" | "apart" | "only"; onboarded: boolean; experience: "none" | "some" | "good"; /** What the level test found: the level, and the lesson to begin with. Empty when it was not taken. */ placed: { level: number; lesson: string; at: number };
  notes: "names" | "letters"; showNames: boolean; /** Where the finger numbers are shown. */ fingers: "off" | "keys" | "score"; view: "score" | "falling" | "both"; /** Lines that go down the page, or one that goes on to the right. */ scroll: "vertical" | "horizontal"; scoreSize: number; keyboardRange: "full" | "fit"; /** Keys on the player's own piano; 0 until they say. */ piano: 0 | 49 | 61 | 73 | 76 | 88; /** Scores they want as they were written, even if some keys are missing. */ asWritten: string[];
  output: SoundOutput; /** Saved since the keyboard became what sounds at first. */ outputSet?: boolean; echoKeys: boolean;
  volumes: { performance: number; accompaniment: number; metronome: number; voice: number }; /** The lessons are read aloud, in the languages that have a voice. */ voice: boolean; /** On iPhone and iPad, with a piano on a cable: where the voice comes out. */ voiceOut: "device" | "piano"; /** The voice cheers them on and helps while they play. */ cheer: boolean; /** How fast it reads: 1 is as recorded. */ voiceRate: number;
  countIn: boolean; /** Goes on by itself after an exercise without a single slip. */ autoNext: boolean; latencyMs: number;
  mic: { on: boolean; device: string; sensitivity: number; headphones: boolean };
  midi: { input: string; inputName: string; output: string; outputName: string; inChannel: number; outChannel: number; /** What the keys of that piano send, when it is not their own number. */ fix: { name: string; keys: Record<string, number> } };
  /** Order of the sections on a phone; the first three are in the bar. Empty while it has not been changed. */ sections: string[];
  seenVersion: string; /** Monday of the last weekly summary put away. */ seenWeek: string;
  ai: AiSettings;
}
export const DEFAULT_SETTINGS: Settings = {
  language: "en", theme: "system", paper: "theme", goalMinutes: 15, weekDays: 5, theory: "with", onboarded: false, experience: "none", placed: { level: 0, lesson: "", at: 0 },
  notes: "letters", showNames: true, fingers: "keys", view: "score", scroll: "vertical", scoreSize: 45, keyboardRange: "full", piano: 0, asWritten: [],
  output: "piano", echoKeys: true, volumes: { performance: 0.85, accompaniment: 0.7, metronome: 0.6, voice: 0.9 }, voice: true, voiceOut: "device", cheer: true, voiceRate: 1,
  countIn: true, autoNext: false, latencyMs: 0,
  mic: { on: false, device: "", sensitivity: 0.5, headphones: false },
  midi: { input: "", inputName: "", output: "", outputName: "", inChannel: 0, outChannel: 1, fix: { name: "", keys: {} } },
  sections: [], seenVersion: "", seenWeek: "",
  ai: DEFAULT_AI,
};
export interface PieceState { piece: string; favourite: boolean; best: number; stars: number; plays: number; seconds: number; last: number; speed: number; bar: number }
export interface Session { id: number; piece: string; at: number; result: PracticeResult }
/** One pass, without its bars: enough to look back over five weeks. */
export interface LogEntry { piece: string; at: number; accuracy: number; stars: number; speed: number; mode: "wait" | "tempo"; hands: string; whole: boolean }
/** The level of each skill at the end of a day. */
export interface LevelDay { day: string; levels: Record<string, number> }
/** A whole pass as it was played; `notes` goes start, key, force, length, one after another. */
export interface Take { at: number; accuracy: number; speed: number; mode: "wait" | "tempo"; hands: ("R" | "L")[]; stars: number; notes: number[] }
export interface Takes { first: Take | null; last: Take | null }
/** `stars` is 0, and `at` too, when it was known from before. */
export interface LessonState { id: string; at: number; stars: number }
export interface ExerciseStat { type: string; level: number; right: number; total: number; best: number; rounds: number; last: number }
export interface ImportedPiece { id: string; title: string; composer: string; added: number; analysis: Analysis; license: string; source: string; pack: string; format: "mxl" | "musicxml"; ai?: Generated }
/** How a piece of the AI composer came to be. `piece` is the model's own answer, to ask for changes. */
export interface Generated { model: string; note: string; request: ComposeRequest; piece: string }
/** `pieces` are works of the library or scores of the player, the newest first. */
export interface Collection { id: string; name: string; at: number; pieces: string[] }
export interface TutorSession { id: number; at: number; model: string; goal: string; session: CustomSession; done: (number | null)[]; study: string }
/** Collections the app fills by itself; they exist from the first piece on. */
export const AI_COLLECTION = "ai", STUDY_COLLECTION = "studies";
export interface Progress {
  pieces: PieceState[]; lessons: LessonState[]; /** Topics of the theory already read. */ theory: { id: string; at: number }[]; exercises: ExerciseStat[]; imports: ImportedPiece[];
  days: { day: string; seconds: number }[]; achievements: { id: string; at: number }[]; recent: Session[]; collections: Collection[]; tutor: TutorSession[]; reviews: Review[]; log: LogEntry[]; levels: LevelDay[]; notes: Annotation[];
}
export interface SyncPeer { device: string; name: string; /** Last time their data were joined; 0, never. */ at: number; /** Awake and on the line right now; only the computer knows. */ near?: boolean }
/** The computer waits to be found and the phone looks for it; a browser can do neither. */
export interface SyncState { role: "host" | "guest" | "none"; on: boolean; name: string; peers: SyncPeer[]; open: boolean; /** Where this computer can be reached, to write it by hand on the phone. */ address?: string; asking: { name: string; code: string } | null; found: { id: string; name: string }[]; busy: boolean; error: string; /** Just linked and with no namesake there: which of them is the person here? Nothing is joined until they say. */ who?: { name: string; people: Face[] } }
export interface AppInfo { version: string; platform: string; arch: string; electron: string; chrome: string; userData: string; tests: boolean }
export interface ImportInput { title: string; composer: string; analysis: Analysis; data: Uint8Array; license?: string; source?: string; pack?: string; ai?: Generated; collection?: string }

/** The recogniser of printed scores: fetched once, if the player wants it. */
export interface ReaderState { ready: boolean; busy: boolean; done: number; total: number; error: string }

export interface Commands {
  appInfo: { in: void; out: AppInfo };
  profiles: { in: void; out: People };
  /** Without an id, somebody new. */
  profileSave: { in: Pick<Person, "name" | "icon" | "colour"> & { id?: string }; out: { id: string; people: People } };
  /** The window starts again with the data of that person. */
  profileUse: { in: { id: string }; out: People };
  profileRemove: { in: { id: string }; out: People };
  syncStatus: { in: void; out: SyncState }; /** Looks for others, or lets itself be found. */ syncOpen: { in: { open: boolean }; out: SyncState }; syncJoin: { in: { id: string }; out: SyncState };
  /** Whether the figures on both screens are the same. */ syncAnswer: { in: { ok: boolean }; out: SyncState }; syncForget: { in: { device: string }; out: SyncState }; /** Who one is on the computer just linked; null, nobody there. */ syncWho: { in: { id: string | null }; out: SyncState }; syncNow: { in: void; out: SyncState };
  settingsGet: { in: void; out: Settings };
  settingsSet: { in: Partial<Settings>; out: Settings };
  progress: { in: void; out: Progress };
  sessionAdd: { in: { piece: string; result: PracticeResult; notes?: number[] }; out: Progress };
  /** The first whole pass of a piece and the latest one. */
  takesOf: { in: { piece: string }; out: Takes };
  /** Pencil marks on a score. With an id, that one is changed. */
  noteSave: { in: NewAnnotation; out: { id: string; progress: Progress } };
  noteRemove: { in: { id: string }; out: Progress };
  performanceAdd: { in: Pick<Performance, "piece" | "kind" | "facts"> & { notes: number[] }; out: Performance[] };
  /** The newest first. */
  performancesOf: { in: { piece: string }; out: Performance[] };
  performanceRead: { in: { id: string }; out: number[] };
  performanceRemove: { in: { id: string }; out: Performance[] };
  /** Hands a file to the player, who says where it goes. Null when they think better of it. */
  fileSave: { in: { name: string; data: Uint8Array }; out: string | null };
  levelsSet: { in: { levels: Record<string, number> }; out: Progress };
  pathOf: { in: { piece: string }; out: Attempt[] };
  sightLog: { in: void; out: SightEntry[] };
  sessionsOf: { in: { piece: string }; out: Session[] };
  pieceSet: { in: { piece: string; favourite?: boolean; speed?: number; bar?: number }; out: Progress };
  lessonDone: { in: { id: string; stars: number }; out: Progress };
  /** The lessons one knew already: those of the list and no others. The ones done in the app are left alone. */
  theoryRead: { in: { id: string; done: boolean }; out: Progress };
  lessonsKnown: { in: { ids: string[] }; out: Progress };
  exerciseDone: { in: { type: string; level: number; right: number; total: number }; out: Progress };
  activityAdd: { in: { seconds: number }; out: { day: string; seconds: number } };
  importAdd: { in: ImportInput; out: { id: string; duplicate: boolean; progress: Progress } };
  importRead: { in: { id: string }; out: Uint8Array };
  importRemove: { in: { id: string }; out: Progress };
  collectionSave: { in: { id?: string; name: string }; out: { id: string; progress: Progress } };
  collectionRemove: { in: { id: string }; out: Progress };
  collectionPut: { in: { id: string; piece: string; on: boolean }; out: Progress };
  tutorAdd: { in: { model: string; goal: string; session: CustomSession }; out: { id: number; progress: Progress } };
  tutorSet: { in: { id: number; drill?: number; right?: number; study?: string }; out: Progress };
  tutorRemove: { in: { id: number }; out: Progress };
  /** Asks the system for the microphone, the first time. */
  micAccess: { in: void; out: boolean };
  aiStatus: { in: void; out: AiStatus };
  aiKey: { in: { provider: ApiProvider; key: string }; out: AiStatus };
  /** Asks the provider whether it accepts the saved key; null when there is no telling. */
  aiKeyWorks: { in: { provider: ApiProvider }; out: boolean | null };
  aiModels: { in: { provider: ApiProvider }; out: ProviderModel[] };
  aiModelInfo: { in: ModelChoice; out: ModelInfo };
  aiCompose: { in: { id: string; choice: ModelChoice; request: ComposeRequest; retry?: Retry; step?: Step }; out: string };
  aiTutor: { in: { id: string; choice: ModelChoice; request: TutorRequest; retry?: Retry }; out: string };
  aiCancel: { in: { id: string }; out: void };
  readerStatus: { in: void; out: ReaderState };
  readerGet: { in: void; out: ReaderState };
  readerCancel: { in: void; out: ReaderState };
  readerRemove: { in: void; out: ReaderState };
  /** Kinds of photograph that only the system can open, turned into PNG. */
  photoDecode: { in: { name: string; data: Uint8Array }; out: Uint8Array };
  chooseFiles: { in: { kind: "scores" | "pack" }; out: { name: string; data: Uint8Array }[] };
  backupExport: { in: void; out: string | null };
  backupRestore: { in: void; out: boolean };
  progressReset: { in: void; out: Progress };
  openExternalLink: { in: { url: string }; out: void };
  updateStatus: { in: void; out: UpdateStatus };
  updateConfigure: { in: UpdatePreferences; out: UpdateStatus };
  updateCheck: { in: void; out: UpdateStatus };
  updateDownload: { in: void; out: UpdateStatus };
  updateInstall: { in: void; out: UpdateStatus };
  announcementsList: { in: void; out: AnnouncementsState };
  announcementsMarkRead: { in: { id: string }; out: AnnouncementsState };
  announcementsClear: { in: void; out: AnnouncementsState };
  announcementsConfigure: { in: { enabled: boolean }; out: AnnouncementsState };
  announcementsRefresh: { in: void; out: AnnouncementsState & { refresh: AnnouncementRefreshResult } };
}
export type Command = keyof Commands;
export interface HarmoniaApi {
  call<K extends Command>(command: K, ...args: Commands[K]["in"] extends void ? [] : [Commands[K]["in"]]): Promise<Commands[K]["out"]>;
  onChange(listener: (scope: "updates" | "announcements" | "data" | "reader" | "sync") => void): () => void;
}
declare global { interface Window { harmonia: HarmoniaApi } }
