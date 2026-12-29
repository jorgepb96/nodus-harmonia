/**
 * The small steps of the second stage. Each idea is taken apart, read with no lights, played in time and used in a short real piece.
 * docs/progresion.md tells why. Woven between the older lessons by course.ts.
 */
import { alone, cards, hands, lit, other, paced, steady, tap } from "./course9.ts";
import { ask, drill, lesson, piece, play, press, read, type Lesson, type LessonStep, type Module } from "./lesson.ts";
import type { ChordId } from "./chords.ts";
import type { Example } from "./notation.ts";
// --- Steps with the same words wherever they come.
export const onlyR = (staff: Example, guide = false): LessonStep => play(["Solo la derecha", "Léela hasta que salga sin pensar."], ["Only the right hand", "Read it until it comes without thinking."], staff, { guide });
export const onlyL = (staff: Example, guide = false): LessonStep => play(["Solo la izquierda", "Tranquila y regular: es el suelo de todo lo demás."], ["Only the left hand", "Calm and even: it is the floor for everything else."], staff, { guide });
export const both = (staff: Example, guide = false): LessonStep => play(["Las dos juntas", "Más despacio que cada mano por separado."], ["Both together", "More slowly than each hand by itself."], staff, { guide });
export const easy = (kinds: ChordId[], n = 6): LessonStep => drill(["Desde seis teclas blancas", ""], ["From six white keys", ""], "chord", 1, n, { kinds, roots: ["C", "D", "E", "F", "G", "A"] });
export const rest = (kinds: ChordId[], n = 6): LessonStep => drill(["Y desde las otras seis", ""], ["And from the other six", ""], "chord", 1, n, { kinds, roots: ["Db", "Eb", "F#", "Ab", "Bb", "B"] });
export const mixed = (kinds: ChordId[], n = 8): LessonStep => drill(["Todo mezclado", ""], ["All mixed together", ""], "chord", 2, n, { kinds });
/** Some bars of a piece: each hand, both, and then in time. */
export const learn = (work: string, version: string, bars: [number, number], all = bars, speed = 0.6): LessonStep[] => [
  piece(["Primero, la derecha", ""], ["First, the right hand", ""], work, version, bars, { hands: ["R"], mode: "wait" }), piece(["Ahora, la izquierda", ""], ["Now the left hand", ""], work, version, bars, { hands: ["L"], mode: "wait" }),
  piece(["Las dos manos", ""], ["Both hands", ""], work, version, all, { mode: "wait" }), piece(["Con pulso, muy tranquilo", ""], ["In time, very calmly", ""], work, version, all, { mode: "tempo", speed })];

