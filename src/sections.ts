import { AudioLines, BookOpenText, ChartColumn, Dumbbell, GraduationCap, Hand, House, LibraryBig, Settings, Sparkles, WandSparkles, type LucideIcon } from "lucide-react";
import type { Route } from "./state";

export type SectionId = "home" | "course" | "library" | "exercises" | "theory" | "technique" | "improvise" | "progress" | "tutor" | "composer" | "settings";
/** The sections of the app, in the order a phone shows them until the player changes it. */
export const SECTIONS: { id: SectionId; icon: LucideIcon; name: [string, string]; ai?: boolean }[] = [
  { id: "home", icon: House, name: ["Inicio", "Home"] }, { id: "course", icon: GraduationCap, name: ["Curso", "Course"] }, { id: "library", icon: LibraryBig, name: ["Biblioteca", "Library"] },
  { id: "exercises", icon: Dumbbell, name: ["Ejercicios", "Exercises"] }, { id: "theory", icon: BookOpenText, name: ["Teoría", "Theory"] }, { id: "technique", icon: Hand, name: ["Técnica", "Technique"] }, { id: "improvise", icon: AudioLines, name: ["Improvisar", "Improvise"] }, { id: "progress", icon: ChartColumn, name: ["Progreso", "Progress"] },
  { id: "tutor", icon: Sparkles, name: ["Tutor IA", "AI Tutor"], ai: true }, { id: "composer", icon: WandSparkles, name: ["Compositor IA", "AI Composer"], ai: true }, { id: "settings", icon: Settings, name: ["Ajustes", "Settings"] },
];
/** How many go in the bar; the rest wait behind “More”. */
export const IN_BAR = 3;
/** The saved order, without what does not exist and with what is new at the end. */
export function arrange(saved: readonly string[]): SectionId[] {
  const all = SECTIONS.map((s) => s.id), kept = [...new Set(saved)].filter((x): x is SectionId => (all as string[]).includes(x));
  return [...kept, ...all.filter((x) => !kept.includes(x))];
}
/** Moves one to the place of another. `shown` leaves out what this edition does not have, which keeps its place. */
export function moved(order: readonly SectionId[], id: SectionId, to: SectionId): SectionId[] {
  const from = order.indexOf(id), at = order.indexOf(to); if (from < 0 || at < 0 || from === at) return [...order];
  const next = order.filter((x) => x !== id); next.splice(at, 0, id); return next;
}
/** Which section a screen belongs to. */
export const sectionOf = (at: Route["at"]): SectionId => (at === "piece" || at === "practice" || at === "stage" || at === "starter" ? "library" : at === "sight" ? "exercises" : at === "lesson" || at === "placement" ? "course" : at);
