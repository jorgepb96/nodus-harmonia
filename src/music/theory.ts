/** Names, distances and staff positions. */
import type { Language, Settings } from "../../shared/api";
import { NOTE_NAMES, say } from "../../shared/i18n";
const EN = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
/** Do re mi or letters, as the player prefers; in English, always letters. */
export const noteName = (midi: number, lang: Language, style: Settings["notes"] = "names") => { const n = EN[((midi % 12) + 12) % 12], names = style === "names" ? NOTE_NAMES[lang] : undefined; return names ? names["CDEFGAB".indexOf(n[0])] + n.slice(1) : n; };
export const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);
const STEP = [0, 0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6], ACC = [0, 1, 0, -1, 0, 0, 1, 0, -1, 0, -1, 0];
/** Diatonic step from C0 and accidental, with the spelling of the names above. */
export const spell = (m: number, sharps?: boolean): { step: number; acc: number } => {
  const pc = m % 12, oct = Math.floor(m / 12) - 1;
  if (sharps !== undefined && isBlack(m)) { const low = [0, 0, 0, 1, 1, 3, 3, 3, 4, 4, 5][pc]; return sharps ? { step: oct * 7 + low, acc: 1 } : { step: oct * 7 + low + 1, acc: -1 }; }
  return { step: oct * 7 + STEP[pc], acc: ACC[pc] };
};
export const whiteIndex = (m: number) => Math.floor((m - 12) / 12) * 7 + STEP[m % 12];
export const durationText = (s: number) => { const n = Math.round(s); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
export const KEYS_ES = ["do♭ mayor", "sol♭ mayor", "re♭ mayor", "la♭ mayor", "mi♭ mayor", "si♭ mayor", "fa mayor", "do mayor", "sol mayor", "re mayor", "la mayor", "mi mayor", "si mayor", "fa♯ mayor", "do♯ mayor"];
/** A signature belongs to a major key and its relative minor: both are named. */
export const signature = (k: number, lang: Language) => (k === 0 ? say(lang, "sin alteraciones", "no accidentals") : `${Math.abs(k)} ${k > 0 ? "♯" : "♭"}`);
/** 1.481 in Spanish, 1,481 in English: grouped from a thousand on in both. */
/** Whole points, and never 100 unless it is. */
export const points = (x: number) => Math.floor(x + 1e-6);
export const grouped = (n: number, lang: string) => n.toLocaleString(lang === "es" ? "de" : lang);