export const FINER: Record<string, Lesson[]> = {
  sixteenths: [lesson("sixteenths-tune", "rhythm", "Semicorcheas en una melodía", "Sixteenth notes in a tune",
    tap({ r: "G4 G4:.5 G4:.5 G4:.25 G4:.25 G4:.25 G4:.25 G4 | G4:.5 G4:.5 G4:.25 G4:.25 G4:.25 G4:.25 G4:2", bpm: 56 }),
    ask(["¿Qué va más rápido?", ""], ["Which goes faster?", ""], [["Cuatro semicorcheas en un pulso", "Four sixteenth notes in one beat"], ["Dos corcheas en un pulso", "Two eighth notes in one beat"], ["Una negra", "One quarter note"]]),
    alone({ r: "G4/5 F4:.5 E4:.5 D4 C4 | C4/1:.25 D4:.25 E4:.25 F4:.25 G4 E4:2" }), paced({ r: "G4/5 F4:.5 E4:.5 D4 C4 | C4/1:.25 D4:.25 E4:.25 F4:.25 G4 E4:2", bpm: 50 }))],
  "sixteenth-groups": [lesson("groups-mix", "rhythm", "Los dos dibujos, mezclados", "The two patterns, mixed",
    tap({ r: "G4:.5 G4:.25 G4:.25 G4:.25 G4:.25 G4:.5 G4 G4 | G4:.25 G4:.25 G4:.5 G4 G4:.5 G4:.25 G4:.25 G4", bpm: 56 }),
    alone({ r: "C4/1:.5 D4:.25 E4:.25 F4 G4:.25 F4:.25 E4:.5 D4 | E4/3:.5 F4:.25 G4:.25 F4:.25 E4:.25 D4:.5 C4:2" }), paced({ r: "C4/1:.5 D4:.25 E4:.25 F4 G4:.25 F4:.25 E4:.5 D4 | E4/3:.5 F4:.25 G4:.25 F4:.25 E4:.25 D4:.5 C4:2", bpm: 50 }))],
  triplets: [
    lesson("dotted-or-triplet", "ear", "¿Marcha o danza de duendes?", "A march or a goblins’ dance?",
      read(["Se parecen, pero no son iguales", "La corchea con puntillo y su semicorchea caben en cuatro partes. El tresillo parte el pulso en tres. Uno salta seco; el otro rueda."], ["Alike, but not the same", "A dotted eighth and its sixteenth fit into four parts. A triplet splits the beat into three. One jumps crisply; the other rolls."], { hear: { r: "G4:.75 G4:.25 G4:.75 G4:.25 G4:.3333 G4:.3333 G4:.3333 G4", bpm: 63 } }),
      ask(["¿Qué has oído?", ""], ["What did you hear?", ""], [["Tresillos", "Triplets"], ["Corcheas con puntillo", "Dotted eighth notes"]], { hear: { r: "G4:.3333 A4:.3333 B4:.3333 C5:.3333 B4:.3333 A4:.3333 G4:2", bpm: 63 } }),
      tap({ r: "G4:.75 G4:.25 G4:.75 G4:.25 G4 G4 | G4:.3333 G4:.3333 G4:.3333 G4:.3333 G4:.3333 G4:.3333 G4:2", bpm: 56 }), alone({ r: "G4/5:.75 F4:.25 E4 E4:.3333 F4:.3333 G4:.3333 E4 | D4/2:.3333 E4:.3333 F4:.3333 D4 C4:2" })),
    lesson("ties", "rhythm", "La ligadura que suma", "The tie that adds",
      read(["Dos notas, un solo golpe", "Una curva entre dos notas iguales las suma: tocas la primera y mantienes la tecla. La segunda no se vuelve a tocar."], ["Two notes, a single stroke", "A curve between two equal notes adds them up: play the first and hold the key. The second is not played again."], { staff: { r: "G4 G4 G4 G4~ | G4 G4 G4:2" }, hear: { r: "G4 G4 G4 G4~ | G4 G4 G4:2", bpm: 72 } }),
      ask(["Una blanca ligada a una negra igual. ¿Cuánto dura?", ""], ["A half note tied to the same quarter note. How long does it last?", ""], [["Tres pulsos", "Three beats"], ["Dos pulsos", "Two beats"], ["Un pulso", "One beat"]]),
      tap({ r: "G4 G4 G4:2~ | G4 G4 G4:2", bpm: 66 }), alone({ r: "E4/3 F4 G4:2~ | G4 F4 E4 D4~ | D4 E4 C4:2" })),
  ],
  syncopation: [lesson("syncopation-tune", "rhythm", "Síncopas con las dos manos", "Syncopation with both hands",
    onlyL({ l: "C3/5:2 G3/1:2 | F3/2:2 G3/1:2" }), onlyR({ r: "E4/3:.5 G4 E4:.5 G4 E4 | D4/2:.5 F4 D4:.5 E4:2" }),
    both({ r: "E4/3:.5 G4 E4:.5 G4 E4 | D4/2:.5 F4 D4:.5 E4:2", l: "C3/5:2 G3/1:2 | F3/2:2 G3/1:2" }), paced({ r: "E4/3:.5 G4 E4:.5 G4 E4 | D4/2:.5 F4 D4:.5 E4:2", l: "C3/5:2 G3/1:2 | F3/2:2 G3/1:2", bpm: 54 }))],
  "six-eight": [lesson("six-eight-hands", "rhythm", "Mecerse en 6/8", "Rocking in 6/8",
    tap({ r: "G4:.5 G4:.5 G4:.5 G4 G4:.5 | G4 G4:.5 G4:1.5", time: [6, 8], bpm: 78 }), onlyL({ l: "C3/5:1.5 G3/1:1.5 | G3/1:1.5 C3/5:1.5", time: [6, 8] }),
    onlyR({ r: "G4/5 E4:.5 G4 E4:.5 | F4/4:.5 E4:.5 D4:.5 C4:1.5", time: [6, 8] }), both({ r: "G4/5 E4:.5 G4 E4:.5 | F4/4:.5 E4:.5 D4:.5 C4:1.5", l: "C3/5:1.5 G3/1:1.5 | G3/1:1.5 C3/5:1.5", time: [6, 8] }))],
  offbeat: [lesson("soldiers", "keys", "Schumann: Marcha de los soldados", "Schumann: Soldiers’ March",
    read(["Tu ritmo, en una pieza de verdad", "Cada frase empieza con una corchea con puntillo y una semicorchea. Las demás notas son cortas y tienen un silencio detrás, como pasos firmes."], ["Your rhythm in a real piece", "Each phrase begins with a dotted eighth and a sixteenth. The other notes are short and have a rest behind them, like firm steps."]),
    ...learn("Robert Schumann:soldm", "401c1a27d47daf54", [1, 8]))],
};

