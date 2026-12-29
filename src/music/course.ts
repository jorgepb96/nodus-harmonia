import { PART1 } from "./course1.ts";
import { PART2 } from "./course2.ts";
import { PART3 } from "./course3.ts";
import { PART4 } from "./course4.ts";
import { PART5 } from "./course5.ts";
import { PART6 } from "./course6.ts";
import { PART7 } from "./course7.ts";
import { FINGERING, LONGER, MOVING } from "./course8.ts";
import { BEAT, bass, clefs, FINGERS, KEYS, LATER, PAIRS, RHYTHM, STAFF, TOGETHER, TRAVEL, treble } from "./course9.ts";
import { COLOURS, FAR, FINER, FINGERS2, KEYS2, MELODY, RUNS, SIGNATURE, STYLE2, TRIADS } from "./course10.ts";
import { BALLADE_BEFORE, BALLADE_CODA, BALLADE_FIRST, BALLADE_MIDDLE, CAMP_BEFORE, CAMP_FIRST, CAMP_MIDDLE, CHOPIN_WALTZ, FANT_BEFORE, FANT_MIDDLE, FAR_MORE, FIVE, FOUR, LIEBE_BEFORE, NOC_BEFORE, NOC_MISSING, OPEN_FIFTHS, OPENING_HAND, REVERIE, REVO_BEFORE, REVO_MIDDLE, THREE, THREE_FOUR, TRAUMEREI, TWO_THREE, WAVES } from "./course11.ts";
import { SONG_OF } from "./songs.ts";
import { withFarNotes } from "./reading.ts";
import { piece, type Lesson, type LessonStep, type Module, type Stage } from "./lesson.ts";
/** Lessons to be put after others, by their id. */
const weave = (m: Module, after: Record<string, Lesson[]>): Module => ({ ...m, lessons: m.lessons.flatMap((l) => [l, ...(after[l.id] ?? [])]) });
const before = (m: Module, id: string, x: Lesson): Module => ({ ...m, lessons: m.lessons.flatMap((l) => (l.id === id ? [x, l] : [l])) });
const move = (m: Module, id: string, after: string): Module => { const x = m.lessons.find((l) => l.id === id)!; return { ...m, lessons: m.lessons.filter((l) => l !== x).flatMap((l) => (l.id === after ? [l, x] : [l])) }; };
/** One new thing at a time: the keys, the fingers, the beat, five notes on the page, the rest of each clef, and only then both hands. docs/progresion.md. */
const fromScratch = (): Module[] => {
  const by = (id: string) => [...PART1, ...PART2, ...PART3].find((m) => m.id === id)!, page = by("reading"), old = Object.fromEntries(page.lessons.map((l) => [l.id, l]));
  const first = { ...page, lessons: page.lessons.filter((l) => l.id === "staff" || l.id === "treble-clef") };
  return [
    by("sound"), weave(by("seven-notes"), KEYS), FINGERS, weave(by("rhythm"), BEAT), weave(first, STAFF), weave(by("rhythm-more"), RHYTHM), treble(old), bass(old), clefs(old),
    // In mirror the fingers match, so it goes before a held note and parallel motion.
    weave(move(by("both-hands"), "mirror", "question-answer"), TOGETHER), weave(MOVING, TRAVEL),
    ...[...PART2, ...PART3].filter((m) => m.id !== "reading" && m.id !== "both-hands").map((m) => weave(m.id === "intervals" ? before(m, "seconds-thirds", PAIRS) : m, LATER)),
  ].map((m) => (SONG_OF[m.id] ? { ...m, lessons: [...m.lessons, SONG_OF[m.id]] } : m));
};
/** Once both clefs have been read, whatever is not shown with lights is read from the page. */
const unlit = (all: Module[]): Module[] => { const from = all.findIndex((m) => m.id === "both-hands"); return all.map((m, i) => (i < from ? m : { ...m, lessons: m.lessons.map((l) => ({ ...l, steps: l.steps.map((s) => (s.do === "play" && !s.guide && s.mode !== "tap" ? { ...s, eyes: true } : s)) })) })); };
/** What comes before the lessons of the later stages: what each one takes for granted. */
const AHEAD: Record<string, Lesson[]> = {
  "d-major": [SIGNATURE], "scales-together": [FINGERING.lessons.find((l) => l.id === "left-scales")!], "minuet-first": [MELODY], "arabesque-first": [RUNS],
  "elise-theme": [CHOPIN_WALTZ],
  "octave-hand": [FAR_MORE, OPENING_HAND], "nocturne-lh": [OPEN_FIFTHS], "three-against-two": [TWO_THREE], "four-against-three": [THREE_FOUR], "clair-opening": [TRAUMEREI, REVERIE], "clair-arpeggios": [WAVES],
  "nocturne-song": NOC_BEFORE, "nocturne-storm": [NOC_MISSING], "fantaisie-engine": FANT_BEFORE, "fantaisie-cantabile": FANT_MIDDLE, "liebe-tenor": LIEBE_BEFORE, "revo-descent": REVO_BEFORE, "revo-end": [REVO_MIDDLE],
  "ballade-opening": BALLADE_BEFORE, "ballade-second": [BALLADE_FIRST], "ballade-coda": [...BALLADE_MIDDLE, BALLADE_CODA], "campanella-leaps": CAMP_BEFORE, "campanella-trills": [CAMP_FIRST], "campanella-finale": [CAMP_MIDDLE],
};
const NEXT: Record<string, Lesson[]> = { ...FINER, ...KEYS2, ...TRIADS, ...FINGERS2, ...COLOURS, ...STYLE2, ...THREE, ...FOUR, ...FIVE };
const ORDER: Record<string, (m: Module) => Module> = {
  fingering: (m) => ({ ...m, lessons: m.lessons.filter((l) => l.id !== "left-scales") }),
  // Three notes come before five, six and seven.
  "extended-chords": (m) => ({ ...m, lessons: [...m.lessons.filter((l) => l.id === "shell-voicings"), ...m.lessons.filter((l) => l.id !== "shell-voicings")] }),
  polyrhythm: (m) => move(m, "four-against-three", "seven-eight"),
};
/**
 * From the second stage on, lights only present: the last thing a lesson asks for is read from the page, unless something in it already is.
 * What has notes that no lesson has shown on the page keeps its lights.
 */
