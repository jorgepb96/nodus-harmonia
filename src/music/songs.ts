/**
 * The songs of the course: one at the end of each block of the first stage,
 * always worked on in the same way. The scores are in the library
 * (scripts/library/easy.mjs writes them from here); while only one hand has
 * been taught, the app plays the other.
 */
import { lesson, piece, read, type Lesson, type LessonStep, type Text } from "./lesson.ts";
import type { Example } from "./notation.ts";
export type Style = "hold" | "waltz" | "half" | "broken" | "march";
export interface Easy {
  work: string; slug: string; es: string; en: string; time: [number, number]; key?: number; bpm: number; /** Of level 1, when it is slower. */ slow?: number;
  /** Tune of level 2, and of level 1 when it is not drawn from it. */ r: string; r1?: string; chords: string; style: Style;
  /** The left hand already written, for the songs that need it. */ l1?: string; /** Only the version of the course. */ song?: boolean;
}
const song = (work: string, slug: string, es: string, en: string, bpm: number, chords: string, r: string, o: Partial<Easy> = {}): Easy => ({ work, slug, es, en, bpm, chords, r, time: [4, 4], style: "hold", song: true, ...o });
export const SONGS: Easy[] = [
  song("mary-had-a-little-lamb", "mary", "María tenía un corderito", "Mary Had a Little Lamb", 84, "C C G C C C G C",
    "E4/3 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 E4 E4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4"),
  song("lightly-row", "lightly", "Remando", "Lightly Row", 88, "C G C C C G C C G G C C C G C C",
    "G4/5 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4 | D4 D4 D4 D4 | D4 E4 F4:2 | E4 E4 E4 E4 | E4 F4 G4:2 | G4 E4 E4:2 | F4 D4 D4:2 | C4 E4 G4 G4 | C4:4"),
  song("jingle-bells", "jingle", "Jingle Bells: el estribillo", "Jingle Bells: the chorus", 96, "C C C C F C G G C C C C F C G C",
    "E4/3 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4 D4 | E4:4 | F4 F4 F4 F4 | F4 E4 E4 E4 | G4 G4 F4 D4 | C4:4"),
  song("when-the-saints-go-marching-in", "saints", "Cuando los santos", "When the Saints", 96, "- C C C C C C G G C C F F C G C",
    "r C4/1 E4 F4 | G4:4 | r C4 E4 F4 | G4:4 | r C4 E4 F4 | G4:2 E4:2 | C4:2 E4:2 | D4:4 | r E4 E4 D4 | C4:4 | E4:2 G4:2 | G4 F4 F4:2 | r F4 E4 F4 | G4:2 E4:2 | C4:2 D4:2 | C4:4"),
  song("beethoven-ode-to-joy", "ode", "Himno de la alegría, con su ritmo de verdad", "Ode to Joy, with its real rhythm", 88, "C G C G C G C C G G G G C G C C",
    "E4/3 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 | D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2"),
  song("london-bridge-is-falling-down", "london", "El puente de Londres", "London Bridge", 92, "C C G C C C G C",
    "G4/4:1.5 A4/5:.5 G4 F4 | E4 F4 G4:2 | D4/1 E4 F4:2 | E4/2 F4 G4:2 | G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4/1:2 G4/4:2 | E4/2 C4/1:3"),
  song("go-tell-aunt-rhody", "rhody", "Ve y díselo a la tía Rhody", "Go Tell Aunt Rhody", 80, "",
    "E4+G4:4 | F4+B4:2 E4+G4:2 | E4+C5:4 | F4+B4:2 E4+G4:2 | E4+G4:4 | F4+B4:2 E4+G4:2 | E4+C5:4 | F4+B4:2 E4+G4:2",
    { l1: "E3/3 E3:.5 D3:.5 C3 C3 | D3 D3 E3:.5 D3:.5 C3 | G3/1 G3:.5 F3:.5 E3 E3 | D3:.5 C3:.5 D3:.5 E3:.5 C3:2 | E3 E3:.5 D3:.5 C3 C3 | D3 D3 E3:.5 D3:.5 C3 | G3 G3:.5 F3:.5 E3 E3 | D3:.5 C3:.5 D3:.5 E3:.5 C3:2" }),
  song("twinkle-twinkle-little-star", "twinkle", "Campanita del lugar, por turnos", "Twinkle, Twinkle, taking turns", 88, "",
    "r:2 G4/4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 r:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | r:2 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 r:2",
    { l1: "C4/1 C4 r:2 | r:4 | r:4 | r:2 C4:2 | r:4 | r:4 | r:4 | r:4 | C4 C4 r:2 | r:4 | r:4 | r:2 C4:2" }),
  song("frere-jacques", "frere", "Frère Jacques", "Frère Jacques", 84, "G G G G G G G G",
    "G4/1 A4 B4 G4 | G4 A4 B4 G4 | B4/3 C5 D5:2 | B4 C5 D5:2 | D5/4:.5 E5:.5 D5:.5 C5:.5 B4 G4 | D5/4:.5 E5:.5 D5:.5 C5:.5 B4 G4 | G4/3 D4/1 G4:2 | G4/3 D4/1 G4:2"),
  song("joy-to-the-world", "joy", "Joy to the World", "Joy to the World", 104, "C C C/G C F G C C C C C C C C G G C/F C C/G C",
    "C5/5:2 B4:1.5 A4:.5 | G4/2:3 F4/1 | E4/3:2 D4:2 | C4/1:3 G4/4 | A4:3 A4 | B4/4:3 B4 | C5:4 | r:3 C5 | C5:1.5 B4:.5 A4 G4 | G4:1.5 F4:.5 E4 C5 | C5:1.5 B4:.5 A4 G4 | G4:1.5 F4:.5 E4 E4 | E4 E4 E4 E4:.5 F4:.5 | G4:3 F4:.5 E4:.5 | D4 D4 D4 D4:.5 E4:.5 | F4:3 E4:.5 D4:.5 | C4 C5:2 A4 | G4:1.5 F4:.5 E4 F4 | E4:2 D4:2 | C4:4"),
];

