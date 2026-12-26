import { coachTexts } from "./coach";
import type { Lesson } from "./lesson";
/** What the voice of the lessons says: the text on the screen, with its symbols written as they are read aloud. */
export type VoiceLanguage = "es" | "en";
/** The languages the lessons are read in. The others have only the text. */
export const VOICES: VoiceLanguage[] = ["es", "en"];
/** The name of a recording comes from its text: when the text changes, the old voice is no longer used. */
export function voiceKey(text: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, "0") + (a >>> 0).toString(16).padStart(8, "0");
}
/** The title and the text of a step, as one thing to say. */
export const stepText = ([title, body]: readonly [string, string]) => (body ? `${title}\n${body}` : title);

/** Everything there is a recording of: the lessons, and what the teacher says beside them. */
export const allTexts = (lessons: readonly Pick<Lesson, "steps">[], lang: VoiceLanguage) => [...new Set([...lessons.flatMap((l) => lessonTexts(l, lang)), ...coachTexts().map((x) => x[lang === "es" ? 0 : 1])])];
/** All that is read aloud in a lesson: each step, the hint when it goes wrong and why an answer is right. The drills write their own questions and have no voice. */
export const lessonTexts = (l: Pick<Lesson, "steps">, lang: VoiceLanguage) => l.steps.flatMap((s) => (s.do === "drill" ? [] : [stepText(s[lang]), ...("hint" in s && s.hint ? [s.hint[lang === "es" ? 0 : 1]] : []), ...("why" in s && s.why ? [s.why[lang === "es" ? 0 : 1]] : [])]));

