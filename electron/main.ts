import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, nativeTheme, net, protocol, safeStorage, session, shell, systemPreferences } from "electron";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { Store, dayOf } from "./store";
import { Updates, type NativeUpdater } from "./updates";
import { PORTED_EN } from "../src/i18nPorted";
import { Announcements } from "./announcements";
import { updatePreferencesSchema } from "../shared/updates";
import { firstLanguage, LANGUAGE_CODES, say } from "../shared/i18n";
import type { Command, Commands, ImportInput, Language } from "../shared/api";
import { NOTE_LENGTH } from "../shared/annotations";
import type { StarCount } from "../shared/stars";
import { ScoreReader } from "./reader";
import { ApiProviders } from "./ai/providers";
import { Secrets } from "./ai/secrets";
import { Profiles } from "./profiles";
import { Sync } from "./sync";
import { faceOf, PROFILE_COLOURS, PROFILE_PICTURES, roomOf } from "../shared/profiles";
import { PROVIDERS, type ApiProvider } from "../shared/ai/config";
import { composePrompt, DRILL_TYPES, FOCUS, IMPOSSIBLE, METERS, MOODS, ROLES, ROUND_SCHEMA, schemaOf, SESSION_SCHEMA, SPEEDS, STYLES, TONICS, tutorPrompt, type ComposeRequest, type Step, type TutorRequest } from "../shared/ai/music";

