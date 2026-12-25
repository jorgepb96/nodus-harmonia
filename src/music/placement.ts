/** The level test: six short passages, from one hand to octaves and three against two. It goes up while they go well and down when they do not. Pure. */
import type { Example } from "./notation.ts";
export interface Rung { /** What is being tried. */ es: string; en: string; passage: Example; question: { es: string; en: string; staff?: Example; hear?: Example; /** The first one is right. */ options: [es: string, en: string][]; /** Lesson that explains it. */ review: string } }
export const RUNGS: Rung[] = [
  { es: "Una mano, notas del centro", en: "One hand, notes near the middle", passage: { r: "C4 D4 E4 F4 | G4 E4 C4:2 | D4 E4 F4 D4 | E4 D4 C4:2", bpm: 76 },
    question: { es: "¿Cuántos tiempos dura una blanca?", en: "How many beats does a half note last?", options: [["2", "2"], ["1", "1"], ["4", "4"]], review: "halves-wholes" } },
  { es: "Las dos manos a la vez", en: "Both hands at once", passage: { r: "E4 G4 F4 E4 | D4 F4 E4:2 | G4 A4 G4 F4 | E4 D4 C4:2", l: "C3:2 E3:2 | G3:2 C3:2 | E3:2 F3:2 | G3:2 C3:2", bpm: 76 },
    question: { es: "¿Qué nota es, en clave de fa?", en: "Which note is this, in the bass clef?", staff: { l: "E3:4" }, options: [["Mi", "E"], ["Sol", "G"], ["Do", "C"]], review: "bass-clef" } },
  { es: "Corcheas y acordes", en: "Eighth notes and chords", passage: { r: "G4:.5 A4:.5 B4:.5 G4:.5 D5 B4 | C5:.5 B4:.5 A4:.5 G4:.5 F#4 D4 | G4:.5 B4:.5 A4:.5 C5:.5 B4 G4 | A4:.5 G4:.5 F#4 G4:2", l: "G3+B3+D4:2 G3+B3+D4:2 | C3+E3+G3:2 D3+F#3+A3:2 | G3+B3+D4:2 E3+G3+B3:2 | D3+F#3+C4:2 G3+B3+D4:2", key: 1, bpm: 84 },
    question: { es: "¿Qué acorde forman do, mi y sol?", en: "Which chord do C, E and G make?", options: [["Do mayor", "C major"], ["La menor", "A minor"], ["Sol mayor", "G major"]], review: "major-triad" } },
  { es: "Semicorcheas y bajo de Alberti", en: "Sixteenth notes and an Alberti bass", passage: { r: "D5:.25 E5:.25 F#5:.25 G5:.25 A5:.5 F#5:.5 D5 A4 | B4:.25 C#5:.25 D5:.25 E5:.25 D5:.5 B4:.5 A4:2 | G4:.25 A4:.25 B4:.25 C#5:.25 D5:.5 B4:.5 A4:.75 G4:.25 F#4 | E4:.5 G4:.5 F#4:.5 E4:.5 D4:2", l: "D3:.5 A3:.5 F#3:.5 A3:.5 D3:.5 A3:.5 F#3:.5 A3:.5 | G2:.5 D3:.5 B2:.5 D3:.5 D3:.5 A3:.5 F#3:.5 A3:.5 | G2:.5 D3:.5 B2:.5 D3:.5 D3:.5 A3:.5 F#3:.5 A3:.5 | A2:.5 E3:.5 C#3:.5 G3:.5 D3:2", key: 2, bpm: 76 },
    question: { es: "¿Qué tonalidad mayor tiene tres bemoles?", en: "Which major key has three flats?", options: [["Mi bemol mayor", "E flat major"], ["Si bemol mayor", "B flat major"], ["La mayor", "A major"]], review: "flat-keys" } },
  { es: "Arpegios, alteraciones y las dos manos corriendo", en: "Arpeggios, accidentals and both hands running", passage: { r: "C5:.25 Eb5:.25 G5:.25 C6:.25 B5:.25 G5:.25 F5:.25 D5:.25 Eb5:.25 C5:.25 G4:.25 Eb4:.25 C4 | Ab4:.25 C5:.25 F5:.25 Ab5:.25 G5:.25 F5:.25 Eb5:.25 D5:.25 Eb5:.25 D5:.25 C5:.25 B4:.25 C5", l: "C3:.5 G3:.5 Eb4:.5 D4:.5 C4:.5 G3:.5 Eb3 | F3:.5 C4:.5 Ab3:.5 F3:.5 G3:.25 Ab3:.25 G3:.25 F3:.25 Eb3", key: -3, bpm: 84 },
    question: { es: "¿Qué acorde forman si, re, fa y la bemol?", en: "Which chord do B, D, F and A flat make?", options: [["Si disminuido con séptima", "B diminished seventh"], ["Sol séptima", "G seventh"], ["Si semidisminuido", "B half-diminished"]], review: "diminished-seventh" } },
  { es: "Octavas y tres contra dos", en: "Octaves and three against two", passage: { r: "E4+E5:.5 F#4+F#5:.5 G4+G5:.5 A4+A5:.5 B4+B5 G4+G5 | C5:.3333 B4:.3333 A4:.3333 G4:.3333 A4:.3333 B4:.3333 C5:.3333 D5:.3333 E5:.3333 D5 | E4+E5:.5 D4+D5:.5 C4+C5:.5 B3+B4:.5 A3+C4+F#4+A4 B3+D#4+F#4+B4 | E4+G4+B4+E5:4", l: "E2+E3 B2 E3+G3+B3 E2 | A2:.5 E3:.5 A3:.5 C4:.5 G2:.5 D3:.5 G3:.5 B3:.5 | C3+G3 E3 F#2+F#3 B2+B3 | E2+E3:4", key: 1, bpm: 92 },
    question: { es: "¿Qué dominante puede sustituir a G7?", en: "Which dominant can replace G7?", options: [["D♭7", "D♭7"], ["C7", "C7"], ["F7", "F7"]], review: "tritone-sub" } },
];
/** Where one begins after passing 0, 1, 2… of them, and the level that goes with it. */
export const STARTS: { lesson: string; level: number }[] = [{ lesson: "first-song", level: 1 }, { lesson: "left-alone", level: 1.8 }, { lesson: "major-triad", level: 2.6 }, { lesson: "sixteenths", level: 3.4 }, { lesson: "legato-pedal", level: 4.8 }, { lesson: "octave-hand", level: 6.6 }, { lesson: "map-the-work", level: 8.4 }];
export const PASS = 75;
export const firstRung = (experience: "none" | "some" | "good") => ({ none: 0, some: 1, good: 3 })[experience];
/** What is known so far: whether each rung was passed. The next one to try, or null when the answer is there. */
export function nextRung(log: Record<number, boolean>, first: number, count = RUNGS.length): number | null {
  if (!(first in log)) return first; let i = first;
  if (log[first]) { while (log[i]) i++; return i < count && !(i in log) ? i : null; }
  while (log[i] === false) i--; return i >= 0 && !(i in log) ? i : null;
}
/** How many rungs in a row were cleared; the easier ones are taken for granted. */
export const reachedRung = (log: Record<number, boolean>) => Math.max(0, ...Object.entries(log).filter(([, ok]) => ok).map(([i]) => Number(i) + 1));