/** Beyond the five lines, two or three notes at a time. */
export const FAR: Module = { id: "far-notes", stage: 2, es: "Más allá del pentagrama", en: "Beyond the staff", goalEs: "Leer las notas con líneas adicionales sin tener que contarlas.", goalEn: "Read the notes on ledger lines without having to count them.", pieces: ["Ludwig van Beethoven:ode", "Joseph Haydn:surpr"], lessons: [
  lesson("low-f-e", "reading", "Fa y mi, debajo del sol grave", "F and E, below the low G",
    read(["Un paso más abajo", "El sol grave está en la primera línea de la clave de fa. Justo debajo cuelga el fa, y el mi estrena la primera línea adicional."], ["One step further down", "The low G sits on the bottom line of the bass clef. F hangs just below it, and E uses the first ledger line."], { staff: { l: "G2 F2 E2 F2" }, mark: [40, 41], keys: [36, 72] }),
    cards("read", "G2 F2 E2", 6, "bass"), lit({ l: "G2/1 F2/2 E2/3 F2/2 | G2/1:4" }), cards("play", "G2 F2 E2 A2 C3", 7, "bass"), alone({ l: "C3/1 G2/3 F2/4 E2/5 | F2/4 G2/3 C3/1:2" })),
  lesson("low-d-c", "reading", "Re y do, el fondo de la mano izquierda", "D and C, the bottom of the left hand",
    read(["Dos líneas por debajo", "El do grave tiene dos líneas adicionales. El re va justo encima, entre las dos primeras. Recuerda ese do: es una octava por debajo del do que ya lees."], ["Two lines below", "Low C has two ledger lines. D goes just above it. Remember that C: it is an octave below the C you already read."], { staff: { l: "E2 D2 C2 C3" }, mark: [36, 38], keys: [36, 72] }),
    cards("read", "E2 D2 C2", 6, "bass"), lit({ l: "C2/5 D2/4 E2/3 F2/2 | G2/1:2 C2/5:2" }), cards("play", "C2 D2 E2 F2 G2 C3", 7, "bass"), alone({ l: "C2/5:2 C3/1:2 | F2/2 E2/3 D2/4 G2/1 | C2/5:4" })),
  lesson("high-b-c", "reading", "Si y do, arriba del todo", "B and C, at the very top",
    read(["El do de las dos líneas", "Sobre el la con una línea adicional va el si, y el do estrena la segunda. Es el espejo del do grave: los dos tienen dos líneas."], ["The C with two lines", "Above the A on its ledger line comes B, and C takes a second one. It mirrors low C: both have two lines."], { staff: { r: "A5 B5 C6 C5" }, mark: [83, 84], keys: [60, 96] }),
    cards("read", "G5 A5 B5 C6", 7), lit({ r: "G5/1 A5/2 B5/3 C6/4 | B5/3 A5/2 G5/1:2" }), cards("play", "G5 A5 B5 C6 C5", 7), alone({ r: "C5/1 G5/4 A5/5 G5/4 | A5/2 B5/3 C6/4 B5/3 | C6/4:4" })),
  lesson("below-treble", "reading", "La y sol, por debajo del do central", "A and G, below middle C",
    read(["La derecha baja a visitar a la izquierda", "Cuando la derecha baja del do central, sus notas cuelgan bajo la clave de sol. El la tiene dos líneas; el sol cuelga de la segunda."], ["The right hand visits the left", "When the right hand goes below middle C, its notes hang under the treble clef. A has two lines; G hangs from the second."], { staff: { r: "C4 B3 A3 G3" }, mark: [55, 57], keys: [48, 84] }),
    cards("read", "B3 A3 G3", 6), lit({ r: "C4/4 B3/3 A3/2 G3/1 | A3/2 B3/3 C4/4:2" }), cards("play", "G3 A3 B3 C4 E4", 7), alone({ r: "E4/5 C4/4 B3/3 A3/2 | G3/1 B3/3 C4/4:2" })),
  lesson("above-bass", "reading", "Re, mi y fa, por encima del do central", "D, E and F, above middle C",
    read(["La izquierda sube a visitar a la derecha", "El do central es la primera línea adicional sobre la clave de fa. El re va encima, el mi estrena la segunda línea y el fa va sobre ella."], ["The left hand visits the right", "Middle C is the first ledger line above the bass clef. D sits on top of it, E takes the second line and F goes above that."], { staff: { l: "C4 D4 E4 F4" }, mark: [62, 64, 65], keys: [48, 84] }),
    cards("read", "C4 D4 E4 F4", 7, "bass"), lit({ l: "C4/4 D4/3 E4/2 F4/1 | E4/2 D4/3 C4/4:2" }), cards("play", "B3 C4 D4 E4 F4", 7, "bass"), alone({ l: "G3/5 B3/3 C4/2 D4/1 | E4/1 D4/2 C4/3 B3/4 | C4/3:4" })),
  lesson("far-check", "reading", "Repaso: de punta a punta", "Review: from end to end",
    cards("play", "C2 E2 F2 G2 C3 F3 C4 E4", 8, "bass"), cards("play", "G3 A3 C4 G4 C5 A5 C6", 8), other({ r: "C5/1 G5/5 E5/3 C5/1 | A5/5 F5/3 G5/4:2", l: "C2/5:2 C3/1:2 | F2/2:2 C2/5:2" }),
    piece(["El Himno a la alegría, con acordes", ""], ["The Ode to Joy, with chords", ""], "Ludwig van Beethoven:ode", "b548812011235cd0", [1, 8], { mode: "wait" }), piece(["Entero, con pulso", ""], ["All of it, in time", ""], "Ludwig van Beethoven:ode", "b548812011235cd0", [1, 16], { mode: "tempo", speed: 0.6 })),
] };

/** Before the new keys: the two that are already known, read from the signature. */
export const SIGNATURE = lesson("signature-habit", "reading", "La armadura, sin olvidarla", "The key signature, without forgetting it",
  read(["Un aviso que vale para toda la línea", "El sostenido del principio no se repite: tienes que recordarlo tú. Antes de tocar, busca en la melodía qué notas cambia."], ["One warning for the whole line", "The sharp at the beginning is not repeated: you have to remember it. Before playing, look for the notes it changes."], { staff: { r: "G4 F4 E4 F4 | G4:4", key: 1 } }),
  ask(["Con un sostenido en la armadura, ¿cómo se toca un fa?", ""], ["With one sharp in the signature, how do you play an F?", ""], [["En la negra, fa sostenido", "On the black key, F sharp"], ["En la blanca", "On the white key"], ["Depende de la mano", "It depends on the hand"]]),
  alone({ r: "G4/1 A4 B4 G4 | D5/5 B4 A4:2 | G4/2 F#4/1 G4/2 A4/3 | G4:4", key: 1 }), alone({ r: "F4/1 G4 A4 Bb4 | C5/5 Bb4 A4 G4 | F4:4", key: -1 }));
