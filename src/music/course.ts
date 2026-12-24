import { PART1 } from "./course1.ts";
import { PART2 } from "./course2.ts";
import { PART3 } from "./course3.ts";
import type { Lesson, Module } from "./lesson.ts";
export const COURSE: Module[] = [...PART1, ...PART2, ...PART3];
export const LESSONS: (Lesson & { module: number; n: number; index: number })[] = COURSE.flatMap((m, module) => m.lessons.map((l, n) => ({ ...l, module, n }))).map((l, index) => ({ ...l, index }));
export const LESSON_COUNT = LESSONS.length;
export const lessonOf = (id: string) => LESSONS.find((l) => l.id === id);
/** The first lesson not finished yet, in order. */
export const nextLesson = (done: string[]) => { const d = new Set(done); return LESSONS.find((l) => !d.has(l.id)); };