const DEV = process.env.HARMONIA_DEV_URL, TESTS = process.env.HARMONIA_E2E === "1";
if (process.env.HARMONIA_USER_DATA) app.setPath("userData", process.env.HARMONIA_USER_DATA);
// Shared memory lets the score reader use several cores: only our own pages are ever loaded. Windows only reaches Bluetooth MIDI pianos through its newer MIDI service.
app.commandLine.appendSwitch("enable-features", process.platform === "win32" ? "SharedArrayBuffer,MidiManagerWinrt" : "SharedArrayBuffer");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
protocol.registerSchemesAsPrivileged([{ scheme: "harmonia", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
const ORIGIN = DEV ?? "harmonia://app", ROOT = path.join(__dirname, "..", "dist");
let win: BrowserWindow | null = null, store: Store, updates: Updates, notices: Announcements, ai: ApiProviders, reader: ScoreReader, profiles: Profiles, sync: Sync;

const LINKS = new Set(["github.com", "paypal.me", "www.paypal.com", "ko-fi.com", "www.reddit.com", "reddit.com", "www.youtube.com", "youtube.com", "x.com",
  "commons.wikimedia.org", "creativecommons.org", "musescore.com", "zenodo.org", "archive.org", "www.verovio.org", "www.gnu.org"]);
async function openLink(url: string) {
  const u = new URL(url);
  const published = notices.list().announcements.some((a) => a.url === u.toString());
  if (u.protocol !== "https:" || (!LINKS.has(u.hostname) && !published)) throw new Error("Enlace no permitido.");
  if (TESTS) { fs.appendFileSync(path.join(app.getPath("userData"), "opened-links.txt"), u.toString() + "\n"); return; }
  await shell.openExternal(u.toString());
}
const translate = (lang: Language, es: string) => (PORTED_EN[es] ? say(lang, es, PORTED_EN[es]) : es);
const speak = (es: string, en: string) => say(store.settings().language, es, en);
const changed = (scope: "updates" | "announcements" | "data" | "reader" | "sync") => { if (win && !win.isDestroyed()) win.webContents.send("harmonia:changed", scope); };

const id = z.string().min(1).max(120), pct = z.number().min(0).max(100).nullable(), count = z.number().int().min(0).max(1e6);
const hands = z.array(z.enum(["R", "L"])).min(1).max(2);
const result = z.object({
  mode: z.enum(["wait", "tempo"]), hands, speed: z.number().min(0.1).max(3), from: count, to: count, total: count, hit: count, missed: count, wrong: count,
  accuracy: z.number().min(0).max(100), rhythm: pct, dynamics: pct, pedal: pct, pedalState: z.enum(["judged", "unused", "silent", "guided", "few", "none"]).optional(), goodMs: z.number().min(0).max(1000).optional(), length: pct.optional(), joined: pct.optional(), short: pct.optional(), alone: z.boolean().optional(), sight: z.object({ week: z.string().regex(/^\d{4}-W\d{2}$/), n: z.number().int().min(1).max(3), level: z.number().min(1).max(10) }).optional(), score: z.number().min(0).max(100), stars: z.number().min(0).max(5).multipleOf(0.5).transform((n) => n as StarCount), whole: z.boolean().optional(),
  span: z.object({ from: count, to: count }).optional(), biasMs: z.number(), bars: z.array(z.object({ written: count, hit: count, total: count, wrong: count, offMs: z.number(), off: count.optional() })).max(5000), seconds: z.number().min(0).max(86400),
});
const played = z.array(z.number().int().min(0).max(1e8)).max(80000).refine((n) => n.length % 4 === 0);
const vol = z.number().min(0).max(1);
/* AI: keys stay here, encrypted; the window only ever learns whether there is one. */
const provider = z.enum(Object.keys(PROVIDERS) as [ApiProvider, ...ApiProvider[]]), modelId = z.string().min(1).max(200);
const choice = z.object({ provider, model: modelId, reasoning: z.string().regex(/^[\w-]{1,24}$/).optional() });
const aiSettings = z.object({ wanted: z.boolean().default(true), remoteEnabled: z.boolean(), profiles: z.partialRecord(provider, z.object({ baseUrl: z.string().max(400), models: z.array(modelId).max(200) })), composer: choice.nullable(), tutor: choice.nullable() });
const compose = z.object({
  language: z.enum(LANGUAGE_CODES), kind: z.enum(["piece", "study"]), idea: z.string().max(2000), level: z.number().int().min(1).max(IMPOSSIBLE), hands: z.enum(["both", "R", "L"]), seconds: z.number().min(10).max(360),
  tempo: z.enum(SPEEDS), meter: z.enum(METERS), tonic: z.enum(["auto", ...TONICS]), mode: z.enum(["auto", "major", "minor"]), styles: z.array(z.enum(STYLES)).max(STYLES.length), mood: z.enum(MOODS), focus: z.enum(FOCUS),
  passage: z.string().max(6000).optional(), base: z.string().max(120000).optional(), change: z.enum(["easier", "harder", "other"]).optional(),
});
const tutor = z.object({
  language: z.enum(LANGUAGE_CODES), goal: z.string().max(1000), minutes: z.number().min(5).max(60), only: z.enum(DRILL_TYPES).optional(), onlyLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(), overall: z.number(), lessons: z.string().max(40),
  skills: z.array(z.object({ skill: z.string().max(20), level: z.number(), sure: z.number() })).max(20), exercises: z.array(z.object({ type: z.string().max(20), level: z.number(), rate: z.number() })).max(60),
  pieces: z.array(z.object({ title: z.string().max(300), level: z.number(), mode: z.string().max(20), hands: z.string().max(10), speed: z.number(), accuracy: z.number(), rhythm: z.number().nullable(), techniques: z.array(z.string().max(20)).max(12), weakBars: z.number() })).max(12), before: z.array(z.string().max(120)).max(10),
});
const bar = z.object({ right: z.string().max(2000), left: z.string().max(2000) }), written = z.array(bar).max(40), figure = z.number().int().min(1).max(300);
const step = z.discriminatedUnion("kind", [z.object({ kind: z.literal("plan") }), z.object({ kind: z.literal("part"), index: z.number().int().min(0).max(15), done: z.array(written).max(16), plan: z.object({ title: z.string().max(200), description: z.string().max(600), pedal: z.boolean(), motif: written,
  parts: z.array(z.object({ name: z.string().max(80), role: z.enum(ROLES), bars: figure, returns: z.number().int().min(0).max(16), exact: z.boolean(), repeat: z.boolean(), tonic: z.enum(TONICS), mode: z.enum(["major", "minor"]), beats: figure, unit: figure, bpm: figure, character: z.string().max(600) })).min(1).max(16) }) })]).optional();
const retry = z.object({ answer: z.string().max(60000), problems: z.array(z.string().max(400)).max(30) }).optional(), asking = new Map<string, Set<AbortController>>();
const aiState = () => ai.keyStatus();
async function askAi(id: string, model: z.infer<typeof choice>, text: { system: string; prompt: string }, schema: { name: string; schema: object }) {
  const s = store.settings().ai, stop = new AbortController(), all = asking.get(id) ?? new Set<AbortController>(); all.add(stop); asking.set(id, all); // The parts of a long piece are asked for at once.
  try { return await ai.complete({ choice: model, profiles: s.profiles, remoteEnabled: s.remoteEnabled, ...text, schema }, stop.signal); } finally { all.delete(stop); if (!all.size) asking.delete(id); }
}
const settings = z.object({
  language: z.enum(LANGUAGE_CODES), theme: z.enum(["system", "light", "dark"]), paper: z.enum(["theme", "white"]), goalMinutes: z.number().int().min(5).max(180), weekDays: z.number().int().min(3).max(7), theory: z.enum(["with", "apart", "only"]), onboarded: z.boolean(), experience: z.enum(["none", "some", "good"]), placed: z.object({ level: z.number().min(0).max(10), lesson: z.string().max(60), at: z.number().min(0) }),
  notes: z.enum(["names", "letters"]), showNames: z.boolean(), fingers: z.enum(["off", "keys", "score"]), view: z.enum(["score", "falling", "both"]), scroll: z.enum(["vertical", "horizontal"]), scoreSize: z.number().min(25).max(90), keyboardRange: z.enum(["full", "fit"]), piano: z.union([z.literal(0), z.literal(49), z.literal(61), z.literal(73), z.literal(76), z.literal(88)]), asWritten: z.array(z.string().max(80)).max(5000),
  output: z.enum(["computer", "piano", "both"]), echoKeys: z.boolean(), volumes: z.object({ performance: vol, accompaniment: vol, metronome: vol, voice: vol }), voice: z.boolean(), voiceOut: z.enum(["device", "piano"]), cheer: z.boolean(), voiceRate: z.number().min(0.75).max(1.5),
  countIn: z.boolean(), autoNext: z.boolean(), latencyMs: z.number().min(-200).max(400),
  mic: z.object({ on: z.boolean(), device: z.string().max(400), sensitivity: z.number().min(0).max(1), headphones: z.boolean() }),
  midi: z.object({ input: z.string().max(400), inputName: z.string().max(400), output: z.string().max(400), outputName: z.string().max(400), inChannel: z.number().int().min(0).max(16), outChannel: z.number().int().min(1).max(16), fix: z.object({ name: z.string().max(400), keys: z.record(z.string().regex(/^\d{1,2}:\d{1,3}$/), z.number().int().min(0).max(127)) }) }),
  sections: z.array(z.string().max(20)).max(20), seenVersion: z.string().max(40), seenWeek: z.string().max(10), ai: aiSettings,
}).partial().strict();
const analysis = z.object({ notes: count, seconds: z.number(), level: z.number().min(1).max(IMPOSSIBLE), print: z.string().max(200) }).passthrough();
const none = z.undefined().or(z.null()).transform(() => undefined);
type Handler<K extends Command> = { schema: z.ZodType; run: (input: Commands[K]["in"]) => Commands[K]["out"] | Promise<Commands[K]["out"]> };

const readerState = () => { const s = reader.state(); return { ...s, error: s.error && translate(store.settings().language, /^[A-ZÁÉ][^:]+\.$/.test(s.error) && PORTED_EN[s.error] ? s.error : "No se ha podido descargar el lector de partituras.") }; };
const slug = (id: string) => profiles.person(id).name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").toLowerCase();
const approved = new Set<string>();
/** Each profile has its own keys, and what was authorised for one is not for another. */
function openAi(id: string) {
  approved.clear();
  return new ApiProviders(new Secrets(profiles.secrets(id), {
    available: () => safeStorage.isEncryptionAvailable() && (process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text"),
    encrypt: (key) => safeStorage.encryptString(key), decrypt: (data) => safeStorage.decryptString(data),
  }), fetch, async (name, base) => {
    const entry = `${name}|${base}`; if (approved.has(entry) || TESTS) return true; if (!win) return false;
    const r = await dialog.showMessageBox(win, { type: "question", title: speak("Autorizar destino de la clave", "Authorise where the key goes"), message: `${PROVIDERS[name].label}: ${base}`,
      detail: speak("Este destino no es el oficial del proveedor. Se le enviará la clave guardada. Autorízalo solo si reconoces el servidor. Vale hasta que cierres la aplicación.", "This is not the provider’s official address. The saved key will be sent to it. Authorise it only if you recognise the server. It lasts until you close the app."),
      buttons: [speak("Cancelar", "Cancel"), speak("Autorizar destino", "Authorise")], defaultId: 0, cancelId: 0 });
    if (r.response === 1 && profiles.active === id) approved.add(entry); return r.response === 1 && profiles.active === id;
  }, speak);
}
/** The new data are opened before the old ones are let go: if they cannot be, nothing changes. */
function openProfile(id: string) {
  profiles.person(id); if (id === profiles.active) return profiles.state();
  const fresh = !fs.existsSync(profiles.data(id)), room = roomOf(store.settings()), next = new Store(profiles.data(id));
  try { if (fresh) next.setSettings(room); next.settings(); next.progress(); profiles.use(id); } catch (e) { next.close(); throw e; }
  for (const all of asking.values()) for (const a of all) a.abort(); asking.clear();
  void sync.invite(false); store.close(); store = next; ai = openAi(id); nativeTheme.themeSource = store.settings().theme; menu();
  setImmediate(() => { if (win && !win.isDestroyed()) win.webContents.reload(); });
  return profiles.state();
}
/** A copy goes to the bin, so that a mistake can be undone; the keys are deleted for good. */
async function removeProfile(id: string) {
  const who = profiles.person(id); if (id === profiles.active) throw new Error("Cambia a otro perfil antes de borrar este.");
  if (fs.existsSync(profiles.data(id))) {
    const copy = path.join(app.getPath("userData"), "backups", `nodus-harmonia-${slug(id) || who.id}-${dayOf(Date.now())}-${Date.now()}.harmonia-backup`), old = new Store(profiles.data(id));
    try { old.backup(copy); } finally { old.close(); }
    // Where there is no bin, the copy stays with the other backups.
    if (!TESTS) await shell.trashItem(copy).catch(() => {});
  }
  sync.dropProfile(id); return profiles.remove(id);
}
const handlers: { [K in Command]: Handler<K> } = {
  appInfo: { schema: none, run: () => ({ version: app.getVersion(), platform: process.platform, arch: process.arch, electron: process.versions.electron, chrome: process.versions.chrome, userData: app.getPath("userData"), tests: TESTS }) },
  profiles: { schema: none, run: () => profiles.state() },
  profileSave: { schema: z.object({ id: id.optional(), name: z.string().trim().min(1).max(40), icon: z.enum(PROFILE_PICTURES), colour: z.enum(PROFILE_COLOURS) }), run: (x) => { const r = profiles.save(x); if (!x.id) sync.people(); return r; } },
  profileUse: { schema: z.object({ id }), run: (x) => openProfile(x.id) },
  syncStatus: { schema: none, run: () => sync.state() }, syncOpen: { schema: z.object({ open: z.boolean() }), run: (x) => sync.invite(x.open) }, syncJoin: { schema: z.object({ id }), run: () => sync.state() },
  syncAnswer: { schema: z.object({ ok: z.boolean() }), run: (x) => sync.answer(x.ok) }, syncForget: { schema: z.object({ device: id }), run: (x) => sync.forget(x.device) }, syncWho: { schema: z.object({ id: id.nullable() }), run: () => sync.state() }, syncNow: { schema: none, run: () => sync.now() },
  profileRemove: { schema: z.object({ id }), run: (x) => removeProfile(x.id) },
  settingsGet: { schema: none, run: () => store.settings() },
  settingsSet: { schema: settings, run: (s) => { const next = store.setSettings(s); nativeTheme.themeSource = next.theme; if (s.language) menu(); return next; } },
  progress: { schema: none, run: () => store.progress() },
  sessionAdd: { schema: z.object({ piece: id, result, notes: played.optional() }), run: (x) => store.addSession(x.piece, x.result, x.notes) },
  takesOf: { schema: z.object({ piece: id }), run: (x) => store.takesOf(x.piece) },
  noteSave: { schema: z.object({ id: id.optional(), piece: id, kind: z.enum(["hard", "text", "passage", "finger"]), from: count, to: count, text: z.string().trim().min(1).max(NOTE_LENGTH).optional(), note: z.string().max(60).optional(), finger: z.number().int().min(1).max(5).optional() }).refine((x) => x.from <= x.to), run: (x) => store.noteSave(x) },
  noteRemove: { schema: z.object({ id }), run: (x) => store.noteRemove(x.id) },
  performanceAdd: { schema: z.object({ piece: id, kind: z.enum(["free", "stage", "jam"]), notes: played, facts: z.object({ seconds: z.number().min(0).max(86400), notes: count, accuracy: z.number().min(0).max(100).optional(), bpm: z.number().min(0).max(2000).optional(), jam: z.object({ id: z.string().max(60), pc: z.number().int().min(0).max(11), bpm: z.number().min(20).max(400), part: z.string().max(20), at: z.number() }).optional() }) }), run: (x) => store.performanceAdd(x) },
  performancesOf: { schema: z.object({ piece: id }), run: (x) => store.performancesOf(x.piece) },
  performanceRead: { schema: z.object({ id }), run: (x) => store.performanceRead(x.id) },
  performanceRemove: { schema: z.object({ id }), run: (x) => store.performanceRemove(x.id) },
  fileSave: {
    schema: z.object({ name: z.string().min(1).max(200), data: z.instanceof(Uint8Array).refine((b) => b.length > 0 && b.length <= 200e6) }),
    run: async ({ name, data }) => {
      const base = path.basename(name), ext = /\.(pdf|mid)$/i.exec(base)?.[1].toLowerCase(); if (!ext) throw new Error("Ese tipo de archivo no se puede guardar.");
      const file = TESTS && process.env.HARMONIA_E2E_SAVE ? path.join(process.env.HARMONIA_E2E_SAVE, base) : (await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath("documents"), base), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] })).filePath;
      if (!file) return null; fs.writeFileSync(file, data); return file;
    },
  },
  levelsSet: { schema: z.object({ levels: z.record(z.string().max(20), z.number().min(0).max(10)) }), run: (x) => store.levelsSet(x.levels) },
  pathOf: { schema: z.object({ piece: id }), run: (x) => store.pathOf(x.piece) },
  sightLog: { schema: none, run: () => store.sightLog() },
  sessionsOf: { schema: z.object({ piece: id }), run: (x) => store.sessionsOf(x.piece) },
  pieceSet: { schema: z.object({ piece: id, favourite: z.boolean().optional(), speed: z.number().min(0.1).max(3).optional(), bar: count.optional() }), run: (x) => store.setPiece(x) },
  lessonDone: { schema: z.object({ id, stars: z.number().int().min(1).max(5) }), run: (x) => store.lessonDone(x.id, x.stars) },
  theoryRead: { schema: z.object({ id, done: z.boolean() }), run: (x) => store.theoryRead(x.id, x.done) },
  lessonsKnown: { schema: z.object({ ids: z.array(id).max(1000) }), run: (x) => store.lessonsKnown(x.ids) },
  exerciseDone: { schema: z.object({ type: id, level: z.number().int().min(1).max(3), right: count, total: count }).refine((x) => x.right <= x.total), run: (x) => store.exerciseDone(x.type, x.level, x.right, x.total) },
  activityAdd: { schema: z.object({ seconds: z.number().min(0).max(600) }), run: (x) => store.addActivity(x.seconds) },
  importAdd: {
    schema: z.object({ title: z.string().min(1).max(300), composer: z.string().max(300), analysis, data: z.instanceof(Uint8Array).refine((b) => b.length > 0 && b.length <= 25e6), license: z.string().max(300).optional(), source: z.string().max(600).optional(), pack: z.string().max(200).optional(),
      ai: z.object({ model: z.string().max(260), note: z.string().max(600), request: compose, piece: z.string().max(120000) }).optional(), collection: id.optional() }),
    run: (x) => store.importAdd(x as ImportInput),
  },
  importRead: { schema: z.object({ id }), run: (x) => store.importRead(x.id) },
  importRemove: { schema: z.object({ id }), run: (x) => store.importRemove(x.id) },
  collectionSave: { schema: z.object({ id: id.optional(), name: z.string().trim().min(1).max(80) }), run: (x) => store.collectionSave(x.name, x.id) },
  collectionRemove: { schema: z.object({ id }), run: (x) => store.collectionRemove(x.id) },
  collectionPut: { schema: z.object({ id, piece: id, on: z.boolean() }), run: (x) => store.collectionPut(x.id, x.piece, x.on) },
  tutorAdd: { schema: z.object({ model: z.string().max(260), goal: z.string().max(1000), session: z.object({ title: z.string().max(200), drills: z.array(z.object({ questions: z.array(z.any()).max(20) }).passthrough()).min(1).max(6) }).passthrough() }), run: (x) => store.tutorAdd(x) },
  tutorSet: { schema: z.object({ id: count, drill: count.optional(), right: count.optional(), study: z.string().max(120).optional() }), run: (x) => store.tutorSet(x) },
  tutorRemove: { schema: z.object({ id: count }), run: (x) => store.tutorRemove(x.id) },
  micAccess: { schema: none, run: async () => TESTS || process.platform !== "darwin" || systemPreferences.askForMediaAccess("microphone") },
  aiStatus: { schema: none, run: aiState },
  aiKey: { schema: z.object({ provider, key: z.string().max(600) }), run: (x) => { ai.secrets.set(x.provider, x.key); return aiState(); } },
  aiKeyWorks: { schema: z.object({ provider }), run: (x) => { const s = store.settings().ai; return ai.keyWorks(x.provider, s.profiles, s.remoteEnabled); } },
  aiModels: { schema: z.object({ provider }), run: (x) => { const s = store.settings().ai; return ai.list(x.provider, s.profiles, s.remoteEnabled, AbortSignal.timeout(60_000)); } },
  aiModelInfo: { schema: choice, run: (x) => { const s = store.settings().ai; return ai.info(x, s.profiles, s.remoteEnabled, AbortSignal.timeout(40_000)); } },
  aiCompose: { schema: z.object({ id, choice, request: compose, retry, step }), run: (x) => askAi(x.id, x.choice, composePrompt(x.request as ComposeRequest, x.retry, x.step as Step | undefined), schemaOf(x.step as Step | undefined)) },
  aiTutor: { schema: z.object({ id, choice, request: tutor, retry }), run: (x) => askAi(x.id, x.choice, tutorPrompt(x.request as TutorRequest, x.retry), x.request.only ? ROUND_SCHEMA : SESSION_SCHEMA) },
  aiCancel: { schema: z.object({ id }), run: (x) => { for (const a of asking.get(x.id) ?? []) a.abort(); } },
  readerStatus: { schema: none, run: () => readerState() },
  readerGet: { schema: none, run: () => { reader.get(); return readerState(); } },
  readerCancel: { schema: none, run: () => { reader.cancel(); return readerState(); } },
  readerRemove: { schema: none, run: () => { reader.remove(); return readerState(); } },
  photoDecode: { schema: z.object({ name: z.string().max(300), data: z.instanceof(Uint8Array).refine((b) => b.length > 0 && b.length <= 100e6) }), run: async (x) => {
    const dir = fs.mkdtempSync(path.join(app.getPath("temp"), "harmonia-")), file = path.join(dir, `photo${/\.(heic|heif|tiff?)$/i.exec(x.name)?.[0].toLowerCase() ?? ".jpg"}`);
    try { fs.writeFileSync(file, x.data);
      // macOS opens them with its own converter; elsewhere the system makes a large thumbnail, or a plain icon when it cannot.
      if (process.platform === "darwin") { const out = path.join(dir, "photo.png"); await promisify(execFile)("/usr/bin/sips", ["-s", "format", "png", "-Z", "3400", file, "--out", out], { timeout: 60_000 }); return new Uint8Array(fs.readFileSync(out)); }
      const im = await nativeImage.createThumbnailFromPath(file, { width: 2800, height: 2800 }); if (im.isEmpty() || im.getSize().width === im.getSize().height) throw new Error("photo"); return new Uint8Array(im.toPNG()); } catch { throw new Error("photo"); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  } },
  chooseFiles: {
    schema: z.object({ kind: z.enum(["scores", "pack"]) }),
    run: async ({ kind }) => {
      const files = TESTS && process.env.HARMONIA_E2E_FILES ? JSON.parse(fs.readFileSync(process.env.HARMONIA_E2E_FILES, "utf8")) as string[]
        : (await dialog.showOpenDialog(win!, {
            properties: ["openFile", "multiSelections"],
            filters: [kind === "pack" ? { name: speak("Paquete de repertorio", "Repertoire pack"), extensions: ["harmonia-pack", "zip"] } : { name: speak("Partituras", "Scores"), extensions: ["mxl", "musicxml", "xml", "mid", "midi", "pdf", "png", "jpg", "jpeg", "webp", "heic", "heif", "tif", "tiff", "bmp"] }],
          })).filePaths;
      return files.slice(0, 200).map((f) => {
        if (fs.statSync(f).size > (kind === "pack" ? 200e6 : /\.(pdf|png|jpe?g|webp|hei[cf]|tiff?|bmp)$/i.test(f) ? 100e6 : 25e6)) throw new Error(translate(store.settings().language, "El archivo es demasiado grande.") + " " + path.basename(f));
        return { name: path.basename(f), data: new Uint8Array(fs.readFileSync(f)) };
      });
    },
  },
  backupExport: {
    schema: none,
    run: async () => {
      const who = slug(profiles.active), name = `nodus-harmonia-${who ? `${who}-` : ""}${dayOf(Date.now())}.harmonia-backup`;
      const file = TESTS && process.env.HARMONIA_E2E_BACKUP ? process.env.HARMONIA_E2E_BACKUP : (await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath("documents"), name) })).filePath;
      return file ? store.backup(file) : null;
    },
  },
  backupRestore: {
    schema: none,
    run: async () => {
      const file = TESTS && process.env.HARMONIA_E2E_BACKUP ? process.env.HARMONIA_E2E_BACKUP : (await dialog.showOpenDialog(win!, { properties: ["openFile"], filters: [{ name: "Nodus Harmonia", extensions: ["harmonia-backup"] }] })).filePaths[0];
      if (!file) return false;
      store.restore(file); nativeTheme.themeSource = store.settings().theme; menu(); changed("data");
      return true;
    },
  },
  progressReset: { schema: none, run: () => { sync.dropProfile(profiles.active); return store.reset(); } },
  openExternalLink: { schema: z.object({ url: z.string().max(600) }), run: (x) => openLink(x.url) },
  updateStatus: { schema: none, run: () => updates.status() },
  updateConfigure: { schema: updatePreferencesSchema, run: async (p) => { await updates.configure(p); return updates.status(); } },
  updateCheck: { schema: none, run: () => updates.check() },
  updateDownload: { schema: none, run: async () => { await updates.download(); return updates.status(); } },
  updateInstall: { schema: none, run: async () => { await updates.install(); return updates.status(); } },
  announcementsList: { schema: none, run: () => notices.list() },
  announcementsMarkRead: { schema: z.object({ id }), run: (x) => notices.markRead(x.id) },
  announcementsClear: { schema: none, run: () => notices.clear() },
  announcementsConfigure: { schema: z.object({ enabled: z.boolean() }), run: (x) => notices.configure(x.enabled) },
  announcementsRefresh: { schema: none, run: async () => { const refresh = await notices.refresh("manual"); return { ...notices.list(), refresh }; } },
};