export const KEYS2: Record<string, Lesson[]> = {
  "d-major": [lesson("sharps-reading", "reading", "Melodías con dos y tres sostenidos", "Tunes with two and three sharps",
    ask(["Dos sostenidos: ¿qué notas cambian?", ""], ["Two sharps: which notes change?", ""], [["Fa y do", "F and C"], ["Fa y sol", "F and G"], ["Si y mi", "B and E"]], { staff: { r: "D4:4", key: 2 } }),
    alone({ r: "D4/1 E4 F#4 G4 | A4/5 F#4 D4:2 | E4/2 C#4/1 D4/2:2", key: 2 }), alone({ r: "A4/1 C#5/3 E5/5 C#5 | D5/4 B4/2 A4/1:2", key: 3 }), paced({ r: "D4/1 E4 F#4 G4 | A4/5 F#4 D4:2 | E4/2 C#4/1 D4/2:2", key: 2, bpm: 58 }))],
  "flat-keys": [lesson("flats-reading", "reading", "Melodías con dos y tres bemoles", "Tunes with two and three flats",
    ask(["Tres bemoles: ¿qué notas cambian?", ""], ["Three flats: which notes change?", ""], [["Si, mi y la", "B, E and A"], ["Si, mi y re", "B, E and D"], ["Fa, do y sol", "F, C and G"]], { staff: { r: "Eb4:4", key: -3 } }),
    alone({ r: "Bb4/1 C5 D5 Eb5 | F5/5 D5 Bb4:2 | C5/2 A4/1 Bb4/2:2", key: -2 }), alone({ r: "G4/3 Ab4/4 Bb4/5 G4/3 | F4/2 Eb4/1 F4/2:2 | Eb4/1:4", key: -3 }), paced({ r: "Bb4/1 C5 D5 Eb5 | F5/5 D5 Bb4:2 | C5/2 A4/1 Bb4/2:2", key: -2, bpm: 58 }))],
  "harmonic-minor": [lesson("minor-tunes", "keys", "Una melodía en menor", "A tune in a minor key",
    read(["Busca la nota que tira hacia casa", "En la menor armónica, el sol sostenido lleva siempre un signo escrito al lado. No está en la armadura: es una visita."], ["Look for the note that pulls home", "In harmonic A minor, G sharp always has its sign written beside it. It is not in the signature: it is a visitor."], { staff: { r: "A4 B4 G#4 A4" }, hear: { r: "A4 B4 G#4 A4:2", bpm: 66 } }),
    onlyR({ r: "A4/1 B4 C5 D5 | E5/5 D5 C5 B4 | A4/2 G#4/1 A4/2 B4/3 | A4:4" }), onlyL({ l: "A2/5:2 E3/1:2 | A3/1:2 E3/2:2 | E3/1:2 E2/5:2 | A2/2:4" }),
    both({ r: "A4/1 B4 C5 D5 | E5/5 D5 C5 B4 | A4/2 G#4/1 A4/2 B4/3 | A4:4", l: "A2/5:2 E3/1:2 | A3/1:2 E3/2:2 | E3/1:2 E2/5:2 | A2/2:4" }))],
  "scales-together": [lesson("scales-crossings", "keys", "Los cruces, uno a uno", "The crossings, one by one",
    read(["Las manos no cruzan a la vez", "Subiendo en do mayor, la derecha pasa el pulgar en el fa y la izquierda cruza el 3 en el la. Practica solo esos dos momentos."], ["The hands do not cross together", "Going up in C major, the right hand passes its thumb on F and the left crosses finger 3 on A. Practise just those two moments."]),
    play(["El cruce de la derecha", "La izquierda no cambia de sitio."], ["The right hand’s crossing", "The left hand stays where it is."], { r: "D4/2 E4/3 F4/1 G4/2 | F4/1 E4/3 D4/2:2", l: "D3/4 E3/3 F3/2 G3/1 | F3/2 E3/3 D3/4:2" }, { guide: true }),
    play(["El cruce de la izquierda", "Ahora es la derecha la que sigue recta."], ["The left hand’s crossing", "Now the right hand goes straight on."], { r: "F4/1 G4/2 A4/3 B4/4 | A4/3 G4/2 F4/1:2", l: "F3/2 G3/1 A3/3 B3/2 | A3/3 G3/1 F3/2:2" }, { guide: true }),
    paced({ r: "C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5", l: "C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1", bpm: 50 }))],
  "which-key": [lesson("mozart-minuet", "keys", "Mozart: Minueto en fa mayor", "Mozart: Minuet in F major",
    read(["Un si bemol en la armadura", "Mozart lo escribió de niño. Cada compás empieza con dos corcheas y sigue con dos negras. La izquierda casi no se mueve."], ["One flat in the signature", "Mozart wrote it as a child. Each bar begins with two eighth notes and goes on with two quarters. The left hand hardly moves."]),
    ...learn("Wolfgang Amadeus Mozart:minf", "54a6cacf9b319f2e", [1, 8]))],
};

