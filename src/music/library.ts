/** The catalogue that ships with the app, plus the player's own scores. */
import { MAX_STARS } from "../../shared/stars.ts";
import type { ImportedPiece, Language } from "../../shared/api";
import { fitsIn, type PianoKeys } from "../engine/fit.ts";
import type { PieceFacts } from "../engine/coach";
import type { Technique } from "../engine/difficulty";

export type Genre = "classic" | "xmas" | "folk" | "kids" | "spiritual" | "anthem" | "world" | "ragtime" | "mine" | "study";
export interface Version extends PieceFacts {
  /** Worked out by the app from another version, whose id this is. */
  easierOf?: string;
  /** Written for the app: a song of the course, or a classic at its very easiest or a step above. */
  own?: "song" | "very" | "easy";
  title: string; by: string; url: string; license: string; arranger: string; size: number;
  bars: number; notes: number; key: number; bpm: number; beats: number; unit: number; low: number; high: number;
}
export interface Work {
  id: string; es: string; en: string; genre: Genre; rank: number; composer?: string; born?: number; died?: number; originEs?: string; originEn?: string; cat?: string;
  versions: Version[]; incipit: [number, number, number, 0 | 1][]; art?: string; mine?: boolean; /** Key of the hand-made list, for the course and the covers. */ work?: string;
}
export interface Art { id: string; file: string; title: string; artist: string; license: string; page: string; dark: boolean }
export interface Catalog { version: number; source: string; works: Work[] }

export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ♯♭ ]+/g, " ").replace(/\s+/g, " ").trim();
const licenceName = (l: string) => (l === "CC0-1.0" ? "CC0 1.0" : l === "PDM-1.0" ? "Public Domain Mark 1.0" : l);
export { licenceName };

export function importedWork(p: ImportedPiece): Work {
  const a = p.analysis;
  return {
    id: p.id, es: p.title, en: p.title, genre: "mine", rank: 0.6, composer: p.composer || undefined, mine: true, ...(p.ai ? { originEs: "Compositor IA", originEn: "AI Composer" } : {}), incipit: a.incipit.slice(0, 28),
    versions: [{ id: p.id, title: p.title, by: p.composer, url: p.source, license: p.license, arranger: "", size: 0, level: a.level, levelR: a.levelR, levelL: a.levelL, seconds: a.seconds, bars: a.bars, notes: a.notes, hands: a.hands, key: a.key, bpm: a.bpm, beats: a.beats, unit: a.unit, techniques: a.techniques, low: a.low, high: a.high }],
  };
}
const EASIER = "easier:";
export const easierSource = (version: string) => EASIER + version;
/** The player's scores as works. The easier versions the app wrote go next to the piece they come from. */
export function shelve(works: Work[], imports: ImportedPiece[]): Work[] {
  const own = imports.map(importedWork), parent = new Map<string, string>(), extra = new Map<string, Version[]>();
  for (const w of [...own, ...works]) for (const v of w.versions) parent.set(v.id, w.id);
  const nested = new Set<string>();
  for (const [i, p] of imports.entries()) {
    const from = p.source.startsWith(EASIER) ? p.source.slice(EASIER.length) : "", home = from && from !== p.id ? parent.get(from) : undefined;
    if (!home || home === p.id) continue;
    nested.add(p.id); extra.set(home, [...(extra.get(home) ?? []), { ...own[i].versions[0], easierOf: from }]);
  }
  return [...own.filter((w) => !nested.has(w.id)), ...works].map((w) => (extra.has(w.id) ? { ...w, versions: [...w.versions, ...extra.get(w.id)!] } : w));
}
export interface Found { work: Work; version: Version }
export type Sort = "level" | "title" | "composer" | "popular" | "short" | "recent";
export type Length = "short" | "medium" | "long";
export type Only = "favourites" | "started" | "mastered" | "new" | "mine";
export interface Query { text: string; genres: Genre[]; /** In each of these, any of what is chosen will do; nothing chosen, everything. 10 also takes in what nobody can play. */ levels: number[]; hands: (1 | 2)[]; technique: Technique[]; length: Length[]; only: Only[]; composer: string[]; sort: Sort; /** The player's own collections. */ collection: string[]; /** Only what fits, as it is, on a piano with these keys. */ keys: PianoKeys | 0 }
export const ANY: Query = { text: "", genres: [], levels: [], hands: [], technique: [], length: [], only: [], composer: [], sort: "popular", collection: [], keys: 0 };
export interface Marks { favourite: Set<string>; stars: Map<string, number>; last: Map<string, number>; collections?: Map<string, Set<string>>; /** Played in time, with the rhythm in its place. */ mastered?: Set<string> }