// A window belongs to the profile it was opened with. What it still says after a change is not written in somebody else's data.
ipcMain.on("harmonia:profile", (event) => { event.returnValue = profiles.active; });
/** What changes the data that a linked phone or tablet also has. */
const PLAYED = new Set<Command>(["settingsSet", "sessionAdd", "levelsSet", "pieceSet", "lessonDone", "theoryRead", "lessonsKnown", "exerciseDone", "importAdd", "importRemove", "collectionSave", "collectionRemove", "collectionPut", "tutorAdd", "tutorSet", "tutorRemove", "noteSave", "noteRemove", "performanceAdd", "performanceRemove"]);
ipcMain.handle("harmonia:call", async (event, command: unknown, input: unknown, from: unknown) => {
  if (!event.senderFrame || !event.senderFrame.url.startsWith(ORIGIN)) throw new Error("Origen no permitido.");
  if (typeof command !== "string" || !Object.hasOwn(handlers, command)) throw new Error("Orden desconocida.");
  if (from !== profiles.active) throw new Error("harmonia:other-profile");
  const h = handlers[command as Command] as Handler<Command>, parsed = h.schema.safeParse(input);
  if (!parsed.success) throw new Error(`Datos no válidos (${command}): ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
  const out = await h.run(parsed.data as never); if (PLAYED.has(command as Command)) sync.later(); return out;
});

function menu() {
  const mac = process.platform === "darwin";
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: "appMenu" as const }] : [{ label: speak("Archivo", "File"), submenu: [{ role: "quit" as const, label: speak("Salir", "Quit") }] }]),
    { role: "editMenu", label: speak("Edición", "Edit") },
    { label: speak("Ver", "View"), submenu: [{ role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }, ...(DEV ? [{ role: "toggleDevTools" as const }, { role: "reload" as const }] : [])] },
    { role: "windowMenu", label: speak("Ventana", "Window") },
  ]));
}
function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 380, minHeight: 560, show: false, title: "Nodus Harmonia",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0A0A0A" : "#FAFAFA",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default", trafficLightPosition: { x: 15, y: 15 },
    icon: process.platform === "darwin" ? undefined : path.join(app.isPackaged ? process.resourcesPath : path.join(__dirname, "..", "build"), app.isPackaged ? "icons/icon.png" : "icon.png"),
    // Music goes on when the window is behind another one.
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false },
  });
  win.once("ready-to-show", () => { if (TESTS && process.env.HARMONIA_E2E_HIDDEN === "1") win?.showInactive(); else win?.show(); });
  win.on("closed", () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { void openLink(url).catch(() => {}); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(ORIGIN)) e.preventDefault(); });
  void win.loadURL(DEV ?? "harmonia://app/index.html");
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  void app.whenReady().then(async () => {
    const userData = app.getPath("userData");
    protocol.handle("harmonia", (request) => {
      const u = new URL(request.url), model = /^\/reader\/(encoder|decoder)\.onnx$/.exec(u.pathname)?.[1], file = model ? reader.file(model) : path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
      if (u.host !== "app" || !(model || file === ROOT || file.startsWith(ROOT + path.sep))) return new Response("", { status: 404 });
      return net.fetch(pathToFileURL(file).toString()).catch(() => new Response("", { status: 404 }));
    });
    const ours = (url: string) => url.startsWith(ORIGIN);
    // Electron asks for "midiSysex" even when the page only wants plain MIDI: without it no piano connects.
    const ALLOWED = ["fullscreen", "midi", "midiSysex", "clipboard-sanitized-write"];
    session.defaultSession.setPermissionRequestHandler((wc, permission, ok, d) => ok(ours(wc.getURL()) && (ALLOWED.includes(permission) || (permission === "media" && (d as { mediaTypes?: string[] }).mediaTypes?.every((x) => x === "audio") === true))));
    session.defaultSession.setPermissionCheckHandler((_wc, permission, origin, d) => ours(origin) && (ALLOWED.includes(permission as string) || (permission === "media" && d.mediaType === "audio")));
    profiles = new Profiles(userData);
    // If the data of the last one cannot be opened, the others must still be able to play.
    let trouble: unknown; const order = [profiles.active, ...profiles.state().list.map((p) => p.id)];
    for (const who of new Set(order)) try { store = new Store(profiles.data(who)); if (who !== profiles.active) profiles.use(who); break; } catch (e) { trouble ??= e; }
    if (trouble) { const e = trouble; dialog.showErrorBox("Nodus Harmonia", translate(firstLanguage(app.getLocale()), e instanceof Error ? e.message : String(e))); if (!store) { app.quit(); return; } }
    nativeTheme.themeSource = store.settings().theme;
    const mod = await import("electron-updater"), autoUpdater = mod.default?.autoUpdater ?? mod.autoUpdater;
    updates = new Updates(autoUpdater as unknown as NativeUpdater, {
      userData, version: app.getVersion(), packaged: app.isPackaged, disabled: process.env.HARMONIA_DISABLE_UPDATES === "1" || (process.platform === "linux" && !process.env.APPIMAGE),
      platform: process.platform, arch: process.arch, changed: () => changed("updates"),
      prepare: async () => {
        const dir = path.join(userData, "backups");
        store.backup(path.join(dir, `before-update-${app.getVersion()}-${Date.now()}.${profiles.active}.harmonia-backup`));
        // The rest too: the new version may change their data when they open it.
        for (const p of profiles.state().list) if (p.id !== profiles.active && fs.existsSync(profiles.data(p.id))) { const s = new Store(profiles.data(p.id)); try { s.backup(path.join(dir, `before-update-${app.getVersion()}-${Date.now()}.${p.id}.harmonia-backup`)); } finally { s.close(); } }
        const whose = (f: string) => /\.(p-[0-9a-f-]+|main)\.harmonia-backup$/.exec(f)?.[1] ?? "", copies = fs.readdirSync(dir).filter((f) => f.startsWith("before-update-"));
        for (const w of new Set(copies.map(whose))) for (const old of copies.filter((f) => whose(f) === w).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(5)) fs.rmSync(old);
      },
      finish: async (success) => { if (success) win?.webContents.send("harmonia:closing"); },
      canInstall: async () => {
        if (process.platform === "darwin" && app.isPackaged && !app.isInApplicationsFolder() && !TESTS) throw new Error("Mueve Nodus Harmonia a la carpeta Aplicaciones para poder actualizarla.");
      },
    });
    notices = new Announcements({ userData, version: app.getVersion(), fetch: net.fetch as unknown as typeof fetch, changed: () => changed("announcements"), url: TESTS ? process.env.HARMONIA_ANNOUNCEMENTS_URL : undefined, disabled: process.env.HARMONIA_DISABLE_ANNOUNCEMENTS === "1" });
    reader = new ScoreReader({ dir: path.join(userData, "reader"), fetch: net.fetch as unknown as typeof fetch, changed: () => changed("reader"), base: TESTS ? process.env.HARMONIA_READER_URL : undefined });
    ai = openAi(profiles.active);
    sync = new Sync({
      file: path.join(userData, "sync.json"), name: os.hostname().replace(/\.(local|lan|home)$/i, "").replace(/-/g, " ").trim().slice(0, 40) || "Nodus Harmonia", changed: () => changed("sync"), profile: () => profiles.active, quiet: TESTS && process.env.HARMONIA_E2E_BEACON !== "1",
      lock: TESTS ? { available: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() } : { available: () => safeStorage.isEncryptionAvailable() && (process.platform !== "linux" || safeStorage.getSelectedStorageBackend() !== "basic_text"), encrypt: (s) => safeStorage.encryptString(s), decrypt: (b) => safeStorage.decryptString(b) },
      data: (who, f) => { if (who === profiles.active) { const r = f(store); changed("data"); return r; } const fresh = !fs.existsSync(profiles.data(who)), s = new Store(profiles.data(who)); try { if (fresh) s.setSettings(roomOf(store.settings())); return f(s); } finally { s.close(); } },
      people: () => profiles.state().list.map(faceOf), welcome: (p) => { if (profiles.welcome(p)) changed("data"); }, adopt: (p) => { if (p.name && !profiles.person(p.id).name) { profiles.save(p); changed("data"); } },
    });
    menu(); createWindow(); updates.start(); notices.start();
    app.on("activate", () => { if (!win) createWindow(); });
  });
  app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
  app.on("will-quit", () => { for (const all of asking.values()) for (const a of all) a.abort(); reader?.cancel(); sync?.close(); updates?.close(); notices?.close(); try { store?.close(); } catch { /* already closed */ } });
}
