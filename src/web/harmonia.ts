/** The browser edition: what Electron's main process does on the desktop, for a tablet or any computer with a browser. Everything stays in this browser. */
import { Store } from "../../electron/store";
import { dayOf } from "../../shared/streak";
import type { Command, Commands, HarmoniaApi, ReaderState, SyncState } from "../../shared/api";
import { faceOf, FIRST, opened, roomOf, saved, tidy, without, type People } from "../../shared/profiles";
import { version } from "../../package.json";
import { disk, loadSqlite } from "./sqlite";
import { canSync, Guest } from "./guest";

const LIST = "/profiles.json", fileOf = (id: string) => (id === FIRST ? "/harmonia.db" : `/profiles/${id}/harmonia.db`), READS = new Set<Command>(["profiles", "profileSave", "profileUse", "profileRemove", "syncStatus", "syncOpen", "syncJoin", "syncAnswer", "syncForget", "syncWho", "syncNow", "appInfo", "settingsGet", "progress", "sessionsOf", "pathOf", "sightLog", "takesOf", "performancesOf", "performanceRead", "fileSave", "importRead", "aiStatus", "readerStatus", "updateStatus", "announcementsList", "micAccess", "openExternalLink", "chooseFiles", "backupExport"]);
const base = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("nodus-harmonia", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kept = async (db: IDBDatabase, name: string) => new Promise<Uint8Array | undefined>((ok, no) => { const r = db.transaction("files").objectStore("files").get(name); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const keep = (db: IDBDatabase, name: string, data: Uint8Array | null) => new Promise<void>((ok, no) => { const x = db.transaction("files", "readwrite", { durability: "strict" }); if (data) x.objectStore("files").put(data, name); else x.objectStore("files").delete(name); x.oncomplete = () => ok(); x.onabort = x.onerror = () => no(x.error); });
/** Two tabs writing the same file would undo each other's work: only one is let in. */
const alone = () => new Promise<boolean>((ok) => { if (!navigator.locks) return ok(true); void navigator.locks.request("nodus-harmonia", { ifAvailable: true }, (l) => { ok(l !== null); return l ? new Promise<void>(() => {}) : undefined; }); });
const pickFiles = (accept: string, multiple: boolean) => new Promise<File[]>((ok) => { const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = multiple; i.onchange = () => ok([...(i.files ?? [])]); i.addEventListener("cancel", () => ok([])); i.click(); });
const bytes = async (f: File) => new Uint8Array(await f.arrayBuffer());

export async function openInBrowser(): Promise<"ready" | "busy"> {
  if (!(await alone())) return "busy";
  await loadSqlite(); const db = await base(), list = await kept(db, LIST); let people = tidy(list && JSON.parse(new TextDecoder().decode(list)));
  const FILE = fileOf(people.active), before = await kept(db, FILE); if (before) disk.set(FILE, before);
  const write = async (next: People) => { await keep(db, LIST, new TextEncoder().encode(JSON.stringify(next))); people = next; return next; };
  const store = new Store(FILE); let listeners: ((s: "updates" | "announcements" | "data" | "reader" | "sync") => void)[] = [], timer: ReturnType<typeof setTimeout> | undefined, writing = Promise.resolve(), dirty = false;
  void navigator.storage?.persist?.();
  const save = () => { clearTimeout(timer); timer = undefined; if (!dirty) return writing; dirty = false; store.backup("/copy"); const data = disk.get("/copy")!; writing = writing.then(() => keep(db, FILE, data)).catch((e) => { dirty = true; console.error("Harmonia could not save", e); }); return writing; };
  const changed = () => { dirty = true; timer ??= setTimeout(() => void save(), 400); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void save(); }); window.addEventListener("pagehide", () => void save());
  const guest = canSync() ? new Guest({ store, profile: people.active, people: () => people.list.map(faceOf), put: async (p) => { await write(saved(people, p)); listeners.forEach((l) => l("data")); }, changed: () => listeners.forEach((l) => l("sync")), merged: () => { changed(); listeners.forEach((l) => l("data")); },
    read: async () => { const b = await kept(db, "/sync.json"); return b && JSON.parse(new TextDecoder().decode(b)); }, write: (x) => keep(db, "/sync.json", new TextEncoder().encode(JSON.stringify(x))) }) : null, nobody: SyncState = { role: "none", on: false, name: "", peers: [], open: false, asking: null, found: [], busy: false, error: "" };
  await guest?.start().catch((e) => console.error(e));
  const off = (): never => { throw new Error("Esta función solo está en la aplicación de ordenador."); }, reader = (): ReaderState => ({ ready: false, busy: false, done: 0, total: 0, error: "" }), notices = () => ({ enabled: false, announcements: [] }), updates = () => ({ preferences: { automaticChecks: false, beta: false, autoDownload: false }, status: "disabled" as const, currentVersion: version, version: null, progress: null, message: "", checkedAt: null });
  const run: { [K in Command]: (x: Commands[K]["in"]) => Commands[K]["out"] | Promise<Commands[K]["out"]> } = {
    appInfo: () => ({ version, platform: "web", arch: "", electron: "", chrome: "", userData: "", tests: false }), profiles: () => people,
    profileSave: async (x) => { const id = x.id ?? `p-${crypto.randomUUID()}`; return { id, people: await write(saved(people, { ...x, id })) }; },
    profileUse: async ({ id }) => {
      if (id === people.active) return people; if (!people.list.some((p) => p.id === id)) throw new Error("Ese perfil no existe.");
      await save(); if (dirty) throw new Error("No se han podido guardar los datos. No se ha cambiado de perfil.");
      if (!(await kept(db, fileOf(id)))) { const s = new Store("/new"); s.setSettings(roomOf(store.settings())); s.backup("/copy"); s.close(); disk.delete("/new"); await keep(db, fileOf(id), disk.get("/copy")!); }
      const next = await write(opened(people, id, Date.now())); setTimeout(() => location.reload(), 0); return next;
    },
    syncStatus: () => guest?.state() ?? nobody, syncOpen: ({ open }) => guest?.open(open) ?? nobody, syncJoin: ({ id }) => guest?.join(id) ?? nobody, syncAnswer: ({ ok }) => guest?.answer(ok) ?? nobody, syncForget: ({ device }) => guest?.forget(device) ?? nobody, syncWho: ({ id }) => guest?.who(id) ?? nobody, syncNow: () => guest?.now() ?? nobody,
    profileRemove: async ({ id }) => { const next = await write(without(people, id)); await keep(db, fileOf(id), null); return next; },
    settingsGet: () => store.settings(), settingsSet: (s) => store.setSettings(s), progress: () => store.progress(),
    sessionAdd: (x) => store.addSession(x.piece, x.result, x.notes), takesOf: (x) => store.takesOf(x.piece), noteSave: (x) => store.noteSave(x), noteRemove: (x) => store.noteRemove(x.id), performanceAdd: (x) => store.performanceAdd(x), performancesOf: (x) => store.performancesOf(x.piece), performanceRead: (x) => store.performanceRead(x.id), performanceRemove: (x) => store.performanceRemove(x.id), fileSave: (x) => handOver(x.name, x.data),
    levelsSet: (x) => store.levelsSet(x.levels), sessionsOf: (x) => store.sessionsOf(x.piece), pathOf: (x) => store.pathOf(x.piece), sightLog: () => store.sightLog(), pieceSet: (x) => store.setPiece(x), lessonDone: (x) => store.lessonDone(x.id, x.stars), theoryRead: (x) => store.theoryRead(x.id, x.done), lessonsKnown: (x) => store.lessonsKnown(x.ids), exerciseDone: (x) => store.exerciseDone(x.type, x.level, x.right, x.total), activityAdd: (x) => store.addActivity(x.seconds),
    importAdd: (x) => store.importAdd(x), importRead: (x) => store.importRead(x.id), importRemove: (x) => store.importRemove(x.id), collectionSave: (x) => store.collectionSave(x.name, x.id), collectionRemove: (x) => store.collectionRemove(x.id), collectionPut: (x) => store.collectionPut(x.id, x.piece, x.on),
    tutorAdd: (x) => store.tutorAdd(x), tutorSet: (x) => store.tutorSet(x), tutorRemove: (x) => store.tutorRemove(x.id), micAccess: () => true,
    aiStatus: () => ({ encryptionAvailable: false, providers: {} }), aiKey: off, aiKeyWorks: off, aiModels: off, aiModelInfo: off, aiCompose: off, aiTutor: off, aiCancel: () => {}, readerStatus: reader, readerGet: off, readerCancel: reader, readerRemove: reader, photoDecode: off,
    chooseFiles: async ({ kind }) => Promise.all((await pickFiles(kind === "pack" ? ".harmonia-pack,.zip" : ".mxl,.musicxml,.xml,.mid,.midi", true)).slice(0, 200).map(async (f) => { if (f.size > (kind === "pack" ? 200e6 : 25e6)) throw new Error("El archivo es demasiado grande."); return { name: f.name, data: await bytes(f) }; })),
    backupExport: async () => { store.backup("/copy"); const name = `nodus-harmonia-${dayOf(Date.now())}.harmonia-backup`; return handOver(name, disk.get("/copy")!); },
    backupRestore: async () => { const [f] = await pickFiles(".harmonia-backup", false); if (!f) return false; disk.set("/restore", await bytes(f)); try { store.restore("/restore"); } finally { disk.delete("/restore"); disk.delete(`${FILE}.before-restore`); } for (const l of listeners) l("data"); return true; },
    progressReset: async () => { await guest?.leave(); return store.reset(); }, openExternalLink: ({ url }) => { if (new URL(url).protocol !== "https:") throw new Error("Enlace no permitido."); window.open(url, "_blank", "noopener,noreferrer"); },
    updateStatus: updates, updateConfigure: updates, updateCheck: updates, updateDownload: updates, updateInstall: updates, announcementsList: notices, announcementsMarkRead: notices, announcementsClear: notices, announcementsConfigure: notices, announcementsRefresh: off,
  };
  /** On a phone or a tablet the system asks where it goes, and can print it too; a browser downloads it. */
  async function handOver(name: string, data: Uint8Array) { if (guest) return (await guest.give(name, data)) ? name : null; const a = document.createElement("a"), url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/octet-stream" })); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); return name; }
  const api: HarmoniaApi = {
    call: async (command, ...args) => { const out = await run[command](args[0] as never); if (!READS.has(command)) { changed(); if (command !== "activityAdd") guest?.later(); } return out as never; },
    onChange: (l) => { listeners.push(l); return () => { listeners = listeners.filter((x) => x !== l); }; },
  };
  window.harmonia = api;
  if ("serviceWorker" in navigator) void navigator.serviceWorker.register("./sw.js").catch(() => {});
  return "ready";
}
