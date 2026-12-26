/**
 * Technique and reading studies written by the app: five fingers, scales, arpeggios, chords, accompaniments, coordination,
 * rhythm and sight-reading. A study is its id: the same id is always the same music, so its stars and results mean something.
 */
import { MAX_STARS } from "../../shared/stars.ts";
import { analyse, type Technique } from "../engine/difficulty.ts";
import type { Hand, ScoreModel, ScoreNote } from "../engine/model.ts";
import type { Found, Version, Work } from "./library.ts";
import { bars as cut, writeBars, type Bar, type Ev } from "./notation.ts";
import { nameIn } from "./simplify.ts";

type Pair = [es: string, en: string];
export const FAMILIES = ["five", "scale", "arp", "chord", "prog", "coord", "rhythm", "read"] as const;
export type Family = (typeof FAMILIES)[number];
export const FAMILY_NAMES: Record<Family, Pair> = { five: ["Cinco dedos", "Five fingers"], scale: ["Escalas", "Scales"], arp: ["Arpegios", "Arpeggios"], chord: ["Acordes", "Chords"], prog: ["Acompañamientos", "Accompaniments"], coord: ["Coordinación", "Coordination"], rhythm: ["Ritmo", "Rhythm"], read: ["Lectura a primera vista", "Sight-reading"] };
export const FAMILY_WHY: Record<Family, Pair> = {
  five: ["La mano quieta, un dedo por tecla. Es el mejor calentamiento y el primer paso para que todos los dedos suenen igual.", "The hand stays still, one finger to a key. It is the best warm-up and the first step to making every finger sound the same."],
  scale: ["El paso del pulgar, en todas las tonalidades. Una escala limpia hace fácil media partitura.", "Passing the thumb, in every key. A clean scale makes half of any score easy."],
  arp: ["Acordes nota a nota por el teclado. Abren la mano y enseñan dónde está cada acorde.", "Chords spread note by note along the keyboard. They open the hand and teach where each chord lies."],
  chord: ["Las posiciones de cada acorde y cómo se enlazan sin saltos.", "The positions of each chord and how to link them without leaps."],
  prog: ["Las ruedas de acordes de miles de canciones, con el dibujo de cada estilo: balada, pop, vals, blues, jazz.", "The chord loops behind thousands of songs, with the pattern of each style: ballad, pop, waltz, blues, jazz."],
  coord: ["Cada mano hace algo distinto. Primero por separado, luego muy despacio juntas.", "Each hand does something different. First apart, then together, very slowly."],
  rhythm: ["Una sola tecla: toda la atención en cuándo tocar.", "A single key: all your attention on when to play."],
  read: ["Música nueva cada vez, escrita para tu nivel. Mira el conjunto, busca un tempo lento y no te pares.", "New music every time, written for your level. Look it over, choose a slow tempo and do not stop."],
};
const MAJOR = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5], mod = (n: number, m = 12) => ((n % m) + m) % m;
const majorKey = (pc: number) => MAJOR[mod(pc)], minorKey = (pc: number) => (mod(pc) === 3 ? -6 : MAJOR[mod(pc + 3)]);
/** The keys in the order they are usually learnt: the plain ones first. */
export const KEY_ORDER = [0, 7, 5, 2, 10, 9, 3, 4, 8, 11, 1, 6];
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], melodic: [0, 2, 3, 5, 7, 9, 11], pentatonic: [0, 2, 4, 7, 9], pentaminor: [0, 3, 5, 7, 10], blues: [0, 3, 5, 6, 7, 10], chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10] } as const;
export type ScaleKind = keyof typeof SCALE;
export const SCALE_NAMES: Record<ScaleKind, Pair> = { major: ["mayor", "major"], minor: ["menor natural", "natural minor"], harmonic: ["menor armónica", "harmonic minor"], melodic: ["menor melódica", "melodic minor"], pentatonic: ["pentatónica mayor", "major pentatonic"], pentaminor: ["pentatónica menor", "minor pentatonic"], blues: ["de blues", "blues"], chromatic: ["cromática", "chromatic"], dorian: ["dórica", "Dorian"], phrygian: ["frigia", "Phrygian"], lydian: ["lidia", "Lydian"], mixolydian: ["mixolidia", "Mixolydian"] };
const scaleKey = (k: ScaleKind, pc: number) => (k === "major" || k === "pentatonic" || k === "chromatic" ? majorKey(pc) : k === "dorian" ? majorKey(pc - 2) : k === "phrygian" ? majorKey(pc - 4) : k === "lydian" ? majorKey(pc - 5) : k === "mixolydian" ? majorKey(pc - 7) : minorKey(pc));
const CHORD = { "": [0, 4, 7], m: [0, 3, 7], "7": [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7], aug: [0, 4, 8] } as const;
export type ChordKind = keyof typeof CHORD;
export const CHORD_NAMES: Record<ChordKind, Pair> = { "": ["mayor", "major"], m: ["menor", "minor"], "7": ["séptima de dominante", "dominant seventh"], maj7: ["séptima mayor", "major seventh"], m7: ["menor séptima", "minor seventh"], dim: ["disminuido", "diminished"], dim7: ["séptima disminuida", "diminished seventh"], m7b5: ["semidisminuido", "half-diminished"], sus4: ["con cuarta suspendida", "suspended fourth"], aug: ["aumentado", "augmented"] };
const chordKey = (k: ChordKind, pc: number) => (k === "7" ? majorKey(pc + 5) : k === "m" || k === "m7" ? minorKey(pc) : k === "dim" || k === "dim7" ? minorKey(pc + 1) : k === "m7b5" ? minorKey(pc - 2) : majorKey(pc));
const ES: Record<string, string> = { C: "do", D: "re", E: "mi", F: "fa", G: "sol", A: "la", B: "si" };
const letters = (pc: number, key: number) => nameIn(60 + mod(pc), key).replace(/-?\d+$/, "");
const tonic = (pc: number, key: number): Pair => { const n = letters(pc, key), a = n.slice(1).replace(/#/g, "♯").replace(/b/g, "♭"); return [ES[n[0]] + a, n[0] + a]; };
/* What other screens need to speak of the same chords and scales. */
export const CHORD_TONES = CHORD, SCALE_TONES = SCALE, keyOf = (pc: number, minor = false) => (minor ? minorKey(pc) : majorKey(pc));
/** A chord as it is written over a score: letters, whatever the language. */
export const symbolOf = (pc: number, kind: ChordKind, key: number) => `${letters(pc, key).replace(/#/g, "♯").replace(/(?<=.)b/g, "♭")}${kind.replace("b5", "♭5")}`;
export const keyName = (pc: number, minor = false): Pair => tonic(pc, minor ? minorKey(pc) : majorKey(pc));

/* Fingers of the scales as every method prints them. One for each degree inside the scale, and the one it starts with below. */
type Fingers = [cycle: number[], first: number, last?: number];
const C_R: Fingers = [[1, 2, 3, 1, 2, 3, 4], 1, 5], F_R: Fingers = [[1, 2, 3, 4, 1, 2, 3], 1], LONG: Fingers = [[3, 4, 1, 2, 3, 1, 2], 3], C_L: Fingers = [[1, 4, 3, 2, 1, 3, 2], 5], B_L: Fingers = [[1, 3, 2, 1, 4, 3, 2], 4], FLAT_L: Fingers = [[3, 2, 1, 4, 3, 2, 1], 3], FS_L: Fingers = [[4, 3, 2, 1, 3, 2, 1], 4];
const RIGHT: Record<"major" | "minor", Record<number, Fingers>> = {
  major: { 0: C_R, 7: C_R, 2: C_R, 9: C_R, 4: C_R, 11: C_R, 5: F_R, 10: [[4, 1, 2, 3, 1, 2, 3], 2], 3: [[3, 1, 2, 3, 4, 1, 2], 3], 8: LONG, 1: [[2, 3, 1, 2, 3, 4, 1], 2], 6: [[2, 3, 4, 1, 2, 3, 1], 2] },
  minor: { 9: C_R, 4: C_R, 11: C_R, 2: C_R, 7: C_R, 0: C_R, 5: F_R, 10: [[4, 1, 2, 3, 1, 2, 3], 2], 3: [[3, 1, 2, 3, 4, 1, 2], 3], 8: LONG, 1: LONG, 6: LONG },
};
const LEFT: Record<"major" | "minor", Record<number, Fingers>> = {
  major: { 0: C_L, 7: C_L, 2: C_L, 9: C_L, 4: C_L, 5: C_L, 11: B_L, 10: FLAT_L, 3: FLAT_L, 8: FLAT_L, 1: FLAT_L, 6: FS_L },
  minor: { 9: C_L, 4: C_L, 2: C_L, 7: C_L, 0: C_L, 5: C_L, 11: B_L, 6: FS_L, 1: FLAT_L, 8: FLAT_L, 3: [[2, 1, 4, 3, 2, 1, 3], 2], 10: [[2, 1, 3, 2, 1, 4, 3], 2] },
};
/** Finger for each step of a scale, counted from its lowest note; undefined where no method agrees and the app works it out. */
function scaleFingers(k: ScaleKind, pc: number, hand: Hand, steps: number): (number | undefined)[] {
  if (k === "chromatic") return Array.from({ length: steps + 1 }, (_, i) => { const p = mod(pc + i), black = [1, 3, 6, 8, 10].includes(p); return black ? 3 : (hand === "R" ? [0, 5] : [4, 11]).includes(p) ? 2 : 1; });
  if (!["major", "minor", "harmonic"].includes(k) || (k === "minor" && pc === 8 && hand === "L")) return [];
  const [cycle, first, last] = (hand === "R" ? RIGHT : LEFT)[k === "major" ? "major" : "minor"][pc];
  return Array.from({ length: steps + 1 }, (_, i) => (i === 0 ? first : i === steps && last ? last : cycle[i % 7]));
}

interface Made { bars: Bar[]; key: number; bpm: number; hands: "both" | "R" | "L"; title: Pair; about: Pair; techniques: Technique[] }
const LENGTHS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
const hold = (e: Ev, beats: number): Ev[] => { const p: number[] = []; let n = beats; for (const l of LENGTHS) while (n >= l - 1e-6) { p.push(l); n -= l; } return p.map((b, i) => ({ ...e, beats: b, harmony: i ? undefined : e.harmony, finger: i ? undefined : e.finger, fingers: i ? undefined : e.fingers, tie: p.length < 2 || !e.midi.length ? undefined : i === 0 ? "start" : i === p.length - 1 ? "stop" : "both" })); };
const together = (r: Ev[], l: Ev[], beats: number, unit = 4): Bar[] => { const len = (beats * 4) / unit, R = cut(r, len), L = cut(l, len); return Array.from({ length: Math.max(R.length, L.length) }, (_, i) => ({ r: R[i] ?? [{ midi: [], names: [], beats: len }], l: L[i] ?? [{ midi: [], names: [], beats: len }], beats, unit, len })); };
const rest = (beats: number): Ev => ({ midi: [], names: [], beats });
/** A line of notes, the last one held to the end of the bar. */
function run(notes: number[], key: number, each: number, fingers: (number | undefined)[], len = 4): Ev[] {
  const out = notes.map((m, i): Ev => ({ midi: [m], names: [nameIn(m, key)], beats: each, finger: fingers[i] })), before = (notes.length - 1) * each, left = len - (before % len) || len, last = out.pop()!;
  return [...out, ...hold(last, left < 1 - 1e-6 ? left + len : Math.round(left * 24) / 24)];
}
const upDown = <T,>(a: T[]) => [...a, ...a.slice(0, -1).reverse()];
const FIGURE: Record<number, Pair> = { 1: ["negras", "quarter notes"], 2: ["corcheas", "eighth notes"], 3: ["tresillos", "triplets"], 4: ["semicorcheas", "sixteenth notes"] };
const octaves = (n: number): Pair => [n === 1 ? "una octava" : `${n} octavas`, n === 1 ? "one octave" : `${n} octaves`];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Octaves that fill whole beats with each figure. */
export const OCTAVES: Record<number, number[]> = { 1: [1, 2], 2: [1, 2], 3: [3], 4: [2, 4] };
function scale(kind: ScaleKind, pc: number, oct: number, move: "p" | "c", fig: number): Made {
  const S = SCALE[kind] as readonly number[], key = scaleKey(kind, pc), steps = S.length * oct, contrary = move === "c", base = contrary ? 60 + pc : oct > 2 ? (oct > 3 ? 36 : 48) + pc - (pc > 9 ? 12 : 0) : pc < 7 ? 60 + pc : 48 + pc, at = (i: number, set = S) => 12 * Math.floor(i / S.length) + set[i % S.length];
  const idx = Array.from({ length: steps + 1 }, (_, i) => i), going = upDown(idx), down = kind === "melodic" ? SCALE.minor : S, pitch = (n: number, i: number, rising: boolean) => at(n, rising || i === steps ? S : down), fR = scaleFingers(kind, pc, "R", steps), fL = scaleFingers(kind, pc, "L", steps);
  const r = going.map((n, i) => base + pitch(n, i, i <= steps)), l = contrary ? going.map((n, i) => base - 12 - 12 * oct + pitch(steps - n, i, i > steps)) : r.map((m) => m - 12), name = tonic(pc, key);
  // In melodic minor the way down is the natural scale, also for the hand that starts at the top.
  return { bars: together(run(r, key, 1 / fig, going.map((n) => fR[n])), run(l, key, 1 / fig, going.map((n) => fL[contrary ? steps - n : n])), 4), key, bpm: [0, 80, 72, 60, 60][fig], hands: "both", techniques: ["scales"],
    title: [`Escala de ${name[0]} ${SCALE_NAMES[kind][0].replace("de blues", "blues")}`, `${cap(name[1])} ${SCALE_NAMES[kind][1]} scale`], about: [`${octaves(oct)[0]}, ${contrary ? "manos en sentido contrario" : "manos en paralelo"}, ${FIGURE[fig][0]}`, `${octaves(oct)[1]}, hands in ${contrary ? "contrary" : "parallel"} motion, ${FIGURE[fig][1]}`] };
}
function arp(kind: ChordKind, pc: number, oct: number, fig: number): Made {
  const C = CHORD[kind] as readonly number[], key = chordKey(kind, pc), steps = C.length * oct, base = pc < 7 ? 60 + pc : 48 + pc, up = Array.from({ length: steps + 1 }, (_, i) => base + 12 * Math.floor(i / C.length) + C[i % C.length]), r = upDown(up), name = tonic(pc, key), first = `${letters(pc, key)}${kind}`;
  const R = run(r, key, 1 / fig, []); R[0].harmony = first;
  return { bars: together(R, run(r.map((m) => m - 12), key, 1 / fig, []), 4), key, bpm: [0, 76, 66, 56, 52][fig], hands: "both", techniques: ["arpeggios"], title: [`Arpegio de ${name[0]} ${CHORD_NAMES[kind][0]}`, `${cap(name[1])} ${CHORD_NAMES[kind][1]} arpeggio`], about: [`${octaves(oct)[0]}, ${FIGURE[fig][0]}`, `${octaves(oct)[1]}, ${FIGURE[fig][1]}`] };
}
export const FIVE = { step: [0, 1, 2, 3, 4, 3, 2, 1], third: [0, 2, 1, 3, 2, 4, 3, 1], anchor: [0, 4, 1, 4, 2, 4, 3, 4], weave: [0, 1, 0, 2, 1, 2, 3, 4], weak: [4, 3, 4, 2, 3, 2, 3, 1] } as const;
export type FiveKind = keyof typeof FIVE;
export const FIVE_NAMES: Record<FiveKind, Pair> = { step: ["Paso a paso", "Step by step"], third: ["De tercera en tercera", "In thirds"], anchor: ["Con el meñique de apoyo", "Around the fifth finger"], weave: ["Tejido", "Weaving"], weak: ["Cuarto y quinto dedo", "Fourth and fifth fingers"] };
function five(kind: FiveKind, pc: number, minor: boolean, move: "p" | "c", fig: number): Made {
  const S = (minor ? SCALE.minor : SCALE.major).slice(0, 5), key = minor ? minorKey(pc) : majorKey(pc), base = pc < 7 ? 60 + pc : 48 + pc, p = FIVE[kind], line = [...p, ...p, ...p, ...p, kind === "weak" ? 0 : p[0]];
  const r = run(line.map((d) => base + S[d]), key, 1 / fig, line.map((d) => d + 1)), l = line.map((d) => (move === "c" ? 4 - d : d)), left = run(l.map((d) => base - 12 + S[d]), key, 1 / fig, l.map((d) => 5 - d)), name = tonic(pc, key);
  return { bars: together(r, left, 4), key, bpm: fig === 1 ? 84 : 72, hands: "both", techniques: ["stepwise"], title: [`${FIVE_NAMES[kind][0]}, en ${name[0]} ${minor ? "menor" : "mayor"}`, `${FIVE_NAMES[kind][1]}, in ${cap(name[1])} ${minor ? "minor" : "major"}`], about: [`Cinco dedos, ${move === "c" ? "manos en espejo" : "manos en paralelo"}, ${FIGURE[fig][0]}`, `Five fingers, hands ${move === "c" ? "mirrored" : "in parallel"}, ${FIGURE[fig][1]}`] };
}
const ev = (midi: number[], key: number, beats: number, more: Partial<Ev> = {}): Ev => ({ midi, names: midi.map((m) => nameIn(m, key)), beats, ...more });
/** All the positions of a chord up an octave and back: struck together, or broken. */
function inversions(kind: ChordKind, pc: number, how: "block" | "broken"): Made {
  const C = CHORD[kind] as readonly number[], key = chordKey(kind, pc), n = C.length, base = pc < 7 ? 60 + pc : 48 + pc, at = (i: number) => 12 * Math.floor(i / n) + C[i % n], pos = upDown(Array.from({ length: n + 1 }, (_, i) => i)), name = tonic(pc, key), root = letters(pc, key);
  const sign = (i: number) => `${root}${kind}${i % n ? `/${letters(pc + C[i % n], key)}` : ""}`, notes = (i: number, down: number) => Array.from({ length: n }, (_, j) => base + at(i + j) - down);
  const fr = n === 3 ? [[1, 3, 5], [1, 2, 5], [1, 3, 5]] : [[1, 2, 3, 5], [1, 2, 3, 4], [1, 2, 3, 4], [1, 2, 3, 4]], fl = n === 3 ? [[5, 3, 1], [5, 3, 1], [5, 2, 1]] : [[5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1], [5, 3, 2, 1]];
  const hand = (down: number, f: number[][]) => pos.flatMap((i, k): Ev[] => {
    const harmony = down ? undefined : sign(i), m = notes(i, down), g = f[i % n]; if (how === "block") return [ev(m, key, k === pos.length - 1 ? 4 - ((k * 2) % 4) : 2, { fingers: g, harmony })];
    const line = n === 3 ? [0, 1, 2, 1] : [0, 1, 2, 3], half = line.map((j, q) => ev([m[j]], key, 0.5, { finger: g[j], harmony: q ? undefined : harmony })); return k === pos.length - 1 ? [...half, ev(m, key, k % 2 ? 4 : 2, {})] : half;
  });
  return { bars: together(hand(0, fr), hand(12, fl), 4), key, bpm: how === "block" ? 72 : 66, hands: "both", techniques: [how === "block" ? "chords" : "arpeggios"], title: [`Inversiones de ${name[0]} ${CHORD_NAMES[kind][0]}`, `${cap(name[1])} ${CHORD_NAMES[kind][1]} inversions`], about: [how === "block" ? "Todas las posiciones, notas a la vez" : "Todas las posiciones, nota a nota", how === "block" ? "Every position, notes together" : "Every position, note by note"] };
}

/* Chord loops: distance from the tonic, kind of chord and, sometimes, another bass. */
type Step = [number, ChordKind, number?];
interface Loop { name: Pair; minor?: boolean; steps: Step[]; meter?: 3; end?: Step; blues?: boolean }
const LOOPS = {
  three: { name: ["Tres acordes: I, IV, V", "Three chords: I, IV, V"], steps: [[0, ""], [5, ""], [7, ""], [0, ""]] }, pop: { name: ["Pop: I, V, vi, IV", "Pop: I, V, vi, IV"], steps: [[0, ""], [7, ""], [9, "m"], [5, ""]] }, ballad: { name: ["Balada: vi, IV, I, V", "Ballad: vi, IV, I, V"], steps: [[9, "m"], [5, ""], [0, ""], [7, ""]] },
  fifties: { name: ["Años cincuenta: I, vi, IV, V", "Fifties: I, vi, IV, V"], steps: [[0, ""], [9, "m"], [5, ""], [7, ""]] }, canon: { name: ["El canon: ocho acordes", "The canon: eight chords"], steps: [[0, ""], [7, ""], [9, "m"], [4, "m"], [5, ""], [0, ""], [5, ""], [7, ""]] }, slash: { name: ["Bajo que desciende", "Descending bass"], steps: [[0, ""], [7, "", 11], [9, "m"], [0, "", 7], [5, ""], [0, "", 4], [2, "m"], [7, ""]] },
  minor: { name: ["Menor: i, iv, V7, i", "Minor: i, iv, V7, i"], minor: true, steps: [[0, "m"], [5, "m"], [7, "7"], [0, "m"]] }, andalusian: { name: ["Cadencia andaluza", "Andalusian cadence"], minor: true, steps: [[0, "m"], [10, ""], [8, ""], [7, ""]], end: [0, "m"] }, epic: { name: ["Épica: i, VI, III, VII", "Epic: i, VI, III, VII"], minor: true, steps: [[0, "m"], [8, ""], [3, ""], [10, ""]], end: [0, "m"] },
  blues: { name: ["Blues de doce compases", "Twelve-bar blues"], blues: true, steps: [[0, "7"], [5, "7"], [0, "7"], [0, "7"], [5, "7"], [5, "7"], [0, "7"], [0, "7"], [7, "7"], [5, "7"], [0, "7"], [7, "7"]], end: [0, "7"] }, twofive: { name: ["Jazz: ii, V, I", "Jazz: ii, V, I"], steps: [[2, "m7"], [7, "7"], [0, "maj7"], [0, "maj7"]] }, turnaround: { name: ["Jazz: I, vi, ii, V", "Jazz: I, vi, ii, V"], steps: [[0, "maj7"], [9, "m7"], [2, "m7"], [7, "7"]], end: [0, "maj7"] }, minortwofive: { name: ["Jazz menor: ii, V, i", "Minor jazz: ii, V, i"], minor: true, steps: [[2, "m7b5"], [7, "7"], [0, "m7"], [0, "m7"]] },
} satisfies Record<string, Loop>;
export type LoopKind = keyof typeof LOOPS;
export const LOOP_NAMES = Object.fromEntries(Object.entries(LOOPS).map(([k, v]) => [k, v.name])) as Record<LoopKind, Pair>;
export const isMinorLoop = (k: LoopKind) => Boolean((LOOPS[k] as Loop).minor);
export const STYLES = ["whole", "pulse", "pop", "broken", "alberti", "waltz", "ballad", "charleston", "boogie"] as const;
export type StyleKind = (typeof STYLES)[number];
export const STYLE_NAMES: Record<StyleKind, Pair> = { whole: ["Acordes largos", "Long chords"], pulse: ["A pulso", "On the beat"], pop: ["Bajo y acorde", "Bass and chord"], broken: ["Acorde partido", "Broken chord"], alberti: ["Bajo de Alberti", "Alberti bass"], waltz: ["Vals", "Waltz"], ballad: ["Balada", "Ballad"], charleston: ["Charlestón", "Charleston"], boogie: ["Boogie", "Boogie"] };
function loop(kind: LoopKind, style: StyleKind, pc: number, times?: number): Made {
  const L = LOOPS[kind] as Loop, key = L.minor ? minorKey(pc) : majorKey(pc), last = L.steps[L.steps.length - 1], rounds = times ?? (L.steps.length >= 8 ? 1 : 2), seq = Array.from({ length: rounds }, () => L.steps).flat(), end: Step | null = last[0] === 0 ? null : (L.end ?? [0, L.minor ? "m" : ""]), all = end ? [...seq, end] : seq, three = style === "waltz", len = three ? 3 : 4; let mid = 64;
  const r: Ev[] = [], l: Ev[] = [];
  all.forEach(([d, k, b], i) => {
    // Each chord takes the position nearest to the one before, so that the hand hardly moves.
    const root = pc + d, C = CHORD[k] as readonly number[], low = mod(pc + (b ?? d)), bass = 36 + low + (low < 4 && style !== "ballad" ? 12 : 0), floor = style === "ballad" ? Math.max(57, bass + 17) : style === "broken" || style === "alberti" ? Math.max(57, bass + 13) : Math.max(54, bass + 10);
    const options = C.map((_, v) => { const p = C.map((x, j) => x + (j < v ? 12 : 0)).sort((a, c) => a - c).map((x) => x + mod(root)); return [48, 60, 72].map((o) => p.map((x) => x + o)); }).flat().filter((p) => p[0] >= floor && p[p.length - 1] <= floor + 23), v = options.sort((a, c) => Math.abs(a.reduce((s, x) => s + x, 0) / a.length - mid) - Math.abs(c.reduce((s, x) => s + x, 0) / c.length - mid))[0]; mid = (v.reduce((s, x) => s + x, 0) / v.length) * 0.7 + 66 * 0.3;
    const symbol = `${letters(root, key)}${k}${b === undefined ? "" : `/${letters(pc + b, key)}`}`, H = { harmony: symbol }, five = bass + (b === undefined ? (k === "m7b5" || k === "dim" ? 6 : 7) : 12), over = bass + 12, third = over + (b === undefined ? C[1] : 0), at = (m: number[], beats: number, more: Partial<Ev> = {}) => ev(m, key, beats, more);
    if (i === all.length - 1) { r.push(...hold(at(v, len, H), len)); l.push(...hold(at([bass], len), len)); return; }
    switch (style) {
      case "whole": r.push(at(v, 4, H)); l.push(at([bass], 4)); break;
      case "pulse": r.push(at(v, 1, H), at(v, 1), at(v, 1), at(v, 1)); l.push(at([bass], 2), at([bass], 2)); break;
      case "pop": r.push({ ...rest(1), ...H }, at(v, 1), rest(1), at(v, 1)); l.push(at([bass], 2), at([five], 2)); break;
      case "broken": r.push(at(v, 4, H)); l.push(...[bass, five, over, five, bass, five, over, five].map((m) => at([m], 0.5))); break;
      case "alberti": { const above = [...C, ...C.map((x) => x + 12)].map((x) => x + mod(root) + 24).flatMap((x) => [x, x + 12, x + 24]).filter((x) => x > bass && x <= bass + 11).filter((x, n, z) => z.indexOf(x) === n).sort((p, q) => p - q), a = [bass, above[above.length - 1], above[0], above[above.length - 1]]; r.push(at([v[v.length - 1]], 2, H), at([v[v.length - 2]], 2)); l.push(...[...a, ...a].map((m) => at([m], 0.5))); break; }
      case "waltz": r.push({ ...rest(1), ...H }, at(v, 1), at(v, 1)); l.push(at([i % 2 && L.steps[(i - 1) % L.steps.length]?.[0] === d ? five : bass], 3)); break;
      case "ballad": r.push(at(v, 1, H), at(v, 1), at(v, 1), at(v, 1)); l.push(at([bass], 0.5), at([five], 0.5), at([b === undefined ? third : over], 1), at([five], 1), at([over], 1)); break;
      case "charleston": r.push(at(v, 1.5, H), at(v, 0.5), rest(2)); l.push(at([bass], 2), at([five], 2)); break;
      case "boogie": r.push(at(v, 2, H), at(v, 2)); l.push(...[7, 7, 9, 9, 7, 7, 9, 9].map((x) => at([bass, bass + x], 0.5))); break;
    }
  });
  const name = tonic(pc, key), mode: Pair = L.minor ? ["menor", "minor"] : ["mayor", "major"];
  return { bars: together(r, l, len), key, bpm: { whole: 76, pulse: 84, pop: 96, broken: 76, alberti: 84, waltz: 120, ballad: 72, charleston: 104, boogie: 112 }[style], hands: "both", techniques: style === "alberti" || style === "broken" ? ["chords", "arpeggios"] : ["chords"], title: [`${L.name[0]}, en ${name[0]} ${mode[0]}`, `${L.name[1]}, in ${cap(name[1])} ${mode[1]}`], about: [`Estilo: ${STYLE_NAMES[style][0].toLowerCase()}`, `Style: ${STYLE_NAMES[style][1].toLowerCase()}`] };
}

/* Two hands with different jobs. Degrees of a scale and lengths: "0:1 2:.5". */
const COORD: { name: Pair; r: string; l: string }[] = [
  { name: ["Melodía sobre notas largas", "Melody over long notes"], r: "0:1 1:1 2:1 3:1 | 4:2 2:2 | 3:1 2:1 1:1 2:1 | 0:4", l: "0:4 | 4:4 | 4:4 | 0:4" },
  { name: ["Se turnan", "Taking turns"], r: "0:1 2:1 4:2 | r:4 | 4:1 3:1 1:2 | 0:4", l: "r:4 | 0:1 2:1 4:2 | 4:4 | 0:4" },
  { name: ["Corcheas sobre blancas", "Eighths over halves"], r: "0:.5 1:.5 2:.5 1:.5 2:.5 3:.5 4:.5 3:.5 | 4:.5 2:.5 3:.5 1:.5 2:.5 0:.5 1:1 | 0:.5 1:.5 2:.5 3:.5 4:.5 3:.5 2:.5 1:.5 | 0:4", l: "0:2 4:2 | 3:2 4:2 | 0:2 4:2 | 0:4" },
  { name: ["Ahora corre la izquierda", "Now the left one runs"], r: "4:2 2:2 | 3:2 1:2 | 4:2 3:2 | 0:4", l: "0:.5 1:.5 2:.5 1:.5 0:.5 1:.5 2:.5 4:.5 | 3:.5 2:.5 1:.5 2:.5 4:.5 3:.5 2:.5 1:.5 | 0:.5 2:.5 1:.5 3:.5 2:.5 4:.5 3:.5 1:.5 | 0:4" },
  { name: ["Puntillo contra pulso", "Dotted against the beat"], r: "0:1.5 1:.5 2:1 4:1 | 3:1.5 2:.5 1:2 | 2:1.5 3:.5 4:1 1:1 | 0:4", l: "0:1 4:1 2:1 4:1 | 3:1 4:1 1:1 4:1 | 0:1 4:1 2:1 4:1 | 0:4" },
  { name: ["Uno ligado y otro picado", "One smooth, one short"], r: "0:1' 1:1' 2:1' 3:1' | 4:1' 3:1' 2:1' 1:1' | 2:1' 4:1' 3:1' 1:1' | 0:4", l: "(0:2 2:2 | 4:2 1:2) | (0:2 4:2 | 0:4)" },
  { name: ["A contratiempo", "Off the beat"], r: "r:.5 2:.5 r:.5 2:.5 r:.5 4:.5 r:.5 4:.5 | r:.5 3:.5 r:.5 3:.5 r:.5 1:.5 r:.5 1:.5 | r:.5 2:.5 r:.5 4:.5 r:.5 3:.5 r:.5 1:.5 | 0:4", l: "0:1 4:1 0:1 4:1 | 3:1 4:1 3:1 4:1 | 0:1 4:1 0:1 4:1 | 0:4" },
  { name: ["Síncopa", "Syncopation"], r: "0:.5 2:1 4:.5 3:.5 2:1 1:.5 | 2:.5 3:1 4:.5 2:2 | 4:.5 3:1 2:.5 3:.5 1:1 1:.5 | 0:4", l: "0:1 0:1 4:1 4:1 | 3:1 3:1 4:1 4:1 | 0:1 0:1 4:1 4:1 | 0:4" },
  { name: ["Tres contra uno", "Three against one"], r: "0:t 1:t 2:t 3:t 2:t 1:t 2:t 3:t 4:t 3:t 2:t 1:t | 2:t 1:t 0:t 1:t 2:t 3:t 4:t 3:t 2:t 3:t 2:t 1:t | 0:4", l: "0:1 4:1 2:1 4:1 | 0:1 4:1 3:1 4:1 | 0:4" },
  { name: ["Tres contra dos", "Three against two"], r: "0:t 1:t 2:t 3:t 2:t 1:t 2:t 3:t 4:t 3:t 2:t 1:t | 2:t 1:t 0:t 1:t 2:t 3:t 4:t 3:t 2:t 3:t 2:t 1:t | 0:4", l: "0:.5 4:.5 2:.5 4:.5 0:.5 4:.5 2:.5 4:.5 | 0:.5 4:.5 2:.5 4:.5 3:.5 4:.5 1:.5 4:.5 | 0:4" },
  { name: ["Dos contra tres", "Two against three"], r: "0:.5 1:.5 2:.5 3:.5 4:.5 3:.5 2:.5 1:.5 | 2:.5 4:.5 3:.5 2:.5 1:.5 2:.5 3:.5 1:.5 | 0:4", l: "0:t 2:t 4:t 0:t 2:t 4:t 0:t 2:t 4:t 0:t 2:t 4:t | 1:t 3:t 4:t 1:t 3:t 4:t 0:t 2:t 4:t 1:t 3:t 4:t | 0:4" },
];
export const COORD_NAMES = COORD.map((x) => x.name);
function coord(n: number, pc: number): Made {
  const x = COORD[n], key = majorKey(pc), base = pc < 7 ? 60 + pc : 48 + pc;
  const line = (s: string, low: number, f: (d: number) => number) => { let slur = false; const all = s.split(/\s+/).filter((w) => w !== "|").map((w): Ev => { const slurOn = w[0] === "(" && !slur, slurOff = w.endsWith(")"); if (slurOn) slur = true; if (slurOff) slur = false; const [d, b] = w.replace(/[()']/g, "").split(":"), beats = b === "t" ? 1 / 3 : Number(b); return d === "r" ? rest(beats) : ev([low + SCALE.major[Number(d)]], key, beats, { staccato: w.includes("'"), slurOn, slurOff }); }); let before = -1; for (const e of all) { if (!e.midi.length) continue; const d = SCALE.major.indexOf((e.midi[0] - low) as never); if (d !== before && before < 0) e.finger = f(d); before = d; } return [...all, ...all.map((e) => ({ ...e }))]; };
  const name = tonic(pc, key); return { bars: together(line(x.r, base, (d) => d + 1), line(x.l, base - 12, (d) => 5 - d), 4), key, bpm: 66, hands: "both", techniques: ["independence"], title: [`${x.name[0]}, en ${name[0]} mayor`, `${x.name[1]}, in ${cap(name[1])} major`], about: ["Manos independientes, sin mover la posición", "Independent hands, without changing position"] };
}

const dice = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/* Rhythm cells by level; negative numbers are rests, "t" three to a beat. */
const T = [1 / 3, 1 / 3, 1 / 3], CELLS: number[][][] = [
  [[1, 1], [2], [1, 1]], [[1, 1], [2], [1, -1], [0.5, 0.5, 1], [1, 0.5, 0.5]], [[0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5], [1.5, 0.5], [1, 0.5, 0.5], [-1, 1]], [[1.5, 0.5], [0.5, 1, 0.5], [-0.5, 0.5, 1], [0.5, 0.5, -0.5, 0.5], [...T, 1]],
  [[0.5, 1, 0.5], [0.25, 0.25, 0.25, 0.25, 1], [0.5, 0.25, 0.25, 1], [-0.5, 0.5, 0.5, 0.5], [...T, 0.5, 0.5]], [[0.75, 0.25, 1], [0.25, 0.25, 0.5, 0.5, 0.5], [0.25, 0.5, 0.25, 1], [0.5, 1, 0.5], [-0.5, 0.25, 0.25, 1], [...T, ...T]] ];
export const RHYTHM_LEVELS = CELLS.length;
function rhythm(level: number, seed: number): Made {
  const r = dice(seed * 31 + level), pick = <X,>(a: readonly X[]) => a[Math.floor(r() * a.length)], C = CELLS[level - 1], R: Ev[] = []; let before: number[] | null = null;
  for (let b = 0; b < 7; b++) for (let h = 0; h < 2; h++) { let c = pick(C); if (c === before) c = pick(C); before = c; if (!b && !h && c[0] < 0) c = C[0]; for (const x of c) R.push(x < 0 ? rest(-x) : ev([67], 0, x)); }
  R.push(ev([67], 0, 4)); const L = level >= 3 ? Array.from({ length: 28 }, () => ev([48], 0, 1)).concat(ev([48], 0, 4)) : [];
  return { bars: together(R, L, 4), key: 0, bpm: 72, hands: L.length ? "both" : "R", techniques: [], title: [`Ritmo, nivel ${level}`, `Rhythm, level ${level}`], about: L.length ? ["Una tecla para el ritmo y la otra mano marca el pulso", "One key for the rhythm while the other hand keeps the beat"] : ["Una sola tecla, ocho compases", "A single key, eight bars"] };
}
export const READ_LEVELS = 8;
const READ_KEYS = [[0], [0], [0, 1, -1], [0, 1, -1, 2], [1, -1, 2, -2], [2, -2, 3, -3], [3, -3, 2, -2, 4], [-4, 4, 3, -3, 5]];
function reading(level: number, seed: number): Made {
  const r = dice(seed * 131 + level), pick = <X,>(a: readonly X[]) => a[Math.floor(r() * a.length)], key = pick(READ_KEYS[level - 1]), minor = level >= 4 && r() < 0.3, pc = mod(key * 7 + (minor ? 9 : 0)), three = level >= 3 && r() < 0.35, len = three ? 3 : 4, S = minor ? SCALE.minor : SCALE.major;
  const base = pc < 7 ? 60 + pc : 48 + pc, note = (d: number) => base + 12 * Math.floor(d / 7) + S[mod(d, 7)], span = level <= 3 ? [0, 4] : level <= 5 ? [-1, 7] : [-3, 9], N = level <= 2 ? 8 : 8;
  // An ordinary eight-bar sentence: open at the fourth bar, closed at the last.
  const plan = pick([[0, 3, 0, 4, 0, 3, 4, 0], [0, 0, 3, 4, 0, 5, 4, 0], [0, 4, 0, 4, 3, 0, 4, 0], [0, 5, 3, 4, 0, 3, 4, 0]]), figures: number[][] = three ? (level <= 3 ? [[1, 1, 1], [2, 1]] : [[1, 1, 1], [2, 1], [1.5, 0.5, 1], [1, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]]) : [[[1, 1, 1, 1], [2, 2], [1, 1, 2]], [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1]], [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1]], [[1, 1, 0.5, 0.5, 1], [0.5, 0.5, 1, 2], [1, 1, 1, 1]], [[1.5, 0.5, 1, 1], [1, 0.5, 0.5, 1, 1], [0.5, 0.5, 0.5, 0.5, 2]], [[1.5, 0.5, 1, 1], [0.5, 1, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 1, 1]], [[1, 0.5, 0.5, 1.5, 0.5], [0.5, 0.25, 0.25, 1, 2], [0.5, 1, 0.5, 1, 1]], [[0.75, 0.25, 1, 0.5, 0.5, 1], [0.25, 0.25, 0.5, 1, 0.5, 0.5, 1], [0.5, 1, 0.5, 1, 1]]][level - 1];
  const R: Ev[] = [], L: Ev[] = [], motif = pick(figures), tones = (c: number) => [c, c + 2, c + 4]; let d = pick([0, 2, 4]);
  for (let b = 0; b < N; b++) {
    const c = plan[b], swap = level === 2 && (b % 4 === 1 || b % 4 === 2), fig = b === N - 1 ? [len] : b === 3 ? (three ? [2, 1] : [2, 2]) : b % 2 === 0 ? motif : pick(figures), line: Ev[] = []; let at = 0;
    for (const [i, x] of fig.entries()) {
      if (b === N - 1) d = span[1] > 5 && d > 4 ? 7 : 0;
      else if (at % 2 === 0 && !(b === 0 && i === 0)) { const near = tones(c).flatMap((k) => [k - 7, k, k + 7]).filter((k) => k >= span[0] && k <= span[1] && (level < 4 || k !== d)); d = near.sort((p, q) => Math.abs(p - d) - Math.abs(q - d) + (r() - 0.5))[0] ?? d; }
      else if (i) { const jump = level >= 3 && r() < 0.12 + level * 0.03 ? 2 : 1, way = d >= span[1] ? -1 : d <= span[0] ? 1 : r() < 0.5 ? 1 : -1; d = Math.max(span[0], Math.min(span[1], d + way * jump)); }
      // The leading note is raised in the dominant bars of a minor key.
      const raised = minor && c === 4 && mod(d, 7) === 6 ? 1 : 0; line.push(...hold(ev([note(d) + raised], key, x), x)); at += x;
    }
    const lowest = base - 12, low = (k: number) => { let m = lowest + S[mod(k, 7)]; if (m > base - 7) m -= 12; return m + (minor && c === 4 && mod(k, 7) === 6 ? 1 : 0); }, end = b === N - 1;
    let left: Ev[] = [rest(len)];
    if (swap) left = line.map((e) => (e.midi.length ? ev([e.midi[0] - 12], key, e.beats, { tie: e.tie }) : e));
    else if (level >= 3) {
      const [x, y, z] = tones(c).map(low);
      if (level === 3 || end) left = hold(ev([x], key, len), len); else if (level === 4) left = three ? [ev([x], key, 3)] : [ev([x], key, 2), ev([z], key, 2)];
      else if (level === 5) left = three ? [ev([x], key, 1), ev([z], key, 1), ev([z], key, 1)] : [ev([x], key, 1), ev([z], key, 1), ev([y], key, 1), ev([z], key, 1)];
      else if (level === 6) { const pair = [x, z].sort((p, q) => p - q); left = three ? [ev([x], key, 1), ev(pair, key, 2)] : [ev([x], key, 2), ev(pair, key, 2)]; }
      else { const a = [x, z, y, z]; left = (three ? [...a, x, z] : [...a, ...a]).map((m) => ev([m], key, 0.5)); }
    }
    R.push(...(swap ? [rest(len)] : line)); L.push(...left);
  }
  const name = tonic(pc, key); return { bars: together(R, L, len), key, bpm: [66, 66, 69, 69, 72, 72, 72, 76][level - 1], hands: level === 1 ? "R" : "both", techniques: level >= 7 ? ["arpeggios"] : ["stepwise"], title: [`Lectura, nivel ${level}`, `Sight-reading, level ${level}`], about: [`Ocho compases nuevos, en ${name[0]} ${minor ? "menor" : "mayor"}`, `Eight new bars, in ${cap(name[1])} ${minor ? "minor" : "major"}`] };
}

export const PREFIX = "st.";
export const isStudy = (id: string) => id.startsWith(PREFIX);
const int = (s: string | undefined, a: number, b: number) => { const n = Number(s); if (!s || !Number.isInteger(n) || n < a || n > b) throw new Error("study"); return n; };
const one = <K extends string>(s: string | undefined, o: object | readonly K[]): K => { if (s === undefined || !(Array.isArray(o) ? o.includes(s as K) : Object.hasOwn(o, s))) throw new Error("study"); return s as K; };
/** Ids: st.scale.major.0.2.p.2 · st.arp.m.9.2.3 · st.five.step.0.M.p.1 · st.chord.7.7.block · st.prog.pop.ballad.0 · st.jam.blues.boogie.0 · st.coord.3.0 · st.rhythm.2.17 · st.read.4.33 */
function make(id: string): Made {
  const [, family, a, b, c, d, e] = id.split(".");
  switch (family) {
    case "scale": { const fig = int(e, 1, 4), oct = int(c, 1, 4); if (!OCTAVES[fig].includes(oct) || (d === "c" && oct > 2)) throw new Error("study"); return scale(one<ScaleKind>(a, SCALE), int(b, 0, 11), oct, one<"p" | "c">(d, ["p", "c"]), fig); }
    case "arp": { const k = one<ChordKind>(a, CHORD), fig = int(d, 1, 4); if ((fig === 3) !== (CHORD[k].length === 3) && fig > 2) throw new Error("study"); return arp(k, int(b, 0, 11), int(c, 1, 2), fig); }
    case "five": return five(one<FiveKind>(a, FIVE), int(b, 0, 11), one(c, ["M", "m"]) === "m", one<"p" | "c">(d, ["p", "c"]), int(e, 1, 2));
    case "chord": return inversions(one<ChordKind>(a, CHORD), int(b, 0, 11), one<"block" | "broken">(c, ["block", "broken"]));
    case "prog": return loop(one<LoopKind>(a, LOOPS), one<StyleKind>(b, STYLES), int(c, 0, 11));
    case "jam": { const k = one<LoopKind>(a, LOOPS), m = loop(k, one<StyleKind>(b, STYLES), int(c, 0, 11), LOOPS[k].steps.length >= 8 ? 4 : 8); return { ...m, title: [`Improvisa: ${m.title[0]}`, `Improvise: ${m.title[1]}`] }; }
    case "coord": return coord(int(a, 0, COORD.length - 1), int(b, 0, 11));
    case "rhythm": return rhythm(int(a, 1, RHYTHM_LEVELS), int(b, 0, 1e6));
    case "read": return reading(int(a, 1, READ_LEVELS), int(b, 0, 1e6));
    default: throw new Error("study");
  }
}
export function studyXml(id: string): string { const m = make(id); return writeBars(m.bars, { key: m.key, bpm: m.bpm, title: m.title[1], hands: m.hands }); }
/** What a study plays, without engraving it: enough to measure it. */
export function studyModel(id: string): ScoreModel {
  const m = make(id), per = 60000 / m.bpm, notes: ScoreNote[] = [], measures: ScoreModel["measures"] = []; let q = 0;
  for (const [i, b] of m.bars.entries()) {
    measures.push({ id: `m${i}`, written: i, label: String(i + 1), q, ms: q * per, beats: b.beats, unit: b.unit });
    for (const [hand, line] of [["R", b.r], ["L", b.l]] as [Hand, Ev[]][]) { let at = q; for (const e of line) { for (const midi of e.midi) { const before = e.tie === "stop" || e.tie === "both" ? [...notes].reverse().find((n) => n.hand === hand && n.midi === midi && Math.abs(n.q + n.dq - at) < 0.01) : undefined; if (before) { before.dq += e.beats; before.dms += e.beats * per; } else notes.push({ id: `n${notes.length}`, q: at, dq: e.beats, ms: at * per, dms: e.beats * per, midi, hand, m: i, vel: 74 }); } at += e.beats; } }
    q += b.len;
  }
  notes.sort((x, y) => x.q - y.q || x.midi - y.midi);
  return { notes, measures, pedal: [], tempo: [{ q: 0, ms: 0, bpm: m.bpm }], totalQ: q, totalMs: q * per, hands: (["R", "L"] as Hand[]).filter((h) => notes.some((n) => n.hand === h)), writtenMeasures: m.bars.length, key: m.key };
}
const kept = new Map<string, Found | null>();
/** A study as one more piece, so that practice, results and stars work as with any score. Null when the id is not one. */
export function studyFound(id: string): Found | null {
  if (!isStudy(id)) return null;
  let f = kept.get(id); if (f !== undefined) return f;
  try {
    const m = make(id), a = analyse(studyModel(id)), n = make(id).title;
    const version: Version = { id, title: n[0], by: "Nodus Harmonia", url: "", license: "", arranger: "", size: 0, level: a.level, levelR: a.levelR, levelL: a.levelL, seconds: a.seconds, bars: a.bars, notes: a.notes, hands: a.hands, key: m.key, bpm: a.bpm, beats: a.beats, unit: a.unit, techniques: m.techniques.length ? m.techniques : a.techniques, low: a.low, high: a.high };
    const work: Work = { id, es: m.title[0], en: m.title[1], genre: "study", rank: 0, originEs: cap(m.about[0]), originEn: cap(m.about[1]), versions: [version], incipit: a.incipit.slice(0, 28) };
    f = { work, version };
  } catch { f = null; }
  if (kept.size > 2000) kept.clear(); kept.set(id, f); return f;
}
/** The way through: from the first five notes to four octaves, a little of each thing at every level. */
export function programme(): string[] {
  const key = (n: number) => KEY_ORDER.slice(0, n), minors = [9, 4, 2, 7, 0, 11, 5, 6, 1, 10, 3, 8];
  return [
    ...["step", "third", "weave"].map((k) => `st.five.${k}.0.M.p.1`), "st.five.step.7.M.p.1", "st.five.step.5.M.p.1", "st.five.step.0.M.c.1", "st.five.step.9.m.p.1", "st.five.anchor.0.M.p.2", "st.five.weave.7.M.p.2", "st.five.weak.0.M.p.2", "st.five.third.2.M.c.2", "st.five.weak.9.m.c.2",
    ...key(6).map((k) => `st.scale.major.${k}.1.p.1`), ...key(6).map((k) => `st.scale.major.${k}.1.c.1`), ...minors.slice(0, 5).map((k) => `st.scale.harmonic.${k}.1.p.1`), ...key(12).map((k) => `st.scale.major.${k}.2.p.2`), ...minors.map((k) => `st.scale.harmonic.${k}.2.p.2`), ...[0, 7, 2].map((k) => `st.scale.major.${k}.2.c.2`), ...minors.slice(0, 6).map((k) => `st.scale.melodic.${k}.2.p.2`), "st.scale.pentatonic.0.1.p.1", "st.scale.pentaminor.9.2.p.2", "st.scale.blues.0.1.p.2", "st.scale.blues.9.2.p.2", "st.scale.chromatic.0.1.p.2", "st.scale.chromatic.0.2.p.4", ...key(12).map((k) => `st.scale.major.${k}.4.p.4`),
    ...[0, 7, 5, 2].map((k) => `st.arp..${k}.1.1`), ...[9, 4, 2].map((k) => `st.arp.m.${k}.1.1`), ...key(12).map((k) => `st.arp..${k}.2.2`), ...minors.slice(0, 6).map((k) => `st.arp.m.${k}.2.2`), ...[7, 0, 2, 9].map((k) => `st.arp.7.${k}.2.4`), "st.arp.dim7.11.2.4", "st.arp.maj7.0.2.4", ...[0, 7, 5].map((k) => `st.arp..${k}.2.3`),
    ...[0, 5, 7].map((k) => `st.chord..${k}.block`), ...[9, 2, 4].map((k) => `st.chord.m.${k}.block`), ...[0, 7, 2].map((k) => `st.chord..${k}.broken`), "st.chord.7.7.block", "st.chord.7.0.broken", "st.chord.maj7.0.block", "st.chord.m7.2.block", "st.chord.dim.11.block", "st.chord.dim7.11.broken",
    "st.prog.three.whole.0", "st.prog.three.pulse.7", "st.prog.pop.whole.0", "st.prog.pop.pulse.7", "st.prog.fifties.pop.0", "st.prog.ballad.broken.0", "st.prog.three.waltz.5", "st.prog.minor.whole.9", "st.prog.minor.waltz.2", "st.prog.canon.whole.2", "st.prog.canon.alberti.0", "st.prog.slash.pulse.0", "st.prog.andalusian.pop.9", "st.prog.epic.ballad.9", "st.prog.pop.ballad.2", "st.prog.blues.pop.0", "st.prog.blues.boogie.0", "st.prog.twofive.whole.0", "st.prog.twofive.charleston.5", "st.prog.turnaround.charleston.0", "st.prog.minortwofive.whole.0",
    ...COORD.map((_, i) => `st.coord.${i}.0`), "st.coord.2.7", "st.coord.4.5", "st.coord.7.2",
  ];
}
/** The one after this in the programme; none after the last, or for a study made to order. */
export function nextInOrder(id: string): string | undefined { const all = programme(), i = all.indexOf(id); return i < 0 ? undefined : all[i + 1]; }
/** What to do next: first what is half learnt, then something new just at the player's level, turning through the families. */
export function nextStudy(stars: Map<string, number>, level: number, day: number, families: readonly string[] = FAMILIES): string {
  const all = programme().map((id) => ({ id, f: id.split(".")[1], v: studyFound(id)!.version })).filter((x) => families.includes(x.f)), order = families.filter((f) => f !== "rhythm" && f !== "read"), want = order[day % Math.max(1, order.length)];
  const cost = (x: (typeof all)[number]) => { const s = stars.get(x.id); return Math.abs(x.v.level - level) * (x.v.level > level + 0.5 ? 1.8 : 1) + (x.f === want ? 0 : 1.5) - (s === undefined ? 0 : 0.8); };
  const open = all.filter((x) => stars.get(x.id) !== MAX_STARS); return (open.length ? open : all).sort((x, y) => cost(x) - cost(y))[0].id;
}