export const TRIADS: Record<string, Lesson[]> = {
  "white-majors": [lesson("majors-in-hand", "keys", "Tres acordes con negra en medio", "Three chords with a black key in the middle",
    hands({ r: "D4/1 F#4/3 A4/5 r | A4/1 C#5/3 E5/5 r | E4/1 G#4/3 B4/5 r" }), alone({ r: "D4+F#4+A4:2[D] r:2 | G4+B4+D5:2[G] r:2 | A4+C#5+E5:2[A] r:2 | D4+F#4+A4:4[D]", key: 2 }),
    both({ r: "F#4 A4 F#4 D4 | B4 A4 G4:2 | A4 E4 A4 G4 | F#4:4", l: "D3+F#3+A3:4 | G2+B2+D3:4 | A2+C#3+E3:4 | D3+F#3+A3:4", key: 2 }))],
  "black-majors": [lesson("majors-review", "keys", "Los doce mayores, por parejas", "The twelve major chords, in pairs",
    read(["Un acorde y su vecino", "Si conoces re, conoces re bemol: baja los tres dedos un semitono. Sirve para comprobar cualquier acorde que dudes."], ["A chord and its neighbour", "If you know D, you know D flat: lower all three fingers a half step. It lets you check any chord you are not sure of."], { hear: { r: "D4+F#4+A4:2 Db4+F4+Ab4:2", bpm: 60 } }),
    hands({ r: "D4+F#4+A4:2[D] Db4+F4+Ab4:2[Db] | E4+G#4+B4:2[E] Eb4+G4+Bb4:2[Eb] | A4+C#5+E5:2[A] Ab4+C5+Eb5:2[Ab]" }), drill(["Primero, seis", ""], ["Six to begin with", ""], "chord", 2, 6, { kinds: [""], roots: ["D", "Db", "E", "Eb", "A", "Ab"] }), drill(["Y ahora los doce", ""], ["And now all twelve", ""], "chord", 2, 8, { kinds: [""] }))],
  "white-minors": [lesson("major-minor-switch", "keys", "De mayor a menor con un dedo", "From major to minor with one finger",
    read(["Solo se mueve el de en medio", "Baja la tercera un semitono y el acorde se oscurece. Los otros dos dedos no se mueven."], ["Only the middle one moves", "Lower the third by a half step and the chord darkens. The other two fingers do not move."], { hear: { r: "C4+E4+G4:2 C4+Eb4+G4:2", bpm: 60 } }),
    hands({ r: "C4+E4+G4:2[C] C4+Eb4+G4:2[Cm] | F4+A4+C5:2[F] F4+Ab4+C5:2[Fm] | G4+B4+D5:2[G] G4+Bb4+D5:2[Gm]" }), alone({ r: "D4+F#4+A4:2[D] D4+F4+A4:2[Dm] | A4+C#5+E5:2[A] A4+C5+E5:2[Am]" }), drill(["Mayor o menor", ""], ["Major or minor", ""], "chord", 2, 8, { kinds: ["", "m"], roots: ["C", "D", "E", "F", "G", "A"] }))],
  "black-minors": [lesson("triads-song", "keys", "Una canción en menor", "A song in a minor key",
    onlyL({ l: "B2+D3+F#3:4[Bm] | G2+B2+D3:4[G] | A2+C#3+E3:4[A] | B2+D3+F#3:4[Bm]", key: 2 }), onlyR({ r: "F#4 F#4 E4 D4 | D4:2 B3:2 | C#4 D4 E4 C#4 | D4:4", key: 2 }),
    both({ r: "F#4 F#4 E4 D4 | D4:2 B3:2 | C#4 D4 E4 C#4 | D4:4", l: "B2+D3+F#3:4[Bm] | G2+B2+D3:4[G] | A2+C#3+E3:4[A] | B2+D3+F#3:4[Bm]", key: 2 }), paced({ r: "F#4 F#4 E4 D4 | D4:2 B3:2 | C#4 D4 E4 C#4 | D4:4", l: "B2+D3+F#3:4 | G2+B2+D3:4 | A2+C#3+E3:4 | B2+D3+F#3:4", key: 2, bpm: 58 }))],
  "inversions-everywhere": [lesson("nearest-chord", "keys", "La inversión más cercana", "The nearest inversion",
    read(["Muévete lo menos posible", "Entre dos acordes casi siempre hay una nota común. Déjala quieta y lleva los otros dedos a la tecla más próxima."], ["Move as little as you can", "Two chords nearly always share a note. Leave it still and take the other fingers to the nearest key."], { hear: { r: "G4+B4+D5:2 G4+C5+E5:2", bpm: 60 } }),
    ask(["De sol mayor a do mayor, ¿qué nota se queda?", ""], ["From G major to C major, which note stays?", ""], [["Sol", "G"], ["Si", "B"], ["Re", "D"]]),
    hands({ r: "G4+B4+D5:2[G] G4+C5+E5:2[C] | G4+B4+D5:2[G] F#4+A4+D5:2[D] | G4+B4+D5:4[G]", key: 1 }), alone({ r: "F4+A4+C5:2[F] F4+Bb4+D5:2[Bb] | F4+A4+C5:2[F] E4+G4+C5:2[C] | F4+A4+C5:4[F]", key: -1 }))],
  "read-triads": [lesson("prelude-in-c", "keys", "Bach: el Preludio en do, por acordes", "Bach: the Prelude in C, chord by chord",
    read(["Acordes deshechos", "Todo el preludio son acordes tocados nota a nota. En cada compás la mano adopta una forma y la repite. Lee la forma, no dieciséis notas."], ["Chords taken apart", "The whole prelude is made of chords played one note at a time. In each bar the hand takes a shape and repeats it. Read the shape, not sixteen notes."]),
    play(["Los cuatro primeros, en bloque", "Son los acordes de los cuatro primeros compases."], ["The first four, in blocks", "These are the chords of the first four bars."], { r: "G4+C5+E5:4 | A4+D5+F5:4 | G4+D5+F5:4 | G4+C5+E5:4", l: "C4+E4:4 | C4+D4:4 | B3+D4:4 | C4+E4:4" }, { guide: true }),
    piece(["Ahora, deshechos", ""], ["Now taken apart", ""], "Johann Sebastian Bach:wtc846", "b11bdb7fe924ab82", [1, 4], { mode: "wait" }), piece(["Hasta la primera llegada", ""], ["As far as the first arrival", ""], "Johann Sebastian Bach:wtc846", "b11bdb7fe924ab82", [5, 11], { mode: "wait" }), piece(["Con pulso", ""], ["In time", ""], "Johann Sebastian Bach:wtc846", "b11bdb7fe924ab82", [1, 11], { mode: "tempo", speed: 0.5 }))],
};

