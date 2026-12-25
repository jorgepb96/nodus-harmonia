import { PART1 } from "./course1.ts";
import { PART2 } from "./course2.ts";
import { PART3 } from "./course3.ts";
import { PART4 } from "./course4.ts";
import { PART5 } from "./course5.ts";
import { PART6 } from "./course6.ts";
import { PART7 } from "./course7.ts";
import { FINGERING, LONGER, MOVING } from "./course8.ts";
import type { Lesson, Module, Stage } from "./lesson.ts";
/** How to move each hand is taught in three places: as soon as both play, with black keys and chords, and over two octaves. */
export const COURSE: Module[] = [...PART1, ...PART2, ...PART3, ...PART4, ...PART5, ...PART6, ...PART7].flatMap((m) =>
  m.id === "both-hands" ? [m, MOVING] : m.id === "all-triads" ? [m, FINGERING]
  : m.id === "wider-technique" ? [{ ...m, lessons: m.lessons.flatMap((l) => (l.id === "two-octave-arpeggios" ? [l, ...LONGER] : [l])) }] : [m]);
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
