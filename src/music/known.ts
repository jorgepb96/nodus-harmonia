/** What somebody already knows: a few questions about each subject, and the lessons that need not be done again. Pure. */
import type { Example } from "./notation.ts";
import { COURSE, stageOf } from "./course.ts";
import { nextRung, reachedRung } from "./placement.ts";

export type Text = [es: string, en: string];
export interface KnownQuestion { es: string; en: string; staff?: Example; hear?: Example; /** The first one is right. */ options: Text[]; /** Modules, or single lessons, that a right answer covers. */ covers: string }
export interface Subject { id: string; name: Text; rungs: KnownQuestion[]; /** Questions about oneself: each one stands alone and its answers keep their order. */ own?: boolean }
/** What one can play today, from nothing to the great works. It is the only thing that has to be taken at their word. */
export const PLAYING: { id: string; es: string; en: string; hintEs?: string; hintEn?: string; plays: number; level: number; covers: string }[] = [
  { id: "never", es: "Nunca he tocado", en: "I have never played", hintEs: "Empezamos desde cero, sin preguntas", hintEn: "We start from scratch, with no questions", plays: 0, level: 1, covers: "" },
  { id: "theory", es: "No toco, pero sé algo de música", en: "I do not play, but I know some music", hintEs: "Leo partituras o toco otro instrumento", hintEn: "I read scores or play another instrument", plays: 0, level: 1, covers: "" },
  { id: "one", es: "Melodías con una mano", en: "Tunes with one hand", hintEs: "Como el Himno a la alegría", hintEn: "Such as the Ode to Joy", plays: 1, level: 1.5, covers: "" },
  { id: "two", es: "Piezas fáciles con las dos manos", en: "Easy pieces with both hands", hintEs: "Con acordes o un bajo sencillo", hintEn: "With chords or a simple bass", plays: 2, level: 2.4, covers: "first-fingers both-hands" },
  { id: "early", es: "Piezas como el Minueto en sol", en: "Pieces like the Minuet in G", hintEs: "Dos o tres páginas, a tempo", hintEn: "Two or three pages, in time", plays: 3, level: 3.8, covers: "first-fingers both-hands moving stage2-pieces" },
  { id: "middle", es: "Piezas como Para Elisa, entera", en: "Pieces like Für Elise, all of it", hintEs: "También las partes rápidas", hintEn: "The fast parts too", plays: 4, level: 5.8, covers: "far-notes first-fingers both-hands moving fingering stage2-pieces two-voices wider-technique stage3-pieces" },
  { id: "far", es: "Obras como Claro de luna de Debussy", en: "Works like Debussy’s Clair de lune", hintEs: "Con octavas y arpegios amplios", hintEn: "With octaves and wide arpeggios", plays: 5, level: 7.8, covers: "far-notes first-fingers both-hands moving fingering stage2-pieces two-voices wider-technique stage3-pieces octaves wide-arpeggios stage4-pieces" },
  { id: "great", es: "Grandes obras de Chopin o Liszt", en: "Great works by Chopin or Liszt", hintEs: "Baladas, estudios, conciertos", hintEn: "Ballades, études, concertos", plays: 6, level: 9.2, covers: "far-notes first-fingers both-hands moving fingering stage2-pieces two-voices wider-technique stage3-pieces octaves wide-arpeggios stage4-pieces big-works" },
];
export const SUBJECTS: Subject[] = [
  { id: "reading", name: ["Teclado y lectura", "Keyboard and reading"], rungs: [
    { es: "¿Qué nota es la tecla blanca a la izquierda de un grupo de dos negras?", en: "Which note is the white key to the left of a group of two black ones?", options: [["Do", "C"], ["Fa", "F"], ["Sol", "G"], ["Re", "D"]], covers: "sound seven-notes first-fingers" },
    { es: "¿Qué nota es?", en: "Which note is this?", staff: { r: "B4:4" }, options: [["Si", "B"], ["Sol", "G"], ["La", "A"], ["Re", "D"]], covers: "reading reading-treble" },
    { es: "¿Y esta, en clave de fa?", en: "And this one, in the bass clef?", staff: { l: "A2:4" }, options: [["La", "A"], ["Do", "C"], ["Fa", "F"], ["Mi", "E"]], covers: "reading reading-treble reading-bass reading-both" },
    { es: "¿Qué hace un becuadro?", en: "What does a natural sign do?", options: [["Anula un sostenido o un bemol", "It cancels a sharp or a flat"], ["Sube un tono", "It raises by a whole step"], ["Alarga la nota", "It makes the note longer"]], covers: "accidentals" },
    { es: "En clave de do en tercera, ¿qué nota va en la línea del medio?", en: "In the alto clef, which note sits on the middle line?", options: [["El do central", "Middle C"], ["El si", "B"], ["El fa", "F"]], covers: "other-clefs" },
  ] },
  { id: "rhythm", name: ["Ritmo", "Rhythm"], rungs: [
    { es: "¿Cuántos tiempos dura una blanca?", en: "How many beats does a half note last?", options: [["Dos tiempos", "Two beats"], ["Un tiempo", "One beat"], ["Cuatro tiempos", "Four beats"]], covers: "rhythm" },
    { es: "¿Cuánto dura una negra con puntillo?", en: "How long does a dotted quarter note last?", options: [["Un tiempo y medio", "One beat and a half"], ["Dos tiempos", "Two beats"], ["Tres cuartos de tiempo", "Three quarters of a beat"]], covers: "rhythm rhythm-more" },
    { es: "¿Cómo se siente el compás de 6/8?", en: "How is 6/8 time felt?", options: [["Dos pulsos de tres corcheas", "Two beats of three eighth notes"], ["Tres pulsos de dos corcheas", "Three beats of two eighth notes"], ["Seis pulsos iguales", "Six equal beats"]], covers: "finer-rhythm" },
    { es: "En tres contra dos, ¿dónde cae la segunda nota del dos?", en: "In three against two, where does the second note of the two fall?", options: [["Entre la segunda y la tercera del tres", "Between the second and third of the three"], ["Con la segunda del tres", "Together with the second of the three"], ["Con la tercera del tres", "Together with the third of the three"]], covers: "polyrhythm" },
  ] },
  { id: "scales", name: ["Escalas y tonalidad", "Scales and keys"], rungs: [
    { es: "¿Qué nota lleva sostenido la escala de sol mayor?", en: "Which note is sharp in the G major scale?", options: [["El fa", "F"], ["El do", "C"], ["El si", "B"]], covers: "major-scale c-major g-major f-major" },
    { es: "¿Cuál es la relativa menor de do mayor?", en: "Which is the relative minor of C major?", options: [["La menor", "A minor"], ["Do menor", "C minor"], ["Mi menor", "E minor"]], covers: "scales" },
    { es: "¿Qué tonalidad mayor tiene tres bemoles?", en: "Which major key has three flats?", options: [["Mi bemol mayor", "E flat major"], ["Si bemol mayor", "B flat major"], ["La mayor", "A major"]], covers: "more-keys" },
    { es: "Solo teclas blancas, de re a re. ¿Qué modo es?", en: "White keys only, from D to D. Which mode is it?", options: [["Dórico", "Dorian"], ["Lidio", "Lydian"], ["Mixolidio", "Mixolydian"]], covers: "modes" },
  ] },
  { id: "intervals", name: ["Intervalos y oído", "Intervals and ear"], rungs: [
    { es: "¿Qué distancia hay de do a sol, subiendo?", en: "How far is it from C up to G?", options: [["Una quinta", "A fifth"], ["Una cuarta", "A fourth"], ["Una sexta", "A sixth"]], covers: "counting seconds-thirds fourths-fifths" },
    { es: "Escucha. ¿Qué intervalo suena?", en: "Listen. Which interval is it?", hear: { r: "C4 C5:2" }, options: [["Una octava", "An octave"], ["Una quinta", "A fifth"], ["Una tercera", "A third"]], covers: "sixths-sevenths" },
    { es: "Escucha. ¿Y este?", en: "Listen. And this one?", hear: { r: "C4 A4 C4+A4:2" }, options: [["Una sexta mayor", "A major sixth"], ["Una cuarta justa", "A perfect fourth"], ["Una séptima menor", "A minor seventh"]], covers: "intervals" },
  ] },
  { id: "chords", name: ["Acordes", "Chords"], rungs: [
    { es: "¿Qué acorde forman do, mi y sol?", en: "Which chord do C, E and G make?", options: [["Do mayor", "C major"], ["La menor", "A minor"], ["Sol mayor", "G major"]], covers: "major-triad minor-triad arpeggios" },
    { es: "Escucha. ¿Qué acorde es?", en: "Listen. What kind of chord is it?", hear: { r: "D4+F4+A4:3" }, options: [["Menor", "Minor"], ["Mayor", "Major"]], covers: "major-or-minor" },
    { es: "¿Qué notas tiene G7?", en: "Which notes are in G7?", options: [["Sol, si, re y fa", "G, B, D and F"], ["Sol, si, re y fa sostenido", "G, B, D and F sharp"], ["Sol, si bemol, re y fa", "G, B flat, D and F"]], covers: "chords" },
    { es: "¿Qué acorde forman si bemol, re bemol y fa?", en: "Which chord do B flat, D flat and F make?", options: [["Si bemol menor", "B flat minor"], ["Si bemol mayor", "B flat major"], ["Re bemol mayor", "D flat major"]], covers: "all-triads" },
    { es: "¿Qué notas tiene Csus4?", en: "Which notes are in Csus4?", options: [["Do, fa y sol", "C, F and G"], ["Do, re y sol", "C, D and G"], ["Do, mi y fa", "C, E and F"]], covers: "colour-chords" },
    { es: "¿Qué distingue a Cmaj7 de C7?", en: "How does Cmaj7 differ from C7?", options: [["Lleva si en vez de si bemol", "It has B instead of B flat"], ["Lleva la en vez de si bemol", "It has A instead of B flat"], ["Lleva mi bemol en vez de mi", "It has E flat instead of E"]], covers: "sevenths" },
    { es: "¿Qué acorde forman si, re, fa y la bemol?", en: "Which chord do B, D, F and A flat make?", options: [["Si disminuido con séptima", "B diminished seventh"], ["Sol séptima", "G seventh"], ["Si semidisminuido", "B half-diminished"]], covers: "dim-aug" },
    { es: "¿Qué nota añade C9 a C7?", en: "Which note does C9 add to C7?", options: [["El re", "D"], ["El fa", "F"], ["El la", "A"]], covers: "extended-chords" },
    { es: "¿Qué dominante puede sustituir a G7?", en: "Which dominant can replace G7?", options: [["D♭7", "D♭7"], ["C7", "C7"], ["F7", "F7"]], covers: "altered-chords" },
  ] },
  { id: "harmony", name: ["Armonía", "Harmony"], rungs: [
    { es: "En do mayor, ¿qué acorde es la dominante?", en: "In C major, which chord is the dominant?", options: [["Sol mayor", "G major"], ["Fa mayor", "F major"], ["La menor", "A minor"]], covers: "functions tension one-four-five" },
    { es: "En do mayor, ¿qué acordes son I, V, vi y IV?", en: "In C major, which chords are I, V, vi and IV?", options: [["C, G, Am y F", "C, G, Am and F"], ["C, F, Dm y G", "C, F, Dm and G"], ["C, G, Em y F", "C, G, Em and F"]], covers: "harmony" },
    { es: "En do mayor, ¿cuál es la dominante de la dominante?", en: "In C major, which is the dominant of the dominant?", options: [["D7", "D7"], ["A7", "A7"], ["G7", "G7"]], covers: "richer-harmony" },
  ] },
  { id: "expression", name: ["Expresión y pedal", "Expression and pedal"], rungs: [
    { es: "¿Cuál suena más suave?", en: "Which one sounds softest?", options: [["Pianissimo (pp)", "Pianissimo (pp)"], ["Mezzopiano (mp)", "Mezzo piano (mp)"], ["Forte (f)", "Forte (f)"]], covers: "expression" },
    { es: "Para unir dos acordes con el pedal, ¿cuándo lo cambias?", en: "To join two chords with the pedal, when do you change it?", options: [["Justo después de tocar el segundo", "Just after playing the second one"], ["Justo antes de tocar el segundo", "Just before playing the second one"], ["Al final de la frase", "At the end of the phrase"]], covers: "pedal-art" },
    { es: "¿Qué pide «tr» encima de una nota?", en: "What does “tr” above a note ask for?", options: [["Alternarla rápido con la de arriba", "To alternate it quickly with the note above"], ["Repetirla tres veces", "To repeat it three times"], ["Tocarla con el pulgar", "To play it with the thumb"]], covers: "ornaments" },
  ] },
  { id: "creation", name: ["Forma y creación", "Form and creation"], rungs: [
    { es: "Una sección, otra que contrasta y la primera otra vez. ¿Qué forma es?", en: "One section, another that contrasts and the first again. Which form is it?", options: [["ABA", "ABA"], ["AAB", "AAB"], ["Tema y variaciones", "Theme and variations"]], covers: "phrase aba" },
  ] },
  { id: "own", name: ["Lo que haces por tu cuenta", "What you do on your own"], own: true, rungs: [
    { es: "¿Acompañas una canción leyendo solo sus acordes?", en: "Can you accompany a song from its chord symbols alone?", options: [["Sí, con soltura", "Yes, comfortably"], ["Aún no, o me cuesta", "Not yet, or with effort"]], covers: "accompany-style" },
    { es: "¿En cuántos de estos estilos improvisas o acompañas: blues, swing, bossa, tango?", en: "In how many of these styles can you improvise or accompany: blues, swing, bossa, tango?", options: [["En casi todos", "In nearly all of them"], ["En uno o dos", "In one or two"], ["En ninguno", "In none"]], covers: "styles" },
    { es: "¿Improvisas o compones melodías propias?", en: "Do you improvise or write tunes of your own?", options: [["Sí, a menudo", "Yes, often"], ["Alguna vez, o nunca", "Now and then, or never"]], covers: "creation" },
  ] },
];
export type Answers = { subject: number; rung: number; ok: boolean }[];
const logOf = (a: Answers, s: number) => Object.fromEntries(a.filter((x) => x.subject === s).map((x) => [x.rung, x.ok]));
/** Beginners start with the easiest of each subject; whoever plays a lot, half way up. */
export const startRung = (plays: number, n: number) => (plays < 3 ? 0 : plays === 3 ? Math.min(1, n - 1) : Math.floor(n / 2));
/** The next question, or null when every subject has its answer. */
export function nextQuestion(answers: Answers, plays: number): { subject: number; rung: number } | null {
  for (let s = 0; s < SUBJECTS.length; s++) {
    if (SUBJECTS[s].own) { const log = logOf(answers, s), rung = plays < 2 ? -1 : SUBJECTS[s].rungs.findIndex((_, k) => !(k in log)); if (rung >= 0) return { subject: s, rung }; continue; }
    const n = SUBJECTS[s].rungs.length, rung = nextRung(logOf(answers, s), startRung(plays, n), n); if (rung !== null) return { subject: s, rung };
  }
  return null;
}
/** Lessons whose content is known. Playing ones also need hands that have got that far: knowing how a scale is made is not playing it. */
export function knownLessons(playing: string, answers: Answers): string[] {
  const me = PLAYING.find((p) => p.id === playing) ?? PLAYING[0], covered = new Set<string>(), plays = me.plays, sure = new Set(me.covers.split(" "));
  SUBJECTS.forEach((s, i) => { const log = logOf(answers, i), n = reachedRung(log); for (const [k, q] of s.rungs.entries()) if (s.own ? log[k] : k < n) for (const c of q.covers.split(" ")) covered.add(c); });
  return COURSE.flatMap((m) => m.lessons.filter((l) => sure.has(m.id) || ((covered.has(m.id) || covered.has(l.id)) && (plays >= stageOf(m) || !["keys", "rhythm"].includes(l.kind)))).map((l) => l.id));
}
/** One figure for all of it: what one plays counts a little more than what one knows. */
export function knownLevel(playing: string, known: string[]): number {
  const me = PLAYING.find((p) => p.id === playing) ?? PLAYING[0], has = new Set(known), width = [0, 2, 1.5, 2, 2, 1.5]; if (!known.length) return me.level;
  const mind = 1 + [1, 2, 3, 4, 5].reduce((sum, n) => { const l = COURSE.filter((m) => stageOf(m) === n && !m.extra).flatMap((m) => m.lessons); return sum + (width[n] * l.filter((x) => has.has(x.id)).length) / l.length; }, 0);
  return Math.round((me.level * 0.6 + mind * 0.4) * 10) / 10;
}
export const experienceOf = (playing: string): "none" | "some" | "good" => { const n = PLAYING.find((p) => p.id === playing)?.plays ?? 0; return n < 1 ? "none" : n < 4 ? "some" : "good"; };
/** What a click with Shift reaches: every lesson between the last one touched and this one. */
export const between = (all: string[], from: string | null, to: string) => { const a = from === null ? -1 : all.indexOf(from), b = all.indexOf(to); return a < 0 ? [to] : all.slice(Math.min(a, b), Math.max(a, b) + 1); };