const NUMBER = { es: ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete"], en: ["", "one", "two", "three", "four", "five", "six", "seven"] };
const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7 };
const NOTE = { es: { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" }, en: { C: "C", D: "D", E: "E", F: "F", G: "G", A: "A", B: "B" } } as const;
const SIGN = { es: { "♯": "sostenido", "♭": "bemol" }, en: { "♯": "sharp", "♭": "flat" } } as const;
/** The kinds of chord, the longest first. */
const KIND: [RegExp, string, string][] = [
  [/^\(maj7\)/, "con séptima mayor", "major seven"], [/^mMaj7/, "menor con séptima mayor", "minor major seven"], [/^maj/, "mayor", "major"], [/^m(?!a)/, "menor", "minor"], [/^dim/, "disminuido", "diminished"], [/^aug/, "aumentado", "augmented"], [/^add/, "add", "add"], [/^sus/, "sus", "sus"], [/^6\/9/, "seis, nueve", "six nine"], [/^\d+/, "", ""],
];
const FIGURE = { es: { 2: "dos", 4: "cuatro", 5: "cinco", 6: "seis", 7: "siete", 9: "nueve", 11: "once", 13: "trece" }, en: { 2: "two", 4: "four", 5: "five", 6: "six", 7: "seven", 9: "nine", 11: "eleven", 13: "thirteen" } } as Record<VoiceLanguage, Record<number, string>>;
/** What follows the name of a chord: m7♭5, maj9, sus4… */
function kind(s: string, lang: VoiceLanguage): string | null {
  const out: string[] = [];
  while (s) {
    const sign = s[0] === "♯" || s[0] === "♭" ? SIGN[lang][s[0]] : s[0] === "#" ? SIGN[lang]["♯"] : ""; if (sign) s = s.slice(1);
    const hit = KIND.find(([r]) => r.test(s)); if (!hit) return null;
    const m = hit[0].exec(s)![0], word = /^\d+$/.test(m) ? (FIGURE[lang][Number(m)] ?? m) : hit[lang === "es" ? 1 : 2]; out.push(`${sign && out.length ? "," : ""}${sign ? ` ${sign}` : ""} ${word}`.trim()); s = s.slice(m.length);
  }
  return out.join(" ").replaceAll(" ,", ",");
}
/** Whole texts where reading the symbol would give the answer away or be misunderstood. */
const AS_IS: Record<VoiceLanguage, Record<string, string>> = {
  es: {
    "¿Qué acorde es Am?": "¿Qué acorde se escribe con una A mayúscula y una eme minúscula?", "Toca F": "Toca el acorde que se escribe con una efe.", "G/B se toca con…": "Una ge, una barra y una be: se toca con…",
    "Letras en vez de notas\nEn las canciones, los acordes suelen escribirse encima con letras: A es la, B si, C do, D re, E mi, F fa, G sol. Una m minúscula es menor; un 7 añade la séptima. El símbolo dice qué acorde; tú eliges cómo tocarlo.": "Letras en vez de notas.\nEn las canciones, los acordes suelen escribirse encima con letras: la A es la; la be, si; la ce, do; la de, re; la e, mi; la efe, fa; y la ge, sol. Una eme minúscula es menor; un siete añade la séptima. El símbolo dice qué acorde es; tú eliges cómo tocarlo.",
  },
  en: { "Which chord is Am?": "Which chord is written with a capital A and a small m?", "C minor": "The chord of C minor.", "D major": "Now, D major.", "G minor": "The chord of G minor." },
};
export function spoken(text: string, lang: VoiceLanguage): string {
  const es = lang === "es", own = Object.entries(AS_IS[lang]).find(([k]) => text === k || text.startsWith(`${k}\n`)); if (own) text = own[1] + text.slice(own[0].length);
  const L = "(?<![\\p{L}\\d♯♭])", R = "(?![\\p{L}\\d♯♭])", swap = (r: string, f: (...m: string[]) => string) => { text = text.replace(new RegExp(L + r + R, "gu"), f); };
  // How a sign is written: its name has just been said.
  text = text.replace(/, [♯♭♮],/g, "").replaceAll("—", ", ").replace(/ ,/g, ",").replace(/,\./g, ".");
  swap("C4", () => (es ? "ce cuatro" : "C four")); if (/Se escribe C5|It is written C5/.test(text)) swap("C5", () => (es ? "ce cinco" : "C five"));
  swap("(\\d)/(4|8)", (_, a, b) => (es ? `${FIGURE.es[Number(a)] ?? NUMBER.es[Number(a)]} por ${FIGURE.es[Number(b)] ?? "ocho"}` : `${NUMBER.en[Number(a)] ?? a}-${b === "4" ? "four" : "eight"}`).replace("undefined", "ocho"));
  text = text.replace(/\d(?:-\d)+/g, (m) => m.split("-").join(", ")).replace(/ \+ /g, es ? " más " : " plus ");
  // Degrees: V–I, ♭VII, ii
  text = text.replace(/([IViv]+)–([IViv]+)/g, "$1, $2");
  swap("([♯♭]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|iii|ii)", (_, s, n) => `${s ? `${SIGN[lang][s as "♯"]} ` : ""}${NUMBER[lang][ROMAN[n.toUpperCase()]]}`); text = text.replace(/(?<![\p{L}])i(?=[,: ]|$)(?! )|(?<=ii, V, |cinco, |five, )i(?![\p{L}])/gu, NUMBER[lang][1]).replace(/(?<=: )i (?=and|y )/g, `${NUMBER[lang][1]} `);
  // Loudness
  for (const [k, v] of [["mp", "mezzo piano"], ["mf", "mezzo forte"], ["pp", "pianissimo"], ["ff", "fortissimo"]]) swap(k, () => v);
  // Chords by their letter: F♯m7♭5, C/E, G7
  text = text.replace(/(?<![\p{L}\d])([A-G])([♯♭]?)((?:\(maj7\)|mMaj7|maj|m(?!a)|dim|aug|add|sus|6\/9|[♯♭#]?\d+)+|)(?:\/([A-G]))?(?![\p{L}])/gu, (m, n: "C", s: "♯" | "", k: string, bass?: "C") => {
    if (!s && !k && !bass) return m; const t = kind(k ?? "", lang); if (t === null) return m;
    return `${NOTE[lang][n]}${s ? ` ${SIGN[lang][s]}` : ""}${t ? ` ${t}` : ""}${bass ? (es ? ` con bajo en ${NOTE.es[bass]}` : ` over ${bass}`) : ""}`;
  });
  if (es) text = text.replace(/va a ([CG])(?![\p{L}])/gu, (_, n: "C") => `va a ${NOTE.es[n]}`).replace(/(?<![\p{L}])C, do aumentado/u, "Do, do aumentado");
  // Chords by the name of the note: Re m7, F sharp m7♭5, do sostenido dim7; and what is left on its own: 7♯11
  text = text.replace(/(?<![\p{L}\d])((?:\(maj7\)|mMaj7|maj\d|m\d|dim\d|add\d|sus\d|6\/9|\d+[♯♭]\d|[♯♭#]\d)[♯♭\d]*)(?![\p{L}])/gu, (m, k: string) => kind(k, lang) ?? m);
  text = text.replace(/(?<![\p{L}])maj7(?![\p{L}])/gu, es ? "mayor siete" : "major seven").replace(/[♯♭]/g, (s) => ` ${SIGN[lang][s as "♯"]} `);
  // The title ends before the text begins.
  return text.split("\n").map((l) => l.trim().replace(/\s{2,}/g, " ")).filter(Boolean).map((l) => (/[.?!…»”:]$/.test(l) ? l : `${l}.`)).map((l) => l[0].toUpperCase() + l.slice(1)).join("\n");
}