class Backed<V> extends Map<string, V> { constructor(private more: (id: string) => V | undefined) { super(); } override get(id: string) { return super.get(id) ?? this.more(id); } }
export class Shelf {
  readonly byVersion: Map<string, Found>;
  readonly byWork: Map<string, Work>;
  private text = new Map<string, string>();
  /** `made` finds what is not in the catalogue but can be written on the spot: the studies. */
  constructor(readonly works: Work[], made: (id: string) => Found | null = () => null) {
    this.byVersion = new Backed((id) => made(id) ?? undefined); this.byWork = new Backed((id) => made(id)?.work);
    for (const w of works) {
      this.byWork.set(w.id, w);
      for (const v of w.versions) this.byVersion.set(v.id, { work: w, version: v });
      this.text.set(w.id, ` ${fold([w.es, w.en, w.composer, w.cat, w.originEs, w.originEn, ...w.versions.map((v) => `${v.title} ${v.arranger}`)].filter(Boolean).join(" "))} `);
    }
  }
  facts = (id: string) => this.byVersion.get(id)?.version;
  /** Every word must appear, at the start of a word; whole words and titles come first. */
  score(w: Work, words: string[]): number {
    const s = this.text.get(w.id)!, title = ` ${fold(w.es)} ${fold(w.en)} `; let n = 0;
    for (const k of words) { if (!s.includes(` ${k}`)) return 0; n += title.includes(` ${k} `) ? 4 : title.includes(` ${k}`) ? 3 : s.includes(` ${k} `) ? 1.6 : 1; }
    return n / words.length + (title.includes(` ${words.join(" ")}`) ? 2 : 0) + w.rank;
  }
  /** The version of a work that answers to the filters, the easiest first when one is asked for. */
  private fits(v: Version, q: Query) {
    if (q.levels.length && !q.levels.includes(Math.min(10, v.level))) return false;
    if (q.keys && !fitsIn(v, q.keys)) return false;
    if (q.hands.length && !q.hands.includes(v.hands as 1 | 2)) return false;
    if (q.technique.length && !q.technique.some((x) => v.techniques.includes(x))) return false;
    return !q.length.length || q.length.includes(v.seconds < 90 ? "short" : v.seconds > 240 ? "long" : "medium");
  }
  search(q: Query, m: Marks, lang: Language = "es"): Found[] {
    const words = fold(q.text).split(" ").filter(Boolean), out: { f: Found; s: number }[] = [];
    for (const w of this.works) {
      if (q.genres.length && !q.genres.includes(w.genre)) continue;
      if (q.composer.length && !q.composer.includes(w.composer ?? "")) continue;
      if (q.collection.length && !q.collection.some((c) => m.collections?.get(c)?.has(w.id))) continue;
      const s = words.length ? this.score(w, words) : w.rank;
      if (!s) continue;
      const vs = w.versions, stars = Math.max(-1, ...vs.map((v) => m.stars.get(v.id) ?? -1));
      const own = m.mastered ? vs.some((v) => m.mastered!.has(v.id)) : stars === MAX_STARS;
      const is: Record<Only, () => boolean> = { favourites: () => vs.some((v) => m.favourite.has(v.id)), started: () => stars >= 0 && !own, mastered: () => own, new: () => stars < 0, mine: () => Boolean(w.mine) };
      if (q.only.length && !q.only.some((x) => is[x]())) continue;
      const version = vs.find((v) => this.fits(v, q));
      if (version) out.push({ f: { work: w, version }, s });
    }
    const name = (f: Found) => f.work[lang === "es" ? "es" : "en"], last = (f: Found) => Math.max(0, ...f.work.versions.map((v) => m.last.get(v.id) ?? 0));
    const by: Record<Sort, (a: Found, b: Found) => number> = {
      popular: (a, b) => b.work.rank - a.work.rank, level: (a, b) => a.version.level - b.version.level || b.work.rank - a.work.rank,
      title: (a, b) => name(a).localeCompare(name(b), lang), composer: (a, b) => (a.work.composer ?? "~").split(" ").at(-1)!.localeCompare((b.work.composer ?? "~").split(" ").at(-1)!, "es") || name(a).localeCompare(name(b), lang),
      short: (a, b) => a.version.seconds - b.version.seconds, recent: (a, b) => last(b) - last(a) || b.work.rank - a.work.rank,
    };
    return out.sort((a, b) => (words.length && q.sort === "popular" ? b.s - a.s : 0) || by[q.sort](a.f, b.f)).map((x) => x.f);
  }
  composers() { const c = new Map<string, number>(); for (const w of this.works) if (w.composer && !w.mine) c.set(w.composer, (c.get(w.composer) ?? 0) + 1); return [...c].sort((a, b) => a[0].split(" ").at(-1)!.localeCompare(b[0].split(" ").at(-1)!, "es")); }
}
