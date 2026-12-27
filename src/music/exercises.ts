/** The twelve kinds of exercise. Pure: the same dice give the same question. */
import type { Example } from "./notation.ts";
import { written } from "./notation.ts";
export type Pair = [es: string, en: string];
export const TYPES = ["find", "name", "treble", "bass", "value", "rhythm", "high", "interval", "quality", "dict", "scale", "chord"] as const;
export type ExerciseType = (typeof TYPES)[number];
export type Level = 1 | 2 | 3;
export const NAMES: Record<ExerciseType, Pair> = {
  find: ["Encuentra la tecla", "Find the key"], name: ["Nombra la tecla", "Name the key"], treble: ["Leer en clave de sol", "Read treble clef"], bass: ["Leer en clave de fa", "Read bass clef"],
  value: ["Cuánto dura cada figura", "How long each note lasts"], rhythm: ["Lee y toca el ritmo", "Read and tap the rhythm"], high: ["Agudo o grave", "High or low"], interval: ["Intervalos de oído", "Intervals by ear"],
  quality: ["Mayor o menor", "Major or minor"], dict: ["Dictado de melodía", "Melody dictation"], scale: ["Construir escalas", "Build scales"], chord: ["Construir acordes", "Build chords"],
};
export const GROUPS: { id: string; name: Pair; about: Pair; types: ExerciseType[] }[] = [
  { id: "keyboard", name: ["Teclado", "Keyboard"], about: ["Encontrar cada nota en el piano sin pensarlo.", "Finding every note on the piano without thinking."], types: ["find", "name"] }, { id: "reading", name: ["Lectura", "Reading"], about: ["Reconocer las notas del pentagrama y llevarlas a la tecla.", "Recognising the notes on the staff and taking them to the key."], types: ["treble", "bass"] }, { id: "rhythm", name: ["Ritmo", "Rhythm"], about: ["Cuánto dura cada figura y cuándo tocarla.", "How long each note lasts and when to play it."], types: ["value", "rhythm"] },
  { id: "ear", name: ["Oído", "Ear"], about: ["Distinguir lo que suena, sin mirar la partitura.", "Telling what is sounding, without looking at the score."], types: ["high", "interval", "quality", "dict"] }, { id: "build", name: ["Construir", "Build"], about: ["Formar escalas y acordes desde cualquier nota.", "Forming scales and chords from any note."], types: ["scale", "chord"] },
];
export interface Choice { ok: boolean; text?: Pair; /** Shown with the name of this note. */ pc?: number }
export interface Question {
  type: ExerciseType; level: Level;
  /** `{n}` stands for the name of `note`. */
  title: Pair; sub?: Pair; note?: number;
  choices?: Choice[];
  /** What the keys must answer: any key of this pitch class, this key, these in order, or all of these. */
  pc?: number; key?: number; seq?: number[]; set?: number[]; /** Its notes count in any octave. */ loose?: boolean;
  /** Beats of each note, to be tapped. */
  rhythm?: number[];
  staff?: Example; mark?: number[]; sound?: { midi: number[]; at: number; len: number }[];
}
type Dice = () => number;
const WHITE = [60, 62, 64, 65, 67, 69, 71];
const diatonic = (d: number) => 12 * (Math.floor(d / 7) + 1) + [0, 2, 4, 5, 7, 9, 11][d % 7];
export function shuffle<T>(a: readonly T[], dice: Dice = Math.random): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const VALUES: [number, Pair, Pair][] = [[4, ["redonda", "whole note"], ["4 pulsos", "4 beats"]], [2, ["blanca", "half note"], ["2 pulsos", "2 beats"]], [1, ["negra", "quarter note"], ["1 pulso", "1 beat"]], [0.5, ["corchea", "eighth note"], ["Medio pulso", "½ beat"]], [3, ["blanca con puntillo", "dotted half note"], ["3 pulsos", "3 beats"]], [1.5, ["negra con puntillo", "dotted quarter note"], ["1 pulso y medio", "1½ beats"]]];
const RHYTHMS: Record<Level, string[]> = { 1: ["1 1 2", "2 1 1", "1 1 1 1", "2 2", "1 2 1"], 2: ["1 .5 .5 1 1", ".5 .5 1 2", "1 1 .5 .5 1", ".5 .5 .5 .5 2", "2 .5 .5 1"], 3: ["1.5 .5 1 1", ".5 .5 .5 .5 1 1", "1.5 .5 .5 .5 1", "1 1.5 .5 1", ".5 1 .5 2"] };
const INTERVALS: [number, Pair, Level][] = [[4, ["Tercera mayor", "Major third"], 1], [7, ["Quinta justa", "Perfect fifth"], 1], [12, ["Octava", "Octave"], 1], [2, ["Segunda mayor", "Major second"], 2], [5, ["Cuarta justa", "Perfect fourth"], 2], [9, ["Sexta mayor", "Major sixth"], 2], [3, ["Tercera menor", "Minor third"], 3], [10, ["Séptima menor", "Minor seventh"], 3]];
const SCALES: Record<Level, [number, number][]> = { 1: [[60, 1], [55, 1], [53, 1]], 2: [[62, 1], [57, 1], [58, 1]], 3: [[57, 0], [64, 0], [62, 0]] };
const CHORDS: Record<Level, [number, number][]> = { 1: [[60, 0], [65, 0], [55, 0]], 2: [[57, 1], [62, 1], [64, 1]], 3: [[55, 2], [62, 2], [60, 2]] };
const row = (groups: number[][], step = 1.2) => groups.map((midi, i) => ({ midi, at: i * step, len: i === groups.length - 1 ? 2.4 : step }));