export const FINGERS2: Record<string, Lesson[]> = {
  "arpeggio-crossing": [lesson("arpeggio-keys", "keys", "Arpegios cortos en otras teclas", "Short arpeggios on other keys",
    onlyR({ r: "G4/1:.5 B4/2:.5 D5/3:.5 G5/5:.5 D5:.5 B4:.5 G4 | D4/1:.5 F#4/2:.5 A4/3:.5 D5/5:.5 A4:.5 F#4:.5 D4", key: 1 }), onlyL({ l: "A2/5:.5 C3/4:.5 E3/2:.5 A3/1:.5 E3:.5 C3:.5 A2 | F2/5:.5 A2/4:.5 C3/2:.5 F3/1:.5 C3:.5 A2:.5 F2" }),
    ask(["¿Qué se mueve al pasar el pulgar en un arpegio?", ""], ["What moves when the thumb passes in an arpeggio?", ""], [["Todo el brazo, de lado", "The whole arm, sideways"], ["Solo el pulgar, estirándose", "Only the thumb, stretching"], ["El hombro, hacia arriba", "The shoulder, upwards"]]),
    paced({ r: "G4/1:.5 B4/2:.5 D5/3:.5 G5/5:.5 D5:.5 B4:.5 G4 | D4/1:.5 F#4/2:.5 A4/3:.5 D5/5:.5 A4:.5 F#4:.5 D4", key: 1, bpm: 50 }))],
  "left-leaps": [lesson("leaps-in-time", "keys", "Llegar a tiempo al salto", "Getting to the leap on time",
    read(["Suelta antes para llegar antes", "El tiempo del viaje se le quita a la nota de la que sales, nunca a la nota a la que llegas. El bajo puede ser corto."], ["Let go sooner to arrive sooner", "The time for the journey is taken from the note you leave, never from the one you reach. The bass may be short."]),
    onlyL({ l: "C2/5 E3+G3 C3/5 E3+G3 | G2/5 F3+G3 C3/5:2" }), steady({ l: "C2/5 E3+G3 C3/5 E3+G3 | G2/5 F3+G3 C3/5:2", bpm: 52 }), both({ r: "E4/1:2 G4/3:2 | F4/2 D4/1 E4/2:2", l: "C2/5 E3+G3 C3/5 E3+G3 | G2/5 F3+G3 C3/5:2" }))],
  "travel-study": [lesson("clementi-first", "keys", "Clementi: la primera página de una sonatina", "Clementi: the first page of a sonatina",
    read(["Escalas que cuentan algo", "Aquí están las escalas y los arpegios que has practicado, convertidos en música. Decide los dedos de la derecha antes de correr."], ["Scales that say something", "Here are the scales and arpeggios you have practised, turned into music. Decide the right-hand fingers before going fast."]),
    ...learn("Muzio Clementi:cl361", "c3e0b29caf5fc966", [1, 8], [1, 15], 0.4))],
};

