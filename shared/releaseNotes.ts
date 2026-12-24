// Release notes shown once after an update and always from Settings, as in the
// other Nodus apps. The newest goes first. Written for people who play, not for
// programmers. The version of package.json must have an entry here: a test checks it.
import { compareVersions } from "./announcements";
export { compareVersions };
export type ReleaseCategory = "new" | "enhancement" | "fix";
export type ReleaseNoteScope = "general" | "practice" | "library" | "course" | "exercises" | "midi" | "sound" | "progress";
export interface ReleaseHighlight { category: ReleaseCategory; scope: ReleaseNoteScope; es: string; en: string }
export interface ReleaseNote { version: string; date: string; highlights: ReleaseHighlight[] }

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "0.1.0",
    date: "2026-12-24",
    highlights: [
      { category: "new", scope: "general", es: "Primera versión de Nodus Harmonia: aprende piano y música desde cero, en español, inglés, francés o portugués, gratis y sin conexión.", en: "First version of Nodus Harmonia: learn piano and music from scratch, in Spanish, English, French or Portuguese, free and offline." },
      { category: "new", scope: "practice", es: "Práctica con la partitura delante: la app espera a que toques la nota correcta o te acompaña al tempo que elijas, y marca aciertos y errores en cada nota.", en: "Practice with the score in front of you: the app waits for the right note or keeps the tempo you choose, and marks every note right or wrong." },
      { category: "new", scope: "practice", es: "Manos separadas, repetición de compases, metrónomo, notas que caen y un tempo que se adapta a cómo vas.", en: "Separate hands, bar looping, metronome, falling notes and a tempo that adapts to how you are doing." },
      { category: "new", scope: "library", es: "Biblioteca de partituras de dominio público, clásicas y populares, con varias versiones por obra, búsqueda, filtros y favoritas.", en: "A library of public-domain scores, classical and popular, with several versions per work, search, filters and favourites." },
      { category: "new", scope: "course", es: "Curso completo de 85 lecciones, desde qué es un sonido hasta componer tu propia pieza.", en: "A complete course of 85 lessons, from what a sound is to composing your own piece." },
      { category: "new", scope: "exercises", es: "Doce tipos de ejercicio de teclado, lectura, ritmo, oído y teoría, con preguntas nuevas cada vez.", en: "Twelve kinds of exercise for keyboard, reading, rhythm, ear and theory, with new questions every time." },
      { category: "new", scope: "practice", es: "Micrófono para pianos sin conexión: la app te oye y corrige igual, sin grabar sonido.", en: "A microphone for pianos without a connection: the app hears you and corrects you just the same, recording no sound." },
      { category: "new", scope: "practice", es: "Digitación sugerida en cada partitura, sobre las teclas y sobre las notas.", en: "Suggested fingering for every score, on the keys and on the notes." },
      { category: "new", scope: "exercises", es: "Técnica y lectura: escalas, arpegios, acordes, ritmo, acompañamientos y lectura a primera vista en todos los tonos, con 164 estudios por orden y música nueva cada vez.", en: "Technique and reading: scales, arpeggios, chords, rhythm, accompaniments and sight-reading in every key, with 164 studies in order and new music every time." },
      { category: "new", scope: "library", es: "Versiones más fáciles: la app saca de una partitura difícil una sencilla, con su melodía y su bajo.", en: "Easier versions: from a hard score, the app makes a simple one with its melody and its bass." },
      { category: "new", scope: "library", es: "Importa tus partituras: MusicXML, MIDI y también PDF o fotos, que se leen en tu ordenador.", en: "Import your scores: MusicXML, MIDI and also PDFs or photos, which are read on your computer." },
      { category: "new", scope: "midi", es: "Conexión con pianos por USB-MIDI, adaptador DIN o Bluetooth, con reconexión automática y diagnóstico de latencia.", en: "Connects to pianos over USB-MIDI, a DIN adapter or Bluetooth, with automatic reconnection and latency diagnosis." },
      { category: "new", scope: "sound", es: "Piano muestreado incluido, o el sonido de tu propio piano, con volúmenes separados.", en: "A sampled piano included, or your own piano's sound, with separate volumes." },
      { category: "new", scope: "progress", es: "Objetivo diario, racha, logros y un plan que se ajusta a tus puntos fuertes y débiles.", en: "A daily goal, a streak, achievements and a plan that follows your strengths and weaknesses." },
      { category: "new", scope: "progress", es: "Repaso a su tiempo: lo que ya dominas vuelve antes de que se olvide, y los compases que fallaste, al día siguiente.", en: "Timely review: what you have mastered comes back before it fades, and the bars you missed, the next day." },
      { category: "new", scope: "progress", es: "Antes y ahora: escucha tu primera vez y la última en cada pieza.", en: "Then and now: hear your first time and your latest on every piece." },
      { category: "new", scope: "progress", es: "Días de descanso sin perder la racha, resumen de la semana y próxima meta.", en: "Rest days that keep your streak, a weekly summary and your next goal." },
      { category: "new", scope: "general", es: "Compositor y Tutor con IA, opcionales, con tu propia clave o con un modelo de tu ordenador.", en: "An optional AI composer and tutor, with your own key or a model on your computer." },
    ],
  },
];

/** Notes up to the installed version, newest first. A beta sees those of its own release. */
export const releaseNotesUpTo = (version: string, notes: ReleaseNote[] = RELEASE_NOTES) => notes.filter((n) => compareVersions(n.version, version.split("-")[0]) <= 0);
