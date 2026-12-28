import { PART1 } from "./course1.ts";
import { PART2 } from "./course2.ts";
import { PART3 } from "./course3.ts";
import { PART4 } from "./course4.ts";
import { PART5 } from "./course5.ts";
import { PART6 } from "./course6.ts";
import { PART7 } from "./course7.ts";
import { FINGERING, LONGER, MOVING } from "./course8.ts";
import { BEAT, bass, clefs, FINGERS, KEYS, LATER, PAIRS, RHYTHM, STAFF, TOGETHER, TRAVEL, treble } from "./course9.ts";
import type { Lesson, Module, Stage } from "./lesson.ts";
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
  ];
};
/** Once both clefs have been read, whatever is not shown with lights is read from the page. */
const unlit = (all: Module[]): Module[] => { const from = all.findIndex((m) => m.id === "both-hands"); return all.map((m, i) => (i < from ? m : { ...m, lessons: m.lessons.map((l) => ({ ...l, steps: l.steps.map((s) => (s.do === "play" && !s.guide && s.mode !== "tap" ? { ...s, eyes: true } : s)) })) })); };
/** How to move each hand is taught in three places: as soon as both play, with black keys and chords, and over two octaves. */
export const COURSE: Module[] = unlit([...fromScratch(), ...PART4, ...PART5, ...PART6, ...PART7].flatMap((m) =>
  m.id === "all-triads" ? [m, FINGERING]
  : m.id === "wider-technique" ? [{ ...m, lessons: m.lessons.flatMap((l) => (l.id === "two-octave-arpeggios" ? [l, ...LONGER] : [l])) }] : [m]));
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