export const COLOURS: Record<string, Lesson[]> = {
  sus2: [lesson("sus-song", "keys", "Suspender dentro de una canción", "Suspending inside a song",
    both({ r: "A4+D5+E5:2[Asus4] A4+C#5+E5:2[A] | D4+G4+A4:2[Dsus4] D4+F#4+A4:2[D]", l: "A2:4 | D3:4", key: 2 }, true), alone({ r: "G4+C5+D5:2[Gsus4] G4+B4+D5:2[G] | C4+D4+G4:2[Csus2] C4+E4+G4:2[C]", l: "G2:4 | C3:4" }), rest(["sus4", "sus2"]), mixed(["sus4", "sus2"], 6))],
  "added-ninth": [lesson("colours-review", "keys", "Repaso: cuatro colores para un acorde", "Review: four colours for one chord",
    read(["Mismo acorde, otra luz", "Partiendo de do mayor: con el fa se suspende, con el la se endulza y con el re de arriba brilla. Escucha los tres."], ["The same chord in another light", "Starting from C major: F suspends it, A sweetens it and the D on top makes it shine. Listen to all three."], { hear: { r: "C4+F4+G4:2 C4+E4+G4+A4:2 C4+E4+G4+D5:2", bpm: 60 } }),
    ask(["¿Qué acorde suena?", ""], ["Which chord is this?", ""], [["Suspendido", "Suspended"], ["Con sexta", "With a sixth"], ["Con novena añadida", "With an added ninth"]], { hear: { r: "G4+C5+D5:4", bpm: 60 } }), drill(["De oído", ""], ["By ear", ""], "quality", 1, 6, { kinds: ["", "sus4", "6"] }), mixed(["sus4", "sus2", "6", "add9"]))],
  "power-chords": [lesson("dominants-first", "keys", "Seis séptimas para empezar", "Six sevenths to begin with",
    read(["Tríada mayor más un piso", "La séptima de dominante está un tono por debajo de la octava. Si buscas la octava y bajas un tono, la encuentras."], ["A major triad plus one floor", "The dominant seventh lies a whole step below the octave. Look for the octave, go down a whole step and there it is."], { hear: { r: "G4+B4+D5:2 G4+B4+D5+F5:2", bpm: 60 } }),
    press(["Do 7", "Do, mi, sol y si bemol."], ["C7", "C, E, G and B flat."], { exact: [60, 64, 67, 70], hint: ["Un tono por debajo del do agudo está el si bemol.", "B flat is a whole step below the high C."] }), hands({ r: "G4+B4+D5:2[G] G4+B4+D5+F5:2[G7] | C4+E4+G4:4[C]" }), easy(["7"]))],
  "dominant-resolves": [lesson("dominants-in-hands", "keys", "Tensión y descanso con las dos manos", "Tension and rest with both hands",
    onlyL({ l: "D3:2 G2:2 | C3:4 | G2:2 C3:2 | F2:4" }), both({ r: "F#4+C5+D5:2[D7] G4+B4+D5:2[G] | E4+G4+C5:4[C] | F4+B4+D5:2[G7] E4+Bb4+C5:2[C7] | F4+A4+C5:4[F]", l: "D3:2 G2:2 | C3:4 | G2:2 C3:2 | F2:4" }, true), alone({ r: "F4+B4+D5:2[G7] E4+G4+C5:2[C] | E4+Bb4+C5:2[C7] F4+A4+C5:2[F]", l: "G2:2 C3:2 | C3:2 F2:2" }), rest(["7"], 6))],
  "slash-chords": [lesson("prelude-in-a", "keys", "Chopin: un preludio de dos frases", "Chopin: a prelude in two phrases",
    read(["Bajo, acorde, acorde", "Es el Preludio en la mayor, escrito aquí en sol para que sea más cómodo. Cada frase es una séptima que busca su casa."], ["Bass, chord, chord", "This is the Prelude in A major, written here in G to make it more comfortable. Each phrase is a seventh looking for its home."]),
    ...learn("Frédéric Chopin:pre287", "41f3f7737f05ae67", [1, 9], [1, 17]))],
};

