/** Every chord the app teaches: how it is built, written and named. Pure. */
import type { Pair, Question, Level } from "./exercises.ts";
import { shuffle } from "./exercises.ts";

export interface ChordKind { /** Degrees of the major scale of the root, lowest first. */ degrees: string; name: Pair; /** What MusicXML calls it. */ xml: string }
const k = (degrees: string, es: string, en: string, xml: string): ChordKind => ({ degrees, name: [es, en], xml });
export const CHORD_BANK = {
  "": k("1 3 5", "mayor", "major", "major"), m: k("1 b3 5", "menor", "minor", "minor"), dim: k("1 b3 b5", "disminuido", "diminished", "diminished"), aug: k("1 3 #5", "aumentado", "augmented", "augmented"),
  "5": k("1 5", "de quinta", "power", "power"), sus2: k("1 2 5", "con segunda suspendida", "suspended second", "suspended-second"), sus4: k("1 4 5", "con cuarta suspendida", "suspended fourth", "suspended-fourth"),
  "6": k("1 3 5 6", "de sexta", "sixth", "major-sixth"), m6: k("1 b3 5 6", "menor con sexta", "minor sixth", "minor-sixth"), add9: k("1 3 5 9", "con novena añadida", "added ninth", "major"), madd9: k("1 b3 5 9", "menor con novena añadida", "minor added ninth", "minor"), "69": k("1 3 5 6 9", "de sexta y novena", "six-nine", "major-sixth"),
  "7": k("1 3 5 b7", "de séptima", "seventh", "dominant"), maj7: k("1 3 5 7", "de séptima mayor", "major seventh", "major-seventh"), m7: k("1 b3 5 b7", "menor con séptima", "minor seventh", "minor-seventh"), m7b5: k("1 b3 b5 b7", "semidisminuido", "half-diminished", "half-diminished"), dim7: k("1 b3 b5 bb7", "de séptima disminuida", "diminished seventh", "diminished-seventh"),
  mMaj7: k("1 b3 5 7", "menor con séptima mayor", "minor major seventh", "major-minor"), "7sus4": k("1 4 5 b7", "de séptima con cuarta suspendida", "seventh suspended fourth", "dominant"), aug7: k("1 3 #5 b7", "de séptima aumentada", "augmented seventh", "augmented-seventh"), "7b5": k("1 3 b5 b7", "de séptima con quinta rebajada", "seventh flat five", "dominant"),
  "9": k("1 3 5 b7 9", "de novena", "ninth", "dominant-ninth"), maj9: k("1 3 5 7 9", "de novena mayor", "major ninth", "major-ninth"), m9: k("1 b3 5 b7 9", "menor con novena", "minor ninth", "minor-ninth"), "9sus4": k("1 4 5 b7 9", "de novena con cuarta suspendida", "ninth suspended fourth", "dominant-ninth"),
  "7b9": k("1 3 5 b7 b9", "de séptima con novena menor", "seventh flat nine", "dominant"), "7#9": k("1 3 5 b7 #9", "de séptima con novena aumentada", "seventh sharp nine", "dominant"), "7#11": k("1 3 5 b7 #11", "de séptima con oncena aumentada", "seventh sharp eleven", "dominant"), "7b13": k("1 3 5 b7 b13", "de séptima con trecena menor", "seventh flat thirteen", "dominant"),
  "maj7#11": k("1 3 5 7 #11", "de séptima mayor con oncena aumentada", "major seventh sharp eleven", "major-seventh"), "11": k("1 5 b7 9 11", "de oncena", "eleventh", "dominant-11th"), m11: k("1 b3 5 b7 9 11", "menor con oncena", "minor eleventh", "minor-11th"), "13": k("1 3 5 b7 9 13", "de trecena", "thirteenth", "dominant-13th"), maj13: k("1 3 5 7 9 13", "de trecena mayor", "major thirteenth", "major-13th"), m13: k("1 b3 5 b7 9 13", "menor con trecena", "minor thirteenth", "minor-13th"),
} satisfies Record<string, ChordKind>;
export type ChordId = keyof typeof CHORD_BANK;
export const CHORD_IDS = Object.keys(CHORD_BANK) as ChordId[];
/** The twelve roots as songs usually write them. */
export const ROOTS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;
const LETTERS = "CDEFGAB", NATURAL = [0, 2, 4, 5, 7, 9, 11], sign = (a: number) => (a > 0 ? "#".repeat(a) : "b".repeat(-a)), signed = (s: string) => [...s].reduce((n, c) => n + (c === "#" ? 1 : -1), 0);
const split = (symbol: string) => { const m = /^([A-G])(##|bb|#|b)?([^/]*)(?:\/([A-G](?:##|bb|#|b)?))?$/.exec(symbol); if (!m || !(m[3] in CHORD_BANK)) throw new Error(`Chord: ${symbol}`); return { letter: LETTERS.indexOf(m[1]), acc: signed(m[2] ?? ""), kind: m[3] as ChordId, bass: m[4] }; };
export const kindOf = (symbol: string) => split(symbol).kind;
/** Half steps from the root to a degree: "b7" is 10, "9" is 14. */
export const semitones = (degree: string) => { const m = /^([b#]*)(\d+)$/.exec(degree)!, n = Number(m[2]) - 1; return 12 * Math.floor(n / 7) + NATURAL[n % 7] + signed(m[1]); };
/** A degree of a chord spelled with its own letter: the "b3" of C is Eb, never D#. */
const spelled = (letter: number, acc: number, degree: string) => { const n = Number(degree.replace(/[b#]/g, "")) - 1, l = (letter + n) % 7, pc = (((NATURAL[letter] + acc + semitones(degree)) % 12) + 12) % 12, a = ((pc - NATURAL[l] + 18) % 12) - 6; return { name: LETTERS[l] + sign(a), pc, acc: a, letter: l }; };
const at = (x: { name: string; acc: number; letter: number }, midi: number) => `${x.name}${(midi - x.acc - NATURAL[x.letter]) / 12 - 1}`;
/** Notes of a chord stacked upwards from the first key at or above `low`, in the order given. */
export function stack(symbol: string, degrees: string, low: number): { midi: number[]; names: string[] } {
  const c = split(symbol), midi: number[] = [], names: string[] = []; let from = low;
  for (const d of degrees.split(" ")) { const x = spelled(c.letter, c.acc, d), m = from + ((((x.pc - from) % 12) + 12) % 12); midi.push(m); names.push(at(x, m)); from = m + 1; }
  return { midi, names };
}
/** A chord as the lessons write it: `ch("Bbm7", 2)` is `Bb4+Db5+F5+Ab5:2[Bbm7]`. `turn` is the inversion. */
export function ch(symbol: string, beats = 1, low = 58, turn = 0, tag = true): string {
  const d = CHORD_BANK[kindOf(symbol)].degrees.split(" "), order = [...d.slice(turn), ...d.slice(0, turn)].join(" ");
  return `${stack(symbol, order, low).names.join("+")}:${beats}${tag ? `[${symbol}]` : ""}`;
}
/** Only some of its notes, in this order: `vo("G7", "3 b7 9", 2, 52)`. */
export const vo = (symbol: string, degrees: string, beats = 1, low = 58, tag = true) => `${stack(symbol, degrees, low).names.join("+")}:${beats}${tag ? `[${symbol}]` : ""}`;
/** Its notes one by one: `arp("Am", ".5 .5 1", "1 5 1 b3", 45)`; the lengths repeat. */
export const arp = (symbol: string, beats: string, degrees: string, low = 48, tag = false) => { const b = beats.split(" "); return stack(symbol, degrees, low).names.map((n, i) => `${n}:${b[i % b.length]}${tag && !i ? `[${symbol}]` : ""}`).join(" "); };
/** Keys of a chord in root position, for the steps that ask for it. */
export const keysOf = (symbol: string, low = 58, turn = 0) => { const d = CHORD_BANK[kindOf(symbol)].degrees.split(" "); return stack(symbol, [...d.slice(turn), ...d.slice(0, turn)].join(" "), low).midi; };
/** The symbol with real accidentals, as it is printed. */
export const symbolText = (s: string) => s.replace(/^([A-G])([b#]*)/, (_, l: string, a: string) => l + a.replace(/b/g, "♭").replace(/#/g, "♯")).replace(/b(?=\d)/g, "♭").replace(/#(?=\d)/g, "♯").replace(/\/([A-G])b/, "/$1♭").replace(/\/([A-G])#/, "/$1♯").replace("69", "6/9");

const cap = (s: string) => s[0].toUpperCase() + s.slice(1), pick = <T,>(a: readonly T[], dice: () => number) => a[Math.floor(dice() * a.length)];
/**
 * A question on some kinds of chord, in any key.
 *   chord    build it: 1 from its name and distances, 2 from its symbol, 3 from its symbol and in any position
 *   quality  tell it by ear: 1 note by note first, 2 together, 3 together and in any inversion
 *   symbol   read it on the staff
 */
export function chordQuestion(type: "chord" | "quality" | "symbol", level: Level, kinds: readonly ChordId[], roots: readonly string[] = ROOTS, dice: () => number = Math.random): Question {
  const kind = pick(kinds, dice), root = pick(roots, dice), sym = root + kind, wide = semitones(CHORD_BANK[kind].degrees.split(" ").at(-1)!) > 12, set = keysOf(sym, wide ? 48 : 54), base = { type: type === "quality" ? "quality" : "chord", level, note: set[0] } as Question, name = CHORD_BANK[kind].name;
  if (type === "chord") {
    const semi = CHORD_BANK[kind].degrees.split(" ").slice(1).map(semitones).join(", ");
    if (level === 1) return { ...base, mark: [set[0]], set, title: [`Construye el acorde ${name[0]} de {n}`, `Build the {n} ${name[1]} chord`], sub: [`Desde la nota marcada, en semitonos: ${semi}.`, `From the marked note, in half steps: ${semi}.`] };
    return { ...base, set, ...(level === 3 ? { loose: true } : { mark: [set[0]] }), title: [`Toca ${symbolText(sym)}`, `Play ${symbolText(sym)}`], sub: level === 3 ? ["En la posición que quieras.", "In any position you like."] : ["Con la fundamental abajo, en la tecla marcada.", "With the root at the bottom, on the marked key."] };
  }
  if (type === "quality") {
    const n = CHORD_BANK[kind].degrees.split(" ").length, notes = level === 3 && !wide ? keysOf(sym, 54, Math.floor(dice() * n)) : set, row = level === 1 ? [...notes.map((m, i) => ({ midi: [m], at: i * 0.8, len: 0.8 })), { midi: notes, at: n * 0.8, len: 2.6 }] : [{ midi: notes, at: 0, len: 3 }];
    return { ...base, sound: row, title: ["¿Qué clase de acorde es?", "What kind of chord is it?"], choices: kinds.slice(0, 8).map((x) => ({ ok: x === kind, text: CHORD_BANK[x].name.map(cap) as Pair })) };
  }
  const others = shuffle([...kinds.filter((x) => x !== kind).map((x) => root + x), ...ROOTS.filter((r) => r !== root).map((r) => r + kind)], dice).slice(0, 3), all = shuffle([sym, ...others], dice);
  return { ...base, staff: { r: ch(sym, 4, wide ? 58 : 60, 0, false) }, title: ["¿Qué acorde está escrito?", "Which chord is written?"], choices: all.map((x) => ({ ok: x === sym, text: [symbolText(x), symbolText(x)] })) };
}
