/** The languages of the app. The code carries each text in Spanish and English; the rest come from one dictionary each,
 *  `locales/<language>.json`, from the English text. To add a language: its dictionary and one line in each table here.
 *  `node scripts/texts.mjs` says what a dictionary lacks. */
import type { Language } from "./api";
import fr from "./locales/fr.json";
import pt from "./locales/pt.json";
type Dictionary = Record<string, string>;
export const LANGUAGES: Record<Language, string> = { es: "Español", en: "English", fr: "Français", pt: "Português" };
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as [Language, ...Language[]];
const DICTIONARIES: Partial<Record<Language, Dictionary>> = { fr, pt };
/** The names of the notes, where they are not letters. */
export const NOTE_NAMES: Partial<Record<Language, string[]>> = { es: ["do", "re", "mi", "fa", "sol", "la", "si"], fr: ["do", "ré", "mi", "fa", "sol", "la", "si"], pt: ["dó", "ré", "mi", "fá", "sol", "lá", "si"] };
/** The language to start with, from the one of the system. */
export const firstLanguage = (locale: string): Language => LANGUAGE_CODES.find((l) => locale.toLowerCase().split(/[-_]/)[0] === l) ?? "en";

/* "Level {0} of 10" also has to be found from "Level 3 of 10": each one with values inside is a pattern, the most literal first. */
const shapes = new Map<Language, { re: RegExp; to: string }[]>(), kept = new Map<string, string | null>();
const shapesOf = (lang: Language, d: Dictionary) => {
  let s = shapes.get(lang); if (s) return s;
  const plain = (k: string) => k.replace(/\{\d\}/g, "");
  s = Object.keys(d).filter((k) => /\{\d\}/.test(k)).sort((a, b) => plain(b).length - plain(a).length).map((k) => ({ re: new RegExp(`^${k.split(/\{\d\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([^]+?)")}$`), to: d[k] }));
  shapes.set(lang, s); return s;
};
/** The text in a language of a dictionary, or null when it has none. */
export function lookUp(lang: Language, en: string): string | null {
  const d = DICTIONARIES[lang]; if (!d) return null; if (Object.hasOwn(d, en)) return d[en];
  const key = `${lang}|${en}`, was = kept.get(key); if (was !== undefined) return was;
  let out: string | null = null;
  const note = /^([A-G])([♯♭𝄪𝄫]*)$/u.exec(en);
  if (note) out = NOTE_NAMES[lang]![(note[1].charCodeAt(0) - 60) % 7] + note[2];
  else for (const { re, to } of shapesOf(lang, d)) {
    const m = re.exec(en); if (!m) continue;
    out = to.replace(/\{(\d)\}/g, (_, i) => foreign(lang, m[Number(i) + 1])); if (/^\p{Lu}/u.test(en)) out = out[0].toUpperCase() + out.slice(1); break;
  }
  // "Bass and chord" inside a sentence, and lists of things that are texts by themselves.
  if (out === null && /^\p{L}/u.test(en)) { const up = /^\p{Lu}/u.test(en), other = d[(up ? en[0].toLowerCase() : en[0].toUpperCase()) + en.slice(1)]; if (other) out = (up ? other[0].toUpperCase() : other[0].toLowerCase()) + other.slice(1); }
  if (out === null && en.includes(", ")) { const parts = en.split(", ").map((x) => lookUp(lang, x)); if (!parts.includes(null)) out = parts.join(", "); }
  if (out === null) (globalThis as { __untranslated?: Set<string> }).__untranslated?.add(en); // Only the tests ask for this.
  if (kept.size > 4000) kept.clear(); kept.set(key, out); return out;
}
export const foreign = (lang: Language, en: string): string => lookUp(lang, en) ?? en;
export const say = (lang: Language, es: string, en: string) => (lang === "es" ? es : lang === "en" ? en : foreign(lang, en));