export const STYLE2: Record<string, Lesson[]> = {
  "waltz-lh": [lesson("waltz-both", "keys", "Un vals en la menor", "A waltz in A minor",
    onlyL({ l: "A2/5 E3+C4 E3+C4 | E2/5 D3+G#3 D3+G#3 | A2/5 E3+C4 E3+C4 | A2:3", time: [3, 4] }), onlyR({ r: "E5/5:2 C5/3 | B4/2:2 D5/4 | C5/3 B4/2 A4/1 | A4:3", time: [3, 4] }),
    both({ r: "E5/5:2 C5/3 | B4/2:2 D5/4 | C5/3 B4/2 A4/1 | A4:3", l: "A2/5 E3+C4 E3+C4 | E2/5 D3+G#3 D3+G#3 | A2/5 E3+C4 E3+C4 | A2:3", time: [3, 4] }), paced({ r: "E5/5:2 C5/3 | B4/2:2 D5/4 | C5/3 B4/2 A4/1 | A4:3", l: "A2/5 E3+C4 E3+C4 | E2/5 D3+G#3 D3+G#3 | A2/5 E3+C4 E3+C4 | A2:3", time: [3, 4], bpm: 72 }))],
  "ballad-lh": [lesson("ballad-tune", "keys", "Una balada con melodía", "A ballad with a tune",
    onlyR({ r: "E5/3:3 D5/2 | C5/1:4 | A4/1:2 C5/3:2 | B4/2:4" }), both({ r: "E5/3:3 D5/2 | C5/1:4 | A4/1:2 C5/3:2 | B4/2:4", l: "C3/5 G3/2 C4/1 G3 | A2/5 E3/2 A3/1 E3 | F2/5 C3/2 F3/1 C3 | G2/5 D3/2 G3/1 D3" }),
    paced({ r: "E5/3:3 D5/2 | C5/1:4 | A4/1:2 C5/3:2 | B4/2:4", l: "C3/5 G3/2 C4/1 G3 | A2/5 E3/2 A3/1 E3 | F2/5 C3/2 F3/1 C3 | G2/5 D3/2 G3/1 D3", bpm: 60 }))],
  "pop-pattern": [lesson("pop-hands", "keys", "El ritmo pop, mano a mano", "The pop rhythm, hand by hand",
    read(["Cuenta en corcheas", "Uno, dos, tres; uno, dos, tres; uno, dos. La derecha cae en cada «uno». La izquierda solo suena al principio."], ["Count in eighth notes", "One, two, three; one, two, three; one, two. The right hand lands on each “one”. The left plays only at the start."], { hear: { r: "E4+G4:1.5 E4+G4:1.5 E4+G4", l: "C3:4", bpm: 80 } }),
    onlyR({ r: "E4+G4:1.5 E4+G4:1.5 E4+G4 | D4+G4:1.5 D4+G4:1.5 D4+G4" }), steady({ r: "E4+G4:1.5 E4+G4:1.5 E4+G4 | D4+G4:1.5 D4+G4:1.5 D4+G4", bpm: 60 }), both({ r: "E4+G4:1.5 E4+G4:1.5 E4+G4 | D4+G4:1.5 D4+G4:1.5 D4+G4 | E4+G4:4", l: "C3:4 | G2:4 | C3:4" }), paced({ r: "E4+G4:1.5 E4+G4:1.5 E4+G4 | D4+G4:1.5 D4+G4:1.5 D4+G4 | E4+G4:4", l: "C3:4 | G2:4 | C3:4", bpm: 60 }))],
  "walking-bass": [lesson("walk-between", "keys", "Caminar de un acorde a otro", "Walking from one chord to another",
    ask(["El bajo está en do y el compás siguiente empieza en fa. ¿Qué nota prepara mejor la llegada?", ""], ["The bass is on C and the next bar begins on F. Which note best prepares the arrival?", ""], [["Mi, justo al lado", "E, right beside it"], ["Do, sin moverse", "C, without moving"], ["Si, bien lejos", "B, far away"]]),
    onlyL({ l: "C3/5 D3/4 Eb3/3 E3/2 | F3/1 A3/1 G3/2 Gb3/3 | F3/4:4" }), steady({ l: "C3/5 D3/4 Eb3/3 E3/2 | F3/1 A3/1 G3/2 Gb3/3 | F3/4:4", bpm: 66 }), both({ r: "E4+Bb4:2 E4+Bb4:2 | Eb4+A4:2 Eb4+A4:2 | Eb4+A4:4", l: "C3/5 D3/4 Eb3/3 E3/2 | F3/1 A3/1 G3/2 Gb3/3 | F3/4:4" }))],
  boogie: [lesson("boogie-both", "keys", "Boogie con las dos manos", "Boogie with both hands",
    onlyR({ r: "G4/4:.5 E4/2:.5 G4 C5/5 G4 | Eb4/2 E4/3 C4/1:2" }), both({ r: "E4/3:4 | G4/5:2 E4/3:2 | C4/1:4", l: "C3+G3 C3+A3 C3+Bb3 C3+A3 | C3+G3 C3+A3 C3+Bb3 C3+A3 | C3+G3:4" }),
    both({ r: "G4/4:.5 E4/2:.5 G4 C5/5 G4 | Eb4/2 E4/3 C4/1:2", l: "C3+G3 C3+A3 C3+Bb3 C3+A3 | C3+G3 C3+A3 C3+G3:2" }))],
  "lead-sheet": [lesson("chopin-waltz-easy", "keys", "Chopin: un vals, en versión fácil", "Chopin: a waltz, in an easy version",
    read(["La izquierda ya la conoces", "Es el Vals en la menor, simplificado. La izquierda deshace los acordes en tres negras. Más adelante tocarás el original."], ["You already know the left hand", "This is the Waltz in A minor, simplified. The left hand breaks the chords into three quarter notes. Later you will play the original."]),
    ...learn("Frédéric Chopin:walam", "e76b60034c1f9d92", [1, 9], [1, 17]))],
};

/** On the way to the minuet and the arabesque. */
export const MELODY = lesson("schumann-melody", "keys", "Schumann: Melodía", "Schumann: Melody",
  read(["Una canta y la otra mece", "Las dos manos están en clave de sol al principio. La izquierda toca corcheas suaves; que nunca tapen a la derecha."], ["One sings and the other rocks", "Both hands are in the treble clef at the beginning. The left plays soft eighth notes; never let them cover the right."]),
  ...learn("Robert Schumann:melo", "591fa5b9b853fb12", [1, 4], [1, 8]));
export const RUNS = lesson("arabesque-fingers", "keys", "Preparar los dedos de la Arabesca", "Getting your fingers ready for the Arabesque",
  read(["Cinco notas de un solo impulso", "La Arabesca lanza cuatro semicorcheas hacia una corchea. Es un gesto, no cinco: la mano cae en la primera y se suelta en la última."], ["Five notes in one impulse", "The Arabesque throws four sixteenth notes at an eighth. It is one gesture, not five: the hand drops on the first and lets go on the last."], { hear: { r: "A4:.25 B4:.25 C5:.25 B4:.25 A4:.5' r:.5", bpm: 80 } }),
  onlyR({ r: "A4/1:.25 B4/2:.25 C5/3:.25 B4/2:.25 A4/1:.5' r:.5 | A4/1:.25 B4/2:.25 C5/3:.25 D5/4:.25 E5/5:.5' r:.5", time: [2, 4] }, true), onlyL({ l: "A3/5:.25 B3/4:.25 C4/3:.25 B3/4:.25 A3/5:.5' r:.5 | A3/5:.25 B3/4:.25 C4/3:.25 D4/2:.25 E4/1:.5' r:.5", time: [2, 4] }, true),
  paced({ r: "A4/1:.25 B4/2:.25 C5/3:.25 B4/2:.25 A4/1:.5' r:.5 | A4/1:.25 B4/2:.25 C5/3:.25 D5/4:.25 E5/5:.5' r:.5", time: [2, 4], bpm: 50 }), paced({ l: "A3/5:.25 B3/4:.25 C4/3:.25 B3/4:.25 A3/5:.5' r:.5 | A3/5:.25 B3/4:.25 C4/3:.25 D4/2:.25 E4/1:.5' r:.5", time: [2, 4], bpm: 50 }));