// --- What is said in every song, in turn: the same few steps, not always in the same words.
const SAY: Record<"listen" | "right" | "left" | "both" | "time", { es: Text; en: Text }[]> = {
  listen: [
    { es: ["Escucha la canción", "Óyela una vez sin tocar. ¿Puedes tararearla?"], en: ["Listen to the song", "Hear it once without playing. Can you hum it?"] },
    { es: ["Primero, solo escuchar", "Si la melodía ya te suena en la cabeza, los dedos la encuentran antes."], en: ["First, just listen", "If the tune is already in your head, your fingers find it sooner."] },
    { es: ["Una canción con lo que ya sabes", "No hay nada nuevo que aprender aquí. Escúchala y disfrútala."], en: ["A song with what you already know", "There is nothing new to learn here. Listen and enjoy it."] },
  ],
  right: [
    { es: ["Tu mano derecha", "Toca sin prisa. La app te acompaña con la otra mano."], en: ["Your right hand", "Play without hurrying. The app plays the other hand for you."] },
    { es: ["Primero, la derecha", ""], en: ["First, the right hand", ""] },
  ],
  left: [
    { es: ["Tu mano izquierda", "Ahora te toca abajo. La app se encarga de la otra mano."], en: ["Your left hand", "Now yours is the low part. The app takes care of the other hand."] },
    { es: ["Ahora, la izquierda", ""], en: ["Now the left hand", ""] },
  ],
  both: [
    { es: ["Las dos, despacio", "Sin pulso todavía: la canción espera por ti en cada nota."], en: ["Both hands, slowly", "No beat yet: the song waits for you at every note."] },
    { es: ["Las dos manos", ""], en: ["Both hands", ""] },
  ],
  time: [
    { es: ["Entera, con pulso", "Si fallas una nota, sigue: la canción no se para."], en: ["All of it, in time", "If you miss a note, carry on: the song does not stop."] },
    { es: ["Con pulso, muy tranquilo", ""], en: ["In time, very calmly", ""] },
  ],
};
type Hands = "R" | "L" | "turns" | "both";
interface Sung { id: string; name: { es: string; en: string }; work: string; version: string; bars: number; hands: Hands; /** From the block on the beat onwards. */ time?: boolean; hear: Example }
let turn = 0;
const say = (k: keyof typeof SAY): [Text, Text] => { const x = SAY[k][turn % SAY[k].length]; return [x.es, x.en]; };
function sung(x: Sung): Lesson {
  const all: [number, number] = [1, x.bars], half: [number, number] = [1, x.bars / 2], go = (k: keyof typeof SAY, bars: [number, number], o: Parameters<typeof piece>[5]) => piece(...say(k), x.work, x.version, bars, o), steps: LessonStep[] = [read(...say("listen"), { hear: x.hear })];
  if (x.hands === "R" || x.hands === "L") {
    const k = x.hands === "R" ? "right" : "left"; steps.push(go(k, x.time ? all : half, { hands: [x.hands], mode: "wait" }));
    steps.push(x.time ? go("time", all, { hands: [x.hands], mode: "tempo", speed: 0.7 }) : piece(["Y ahora, entera", ""], ["And now, all of it", ""], x.work, x.version, all, { hands: [x.hands], mode: "wait" }));
  } else {
    const mid = Math.floor(x.bars / 2), long = x.bars > 30, one: [number, number] = long ? [1, mid] : all;
    if (x.hands === "both") steps.push(go("right", one, { hands: ["R"], mode: "wait" }), go("left", one, { hands: ["L"], mode: "wait" }));
    // A long one is put together in two halves before it is asked for whole.
    if (long) steps.push(piece(["La primera mitad", ""], ["The first half", ""], x.work, x.version, [1, mid], { mode: "wait" }), piece(["La segunda mitad", ""], ["The second half", ""], x.work, x.version, [mid + 1, x.bars], { mode: "wait" })); else steps.push(go("both", all, { mode: "wait" }));
    steps.push(go("time", all, { mode: "tempo", speed: 0.7 }));
  }
  turn++;
  return lesson(`song-${x.id}`, "keys", x.name.es, x.name.en, ...steps);
}
const own = (name: Sung["name"], slug: string, work: string, hands: Hands, time: boolean): Lesson => { const s = SONGS.find((q) => q.slug === slug)!, bars = s.r.split("|").length, first = (h: string) => h.split("|").slice(0, 8).join("|"); return sung({ id: slug, name, work, version: `nh-${slug}`, bars, hands, time, hear: { r: first(s.r), ...(s.l1 ? { l: first(s.l1) } : {}), time: s.time, bpm: s.bpm } }); };
const known = (name: Sung["name"], id: string, work: string, bars: number, hear: Example): Lesson => sung({ id, name, work, version: `nh-${id}-1`, bars, hands: "both", time: true, hear });
/** By the block they close. */
export const SONG_OF: Record<string, Lesson> = {
  "seven-notes": own({ es: "Canción: María tenía un corderito", en: "Song: Mary Had a Little Lamb" }, "mary", "pop:mary", "R", false),
  "first-fingers": own({ es: "Canción: Remando", en: "Song: Lightly Row" }, "lightly", "pop:lightlyrow", "R", false),
  rhythm: own({ es: "Canción: Jingle Bells", en: "Song: Jingle Bells" }, "jingle", "pop:jingle", "R", true),
  reading: own({ es: "Canción: Cuando los santos", en: "Song: When the Saints" }, "saints", "pop:saints", "R", true),
  "rhythm-more": own({ es: "Canción: Himno de la alegría, entero", en: "Song: Ode to Joy, all of it" }, "ode", "Ludwig van Beethoven:ode", "R", true),
  "reading-treble": own({ es: "Canción: El puente de Londres", en: "Song: London Bridge" }, "london", "pop:london", "R", true),
  "reading-bass": own({ es: "Canción: La tía Rhody, con la izquierda", en: "Song: Aunt Rhody, with the left hand" }, "rhody", "pop:rhody", "L", true),
  "reading-both": own({ es: "Canción: Campanita del lugar, por turnos", en: "Song: Twinkle, Twinkle, taking turns" }, "twinkle", "pop:twinkle", "turns", true),
  "both-hands": { ...own({ es: "Canción: Jingle Bells, con las dos manos", en: "Song: Jingle Bells, with both hands" }, "jingle", "pop:jingle", "both", true), id: "song-jingle-both" },
  moving: own({ es: "Canción: Frère Jacques", en: "Song: Frère Jacques" }, "frere", "pop:frere", "both", true),
  accidentals: known({ es: "Canción: En la gruta del rey de la montaña", en: "Song: In the Hall of the Mountain King" }, "king", "Edvard Grieg:halls", 17, { r: "D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 F4:.5 A4 | G#4:.5 E4:.5 G#4 G4:.5 D#4:.5 G4 | D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 F4:.5 A4:.5 D5:.5 | C5:.5 A4:.5 F4:.5 A4:.5 C5:2", bpm: 84 }),
  scales: own({ es: "Canción: Joy to the World", en: "Song: Joy to the World" }, "joy", "pop:joyworld", "both", true),
  intervals: known({ es: "Canción: La canción de cuna de Brahms", en: "Song: Brahms’ Lullaby" }, "lullaby", "Johannes Brahms:wieg", 17, { r: "r:2 E4:.5 E4:.5 | G4:1.5 E4:.5 E4 | G4:2 E4:.5 G4:.5 | C5 B4:1.5 A4:.5 | A4 G4 r", time: [3, 4], bpm: 76 }),
  chords: known({ es: "Canción: El Danubio azul", en: "Song: The Blue Danube" }, "danube", "Johann Strauss II:donau", 32, { r: "C4 E4 G4 | G4:2 G4 | G4:2 E4 | E4:2 C4 | C4 E4 G4 | G4:2 G4 | G4:2 F4 | F4:3", time: [3, 4], bpm: 126 }),
  harmony: known({ es: "Canción: El canon de Pachelbel", en: "Song: Pachelbel’s Canon" }, "canon", "Johann Pachelbel:canon", 13, { r: "C5:2 B4:2 | A4:2 G4:2 | F4:2 E4:2 | F4:2 G4:2 | C5:4", l: "C3:2 G3:2 | A3:2 E3:2 | F3:2 C3:2 | F3:2 G3:2 | C3:4", bpm: 72 }),
  expression: known({ es: "Canción: El lago de los cisnes", en: "Song: Swan Lake" }, "swan", "Pyotr Ilyich Tchaikovsky:swan", 16, { r: "E5:2 A4:.5 B4:.5 C5:.5 D5:.5 | E5:1.5 C5:.5 E5:1.5 C5:.5 | E5:1.5 A4:.5 C5:.5 A4:.5 F4:.5 C5:.5 | A4:4", bpm: 84 }),
};