export function makeQuestion(type: ExerciseType, level: Level, dice: Dice = Math.random): Question {
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(dice() * a.length)], q = { type, level };
  switch (type) {
    case "find": { const m = level === 3 ? 60 + Math.floor(dice() * 12) : pick(level === 1 ? WHITE.slice(0, 5) : WHITE); return { ...q, pc: m % 12, note: m, title: ["Toca cualquier {n}", "Play any {n}"], sub: ["Vale en cualquier octava.", "Any octave counts."] }; }
    case "name": {
      const m = level === 1 ? pick(WHITE) : pick(level === 2 ? WHITE : [...WHITE, 61, 63, 66, 68, 70]) + pick([-12, 0, 12]), o = new Set([m % 12]), pool = level === 3 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 2, 4, 5, 7, 9, 11];
      while (o.size < 4) o.add(pick(pool));
      return { ...q, note: m, mark: [m], title: ["¿Qué nota es la marcada?", "Which note is marked?"], choices: [...o].sort((a, b) => a - b).map((pc) => ({ pc, ok: pc === m % 12 })) };
    }
    case "treble": case "bass": {
      const [lo, hi] = (type === "treble" ? { 1: [28, 35], 2: [28, 39], 3: [26, 42] } : { 1: [23, 28], 2: [18, 28], 3: [16, 30] })[level], m = diatonic(lo + Math.floor(dice() * (hi - lo + 1))), n = `${written(m)}:4`;
      return { ...q, key: m, note: m, staff: type === "treble" ? { r: n } : { l: n }, title: ["Toca esta nota", "Play this note"], sub: level > 1 ? undefined : type === "treble" ? ["Pista: la clave de sol se enrosca en la línea del sol.", "Hint: the treble clef curls around the G line."] : ["Pista: los dos puntos de la clave abrazan la línea del fa.", "Hint: the clef’s two dots hug the F line."] };
    }
    case "value": {
      const pool = VALUES.slice(0, level === 1 ? 3 : level === 2 ? 4 : 6), v = pick(pool), rest = v[0] < 1 ? " r:.5" : "";
      return { ...q, staff: { r: `B4:${v[0]}${rest}`, time: v[0] === 3 ? [3, 4] : [4, 4] }, title: ["¿Cuánto dura esta figura?", "How long does this note last?"], sub: ["Contando la negra como un pulso.", "Counting the quarter note as one beat."], choices: [...pool].sort((a, b) => b[0] - a[0]).map((x) => ({ ok: x === v, text: x[2] })) };
    }
    case "rhythm": { const p = pick(RHYTHMS[level]).split(" ").map(Number); return { ...q, rhythm: p, staff: { r: p.map((b) => `G4:${b}`).join(" "), bpm: 76 }, title: ["Lee el ritmo y tócalo", "Read the rhythm and tap it"], sub: ["Oirás cuatro pulsos de aviso. Vale cualquier tecla, o la barra espaciadora.", "You will hear four beats to count you in. Any key will do, or the space bar."] }; }
    case "high": { const a = 55 + Math.floor(dice() * 16), k = pick(level === 1 ? [7, 12] : level === 2 ? [3, 4, 5] : [1, 2]) * pick([1, -1]); return { ...q, sound: row([[a], [a + k]]), title: ["¿Cuál suena más aguda?", "Which one sounds higher?"], choices: [{ ok: k < 0, text: ["La primera", "The first"] }, { ok: k > 0, text: ["La segunda", "The second"] }] }; }
    case "interval": { const pool = INTERVALS.filter((x) => x[2] <= level).sort((a, b) => a[0] - b[0]), v = pick(pool), a = 55 + Math.floor(dice() * 10); return { ...q, sound: row([[a], [a + v[0]], [a, a + v[0]]]), title: ["¿Qué distancia hay entre las dos notas?", "How far apart are the two notes?"], sub: ["Primero suenan sueltas y después juntas.", "First you hear them apart, then together."], choices: pool.map((x) => ({ ok: x === v, text: x[1] })) }; }
    case "quality": { const pool: [number, number, Pair][] = [[4, 7, ["Mayor", "Major"]], [3, 7, ["Menor", "Minor"]]]; if (level === 3) pool.push([3, 6, ["Disminuido", "Diminished"]]); const v = pick(pool), a = 55 + Math.floor(dice() * 10), c = [a, a + v[0], a + v[1]]; return { ...q, sound: level === 1 ? row([[c[0]], [c[1]], [c[2]], c], 0.9) : row([c]), title: ["¿Qué clase de acorde es?", "What kind of chord is it?"], sub: ["El mayor suele sonar abierto; el menor, más recogido.", "Major tends to sound open; minor, more inward."], choices: pool.map((x) => ({ ok: x === v, text: x[2] })) }; }
    case "dict": { const S = [60, 62, 64, 65, 67], o = [60]; while (o.length < level + 2) { const k = S.indexOf(o[o.length - 1]) + pick(level === 1 ? [-1, 1] : [-2, -1, 1, 2]); if (S[k]) o.push(S[k]); } return { ...q, seq: o, mark: [60], sound: row(o.map((m) => [m])), title: ["Escucha y repite la melodía", "Listen and play the melody back"], sub: [`Son ${o.length} notas y empieza en el do marcado.`, `It has ${o.length} notes and starts on the marked C.`] }; }
    case "scale": { const [r, major] = pick(SCALES[level]); return { ...q, note: r, mark: [r], seq: (major ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 3, 5, 7, 8, 10, 12]).map((x) => r + x), title: major ? ["Construye la escala de {n} mayor", "Build the {n} major scale"] : ["Construye la escala de {n} menor", "Build the {n} minor scale"], sub: major ? ["Tono, tono, semitono, tono, tono, tono, semitono.", "Whole, whole, half, whole, whole, whole, half."] : ["Tono, semitono, tono, tono, semitono, tono, tono.", "Whole, half, whole, whole, half, whole, whole."] }; }
    case "chord": {
      const [r, k] = pick(CHORDS[level]);
      return { ...q, note: r, mark: [r], set: [[0, 4, 7], [0, 3, 7], [0, 4, 7, 10]][k].map((x) => r + x), title: ([["Construye el acorde de {n} mayor", "Build the {n} major chord"], ["Construye el acorde de {n} menor", "Build the {n} minor chord"], ["Construye el acorde de {n} séptima", "Build the {n} seventh chord"]] as Pair[])[k], sub: ([["Desde la nota marcada: 4 semitonos y luego 3.", "From the marked note: 4 half steps, then 3."], ["Desde la nota marcada: 3 semitonos y luego 4.", "From the marked note: 3 half steps, then 4."], ["Un acorde mayor y, 3 semitonos por encima, la séptima.", "A major chord and, 3 half steps above it, the seventh."]] as Pair[])[k] };
    }
  }
}
/** Follows an answer given on keys. A wrong key never closes the question: `slip` remembers it, and `right` means without any. */
export interface KeyAnswer { hits: number[]; slip: boolean; bad: number | null; done: boolean; right: boolean }
export const START_ANSWER: KeyAnswer = { hits: [], slip: false, bad: null, done: false, right: false };
export function answerKey(q: Question, a: KeyAnswer, midi: number): KeyAnswer {
  if (a.done || q.choices || q.rhythm) return a;
  if (q.pc !== undefined || q.key !== undefined) { const ok = q.pc !== undefined ? midi % 12 === q.pc : midi === q.key; return ok ? { hits: [midi], slip: a.slip, bad: null, done: true, right: !a.slip } : { ...a, slip: true, bad: midi }; }
  const list = q.seq ?? q.set ?? [];
  const ok = q.seq ? midi === q.seq[a.hits.length] : q.loose ? list.some((m) => (m - midi) % 12 === 0) : list.includes(midi);
  if (!ok) return { ...a, bad: midi, slip: true };
  const hits = q.set && a.hits.some((h) => (q.loose ? (h - midi) % 12 === 0 : h === midi)) ? a.hits : [...a.hits, midi], done = hits.length === list.length;
  return { hits, slip: a.slip, bad: null, done, right: done && !a.slip };
}
/** Tapped onsets, in beats from the first one written: every note once and nothing more. */
export function judgeRhythm(rhythm: number[], taps: number[], margin = 0.26) {
  const left = [...taps]; let at = 0;
  const notes = rhythm.map((d) => { let best = -1; left.forEach((x, i) => { if (Math.abs(x - at) <= margin && (best < 0 || Math.abs(x - at) < Math.abs(left[best] - at))) best = i; }); at += d; if (best < 0) return false; left.splice(best, 1); return true; });
  return { notes, extra: left.length, right: notes.every(Boolean) && !left.length };
}