const fade = (l: Lesson): Lesson => {
  const lit = l.steps.filter((s) => s.do === "play" && s.guide && s.mode !== "tap"), last = lit.at(-1);
  if (lit.length < 2 || !last || l.steps.some((s) => s.do === "play" && !s.guide && s.mode !== "tap") || withFarNotes(last.staff!)) return l;
  return { ...l, steps: l.steps.map((s) => (s === last ? { ...s, guide: false } as typeof s : s)) };
};
/** Great works that began with both hands at once: first each one on its own, in the bars where the lesson begins. */
const APART: Record<string, [from: number, to: number, ...("R" | "L")[]]> = {
  "flaxen-hair": [1, 10, "R", "L"], raindrop: [1, 12, "R", "L"], consolation: [1, 10, "R", "L"], "liebe-tenor": [1, 12, "R", "L"], polonaise: [1, 12, "R", "L"], "ballade-opening": [1, 7, "R", "L"], "campanella-leaps": [1, 12, "R", "L"], "nocturne-song": [1, 8, "R"], "revo-descent": [1, 8, "R"],
};
const apart = (l: Lesson): Lesson => {
  const x = APART[l.id], i = l.steps.findIndex((s) => s.do === "piece"), s = l.steps[i]; if (!x || s?.do !== "piece") return l;
  const [from, to, ...hands] = x; return { ...l, steps: [...l.steps.slice(0, i), ...hands.map((h): LessonStep => piece(...(h === "R" ? [["Primero, la derecha", ""], ["First, the right hand", ""]] : [["Ahora, la izquierda", ""], ["Now the left hand", ""]]) as [[string, string], [string, string]], s.work, s.version, [from, to], { hands: [h], mode: "wait" })), ...l.steps.slice(i)] };
};
const deepen = (m: Module): Module => { const x = ORDER[m.id]?.(m) ?? m; return { ...x, lessons: x.lessons.flatMap((l) => [...(AHEAD[l.id] ?? []), l, ...(NEXT[l.id] ?? [])]).map(fade).map(apart) }; };
/** How to move each hand is taught in three places: as soon as both play, with black keys and chords, and over two octaves. */
export const COURSE: Module[] = unlit([...fromScratch(), ...[...PART4, ...PART5, ...PART6, ...PART7].flatMap((m) =>
  m.id === "finer-rhythm" ? [m, FAR]
  : m.id === "all-triads" ? [m, FINGERING]
  : m.id === "wider-technique" ? [{ ...m, lessons: m.lessons.flatMap((l) => (l.id === "two-octave-arpeggios" ? [l, ...LONGER] : [l])) }] : [m]).map(deepen)]);
export const stageOf = (m: Module): Stage => m.stage ?? 1;
/** The five stages, with the levels of the library that each one reaches. */
export const STAGES: { n: Stage; es: string; en: string; levels: [number, number]; aboutEs: string; aboutEn: string }[] = [
  { n: 1, es: "Desde cero", en: "From scratch", levels: [1, 3], aboutEs: "Leer, contar, tocar con las dos manos y acompañar una canción.", aboutEn: "Reading, counting, playing with both hands and accompanying a song." },
  { n: 2, es: "Elemental", en: "Elementary", levels: [3, 4], aboutEs: "Ritmo fino, más tonalidades, los 24 acordes y acompañar con estilo.", aboutEn: "Finer rhythm, more keys, all 24 chords and accompanying with style." },
  { n: 3, es: "Intermedio", en: "Intermediate", levels: [5, 6], aboutEs: "Pedal, adornos, dos voces en una mano y todas las séptimas.", aboutEn: "Pedal, ornaments, two voices in one hand and every seventh chord." },
  { n: 4, es: "Avanzado", en: "Advanced", levels: [7, 8], aboutEs: "Octavas, polirritmia, modos, estilos y los grandes acordes de color.", aboutEn: "Octaves, polyrhythm, modes, styles and the great chords of colour." },
  { n: 5, es: "Alto nivel", en: "High level", levels: [9, 10], aboutEs: "Preparar grandes obras del repertorio, fragmento a fragmento.", aboutEn: "Preparing great works of the repertoire, passage by passage." },
];
export const LESSONS: (Lesson & { module: number; n: number; index: number })[] = COURSE.flatMap((m, module) => m.lessons.map((l, n) => ({ ...l, module, n }))).map((l, index) => ({ ...l, index }));
export const LESSON_COUNT = LESSONS.length;
export const lessonOf = (id: string) => LESSONS.find((l) => l.id === id);
/** The first lesson not finished yet, in order, from where the level test said to begin; what was left before comes at the end. */
export const nextLesson = (done: string[], from = "") => { const d = new Set(done), left = LESSONS.filter((l) => !d.has(l.id)), start = lessonOf(from)?.index ?? 0, need = left.filter((l) => !COURSE[l.module].extra); return need.find((l) => l.index >= start) ?? need[0] ?? left[0]; };
