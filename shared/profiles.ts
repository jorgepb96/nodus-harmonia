/** The people who share this installation. Each has a file of data and a folder of keys of their own; here is only who they are. */
import type { Settings } from "./api";
export const PROFILE_ICONS = ["user", "piano", "music", "star", "heart", "cat", "dog", "bird", "rocket", "flower", "leaf", "crown"] as const;
/** Portraits, in place of an icon and its colour. */
export const PROFILE_PORTRAITS = ["jacquet", "martines", "nannerl", "colbran", "szymanowska", "farrenc", "fanny", "clara", "bach", "haydn", "mozart", "beethoven", "schubert", "chopin", "liszt", "tchaikovsky"] as const;
export const PROFILE_PICTURES = [...PROFILE_ICONS, ...PROFILE_PORTRAITS] as const;
export const PROFILE_COLOURS = ["violet", "blue", "teal", "green", "gold", "orange", "red", "pink"] as const;
export type ProfileIcon = (typeof PROFILE_ICONS)[number];
export type ProfilePortrait = (typeof PROFILE_PORTRAITS)[number];
export type ProfilePicture = ProfileIcon | ProfilePortrait;
export const isPortrait = (x: ProfilePicture): x is ProfilePortrait => (PROFILE_PORTRAITS as readonly string[]).includes(x);
export type ProfileColour = (typeof PROFILE_COLOURS)[number];
export interface Person { id: string; /** Empty until the first one is given a name. */ name: string; icon: ProfilePicture; colour: ProfileColour; /** Last opened. */ at: number }
export interface People { active: string; list: Person[] }
/** Whoever was here before there were profiles: their files stay where they always were. */
export const FIRST = "main";
export const MOST_PEOPLE = 30;
export const isProfileId = (id: string) => id === FIRST || /^p-[0-9a-f-]{8,40}$/.test(id);
const person = (x: Partial<Person>): Person => ({ id: String(x.id), name: typeof x.name === "string" ? x.name.slice(0, 40) : "", icon: PROFILE_PICTURES.includes(x.icon!) ? x.icon! : "user", colour: PROFILE_COLOURS.includes(x.colour!) ? x.colour! : "violet", at: Number(x.at) || 0 });
/** What was read from disk, made usable. Without a list, `found` are those who have data: nobody is lost with it. */
export function tidy(x: unknown, found: string[] = []): People {
  const raw = (x && typeof x === "object" ? x : {}) as Partial<People>, list: Person[] = [];
  for (const p of [...(Array.isArray(raw.list) ? raw.list : []), ...(Array.isArray(raw.list) ? [] : found.map((id) => ({ id })))]) if (p && isProfileId(String(p.id)) && !list.some((q) => q.id === p.id)) list.push(person(p));
  if (!list.length) list.push(person({ id: FIRST }));
  return { active: list.some((p) => p.id === raw.active) ? raw.active! : list[0].id, list };
}
export function saved(x: People, p: Pick<Person, "id" | "name" | "icon" | "colour">): People {
  const old = x.list.find((q) => q.id === p.id); if (!old && x.list.length >= MOST_PEOPLE) throw new Error("No caben más perfiles.");
  const next = person({ ...old, ...p, name: p.name.trim() }); return { ...x, list: old ? x.list.map((q) => (q.id === p.id ? next : q)) : [...x.list, next] };
}
export const opened = (x: People, id: string, at: number): People => ({ active: id, list: x.list.map((p) => (p.id === id ? { ...p, at } : p)) });
export function without(x: People, id: string): People {
  if (id === x.active) throw new Error("Cambia a otro perfil antes de borrar este.");
  return { ...x, list: x.list.filter((p) => p.id !== id) };
}
/** Who somebody is, as told to a linked device: never what they have done. */
export type Face = Pick<Person, "id" | "name" | "icon" | "colour">;
export const faceOf = ({ id, name, icon, colour }: Person): Face => ({ id, name, icon, colour });
/** What another device says, made usable. */
export const faces = (x: unknown): Face[] => (Array.isArray(x) ? x : []).filter((p) => p && typeof p === "object" && isProfileId(String((p as Face).id))).slice(0, MOST_PEOPLE).map((p) => faceOf(person(p as Face)));
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
/** The only one there who goes by that name. Two of the same name are nobody: people are never joined on a guess. */
export function namesake(name: string, there: readonly Face[]): Face | undefined { const same = there.filter((p) => plain(p.name) === plain(name)); return same.length === 1 ? same[0] : undefined; }

/** The room, not the person: language, theme and the piano in front of them. Nothing of what one has done, nor any AI. */
export const roomOf = (s: Settings): Partial<Settings> => ({ language: s.language, theme: s.theme, paper: s.paper, notes: s.notes, midi: s.midi, piano: s.piano, latencyMs: s.latencyMs });
