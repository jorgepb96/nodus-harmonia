/**
 * The small steps between the first ones: one new thing at a time, practised by itself, then with what was there before.
 * Notes come one or two at a time: seen with help, named, found on the keys, and at last read with no help. docs/progresion.md tells why.
 */
import { ask, drill, lesson, play, press, read, type Lesson, type LessonStep, type Module } from "./lesson.ts";
import type { Example } from "./notation.ts";
import type { Card } from "./reading.ts";
type Clef = "treble" | "bass";
// --- Steps that come back again and again, always with the same words.
export const lit = (staff: Example): LessonStep => play(["Primero, con luces", "Sigue las teclas que se iluminan y mira qué nota escrita es cada una."], ["First, with lights", "Follow the keys that light up and look at which written note each one is."], staff, { guide: true });
export const alone = (staff: Example): LessonStep => play(["Ahora, léelo tú", "Las teclas ya no se iluminan. Mira la nota, piensa dónde está y tócala. Si fallas dos veces, te ayudo."], ["Now you read it", "The keys no longer light up. Look at the note, think where it is and play it. If you miss twice, I will help you."], staff, { eyes: true });
export const other = (staff: Example): LessonStep => play(["Otra, sin ayuda", "Los ojos en el papel, no en las manos."], ["Another one, without help", "Eyes on the page, not on your hands."], staff, { eyes: true });
export const paced = (staff: Example): LessonStep => play(["Con pulso", "La misma melodía, despacio y sin parar. Si se te escapa una nota, sigue con la siguiente."], ["In time", "The same tune, slowly and without stopping. If you miss a note, go on with the next one."], { bpm: 60, ...staff }, { mode: "tempo", eyes: true, goal: 60 });
export const hands = (staff: Example): LessonStep => play(["Despacio, dedo a dedo", "Usa el dedo que marca cada tecla. Los demás esperan apoyados, sin apretar."], ["Slowly, finger by finger", "Use the finger shown on each key. The others wait, resting, without pressing."], staff, { guide: true });
export const steady = (staff: Example): LessonStep => play(["Igual, con pulso", "Todas las notas, igual de largas y de fuertes."], ["The same, in time", "Every note as long and as loud as the others."], { bpm: 60, ...staff }, { mode: "tempo", guide: true, goal: 60 });
export const tap = (staff: Example): LessonStep => play(["Solo el ritmo", "En cualquier tecla. Cuenta en voz alta."], ["Just the rhythm", "On any key. Count aloud."], { bpm: 72, ...staff }, { mode: "tap", goal: 60 });
export const cards = (card: Card, notes: string, n = 6, clef: Clef = "treble"): LessonStep => drill(["Tarjetas", ""], ["Cards", ""], card === "find" || card === "name" ? card : clef, 1, n, { card, notes });
const CDE = "C4 D4 E4", FIVE = "C4 D4 E4 F4 G4", UP = "G4 A4 B4 C5 D5", ALL = "C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5", LOW = "C3 D3 E3 F3 G3", BASS = "G2 A2 B2 C3 D3 E3 F3 G3 A3 B3 C4";

/** Between the lessons of the first keys. */
export const KEYS: Record<string, Lesson[]> = {
  "do-re-mi": [
    lesson("cde-find", "keys", "Do, re y mi, sin marcas", "C, D and E, without marks",
      read(["Tres teclas y nada más", "Antes de seguir, vamos a dejarlas bien aprendidas. Busca siempre la pareja de negras: do a un lado, re en medio y mi al otro."], ["Three keys and nothing else", "Before going on, let us learn them well. Always look for the pair of black keys: C on one side, D in the middle and E on the other."], { mark: [60, 62, 64], keys: [48, 84] }),
      cards("find", CDE, 6), cards("name", CDE, 6),
      press(["Todos los re", "Hay tres en este trozo del teclado."], ["Every D", "There are three on this part of the keyboard."], { exact: [50, 62, 74], keys: [48, 83], hint: ["Entre las dos negras de cada pareja.", "Between the two black keys of each pair."] })),
    lesson("fa-sol", "keys", "Fa y sol", "F and G",
      read(["Al empezar el trío", "Fa está justo a la izquierda de las tres negras. Sol es la blanca siguiente, entre la primera y la segunda negra."], ["Where the three begin", "F is just to the left of the three black keys. G is the next white key, between the first and the second black one."], { mark: [65, 67], keys: [48, 84], hear: { r: "F4 G4:2" } }),
      cards("find", "F4 G4", 4), cards("name", "F4 G4 C4", 5), cards("find", FIVE, 7)),
    lesson("la-si", "keys", "La y si", "A and B",
      read(["Al terminar el trío", "Si está justo a la derecha de las tres negras. La es la blanca anterior, entre la segunda y la tercera negra."], ["Where the three end", "B is just to the right of the three black keys. A is the white key before it, between the second and the third black one."], { mark: [69, 71], keys: [48, 84], hear: { r: "A4 B4:2" } }),
      cards("find", "A4 B4", 4), cards("name", "A4 B4 F4 G4", 6), cards("find", "F4 G4 A4 B4", 6)),
  ],
  "middle-c": [
    lesson("keys-review", "keys", "Repaso: orientarte en el teclado", "Review: finding your way on the keyboard",
      read(["Lo que ya sabes", "Dos negras juntas señalan do, re y mi. Tres negras juntas señalan fa, sol, la y si. Vamos a mezclarlas todas."], ["What you already know", "Two black keys together point to C, D and E. Three black keys together point to F, G, A and B. Let us mix them all."], { mark: [60, 62, 64, 65, 67, 69, 71], keys: [48, 84] }),
      cards("name", "C4 D4 E4 F4 G4 A4 B4", 7), cards("find", "C4 D4 E4 F4 G4 A4 B4", 7),
      ask(["Ves tres negras juntas. ¿Qué blanca está justo a su derecha?", ""], ["You see three black keys together. Which white key is just to their right?", ""], [["Si", "B"], ["Fa", "F"], ["Do", "C"]])),
  ],
};

/** The fingers by themselves, before any reading. */
export const FINGERS: Module = { id: "first-fingers", es: "Dedos que obedecen", en: "Fingers that obey", goalEs: "Mover cada dedo por separado, con cada mano, sin tensión.", goalEn: "Move each finger by itself, with either hand, without tension.", pieces: [], lessons: [
  lesson("wake-fingers", "keys", "Un dedo cada vez", "One finger at a time",
    read(["Solo se mueve el que toca", "Apoya los cinco dedos de la mano derecha de do a sol. Baja uno y deja los otros tranquilos sobre sus teclas."], ["Only the one that plays moves", "Rest the five fingers of your right hand from C to G. Lower one and leave the others quiet on their keys."], { fingers: "R" }),
    play(["Pulgar e índice", "Los dedos 1 y 2, por turnos."], ["Thumb and index", "Fingers 1 and 2, taking turns."], { r: "C4/1 D4/2 C4/1 D4/2 | C4/1:2 D4/2:2" }, { guide: true }),
    play(["Índice y corazón", "Los dedos 2 y 3."], ["Index and middle", "Fingers 2 and 3."], { r: "D4/2 E4/3 D4/2 E4/3 | D4/2:2 E4/3:2" }, { guide: true }),
    play(["Anular y meñique", "Los dedos 4 y 5 son los más torpes, y es normal. Ve más despacio."], ["Ring and little finger", "Fingers 4 and 5 are the clumsiest, and that is normal. Go more slowly."], { r: "F4/4 G4/5 F4/4 G4/5 | F4/4:2 G4/5:2" }, { guide: true })),
  lesson("finger-steps", "keys", "Dedos vecinos, en fila", "Neighbouring fingers in a row",
    read(["Como si caminaras", "Un dedo no sube hasta que baja el siguiente. Así las notas quedan unidas."], ["As if you were walking", "One finger does not come up until the next goes down. That way the notes are joined."], { hear: { r: "C4 D4 E4 F4 | G4:4", bpm: 80 } }),
    hands({ r: "C4/1 D4/2 E4/3 D4/2 | C4/1 D4/2 E4/3:2" }), play(["De arriba abajo", "Empieza el meñique."], ["From top to bottom", "The little finger begins."], { r: "G4/5 F4/4 E4/3 F4/4 | G4/5 F4/4 E4/3:2" }, { guide: true }), cards("find", "C4 D4 E4 F4 G4 A4 B4", 5)),
  lesson("finger-skips", "keys", "Saltarse un dedo", "Skipping a finger",
    read(["Una tecla sí, otra no", "Cada tecla ya tiene su dedo. Si la melodía se salta una tecla, la mano se salta un dedo y no se mueve del sitio."], ["One key yes, the next one no", "Each key already has its finger. If the tune skips a key, the hand skips a finger and stays where it is."], { fingers: "R", mark: [60, 64, 67], digits: { 60: 1, 64: 3, 67: 5 }, keys: [48, 84] }),
    ask(["El pulgar está en do. ¿Qué dedo toca el mi?", ""], ["Your thumb is on C. Which finger plays E?", ""], [["El 3", "Finger 3"], ["El 2", "Finger 2"], ["El 4", "Finger 4"]]),
    hands({ r: "C4/1 E4/3 C4/1 E4/3 | G4/5 E4/3 G4/5:2" }), play(["Con el 2 y el 4", "Las teclas de en medio."], ["With 2 and 4", "The keys in between."], { r: "D4/2 F4/4 D4/2 F4/4 | D4/2 F4/4 E4/3:2" }, { guide: true })),
  lesson("repeat-notes", "keys", "La misma tecla, varias veces", "The same key, several times",
    read(["Soltar para volver a tocar", "La tecla tiene que subir antes de bajar otra vez. Muévete desde la muñeca, suelta, como si dieras golpecitos en una mesa."], ["Let go to play again", "The key has to come up before it goes down again. Move from a loose wrist, as if you were tapping lightly on a table."], { hear: { r: "E4 E4 E4:2", bpm: 84 } }),
    hands({ r: "C4/1 C4 D4/2 D4 | E4/3 E4 E4:2" }), hands({ r: "G4/5 G4 F4/4 F4 | E4/3 E4 D4/2 D4 | C4/1:4" }), cards("name", "C4 D4 E4 F4 G4 A4 B4", 5)),
  lesson("wake-left", "keys", "Los dedos de la izquierda", "The fingers of the left hand",
    read(["El pulgar queda a la derecha", "El meñique va en do y el pulgar, en sol. Es la otra mano, así que los números van al revés."], ["The thumb is on the right", "The little finger goes on C and the thumb on G. It is the other hand, so the numbers run the other way."], { fingers: "L" }),
    play(["Pulgar e índice", "Con la izquierda: sol y fa."], ["Thumb and index", "With the left hand: G and F."], { l: "G3/1 F3/2 G3/1 F3/2 | G3/1:2 F3/2:2" }, { guide: true, fingers: "L" }),
    play(["Corazón, anular y meñique", "Mi, re y do. Despacio."], ["Middle, ring and little finger", "E, D and C. Slowly."], { l: "E3/3 D3/4 C3/5 D3/4 | E3/3 D3/4 C3/5:2" }, { guide: true, fingers: "L" }),
    ask(["En la mano izquierda, ¿qué dedo está más a la derecha?", ""], ["In your left hand, which finger is furthest to the right?", ""], [["El pulgar", "The thumb"], ["El meñique", "The little finger"], ["El corazón", "The middle finger"]])),
  lesson("left-skips", "keys", "La izquierda también salta", "The left hand skips too",
    read(["Los mismos saltos, con la otra mano", "Do con el 5, mi con el 3 y sol con el 1. Los demás esperan sobre su tecla."], ["The same skips with the other hand", "C with 5, E with 3 and G with 1. The others wait on their keys."], { fingers: "L", mark: [48, 52, 55], digits: { 48: 5, 52: 3, 55: 1 }, keys: [36, 72] }),
    hands({ l: "C3/5 E3/3 C3/5 E3/3 | G3/1 E3/3 C3/5:2" }), hands({ l: "C3/5 G3/1 E3/3 G3/1 | D3/4 F3/2 E3/3:2" }), cards("find", "C4 D4 E4 F4 G4 A4 B4", 5)),
  lesson("hands-turns", "keys", "Una mano contesta a la otra", "One hand answers the other",
    read(["Por turnos", "Primero toca la derecha y después la izquierda repite lo mismo más abajo. Mientras una toca, la otra espera ya colocada."], ["Taking turns", "First the right hand plays, then the left repeats the same lower down. While one plays, the other waits, already in place."], { fingers: "both" }),
    hands({ r: "C4/1 D4/2 E4/3:2 | r:4", l: "r:4 | C3/5 D3/4 E3/3:2" }), hands({ r: "E4/3 D4/2 C4/1:2 | r:4 | G4/5 E4/3 C4/1:2 | r:4", l: "r:4 | E3/3 D3/4 C3/5:2 | r:4 | G3/1 E3/3 C3/5:2" })),
  lesson("first-tunes", "keys", "Tres melodías con cinco dedos", "Three tunes with five fingers",
    play(["Bollitos calientes", "Es una canción inglesa muy antigua. Solo tres dedos: 3, 2 y 1."], ["Hot Cross Buns", "A very old English song. Just three fingers: 3, 2 and 1."], { r: "E4/3 D4/2 C4/1:2 | E4/3 D4/2 C4/1:2 | C4 C4 D4/2 D4 | E4/3 D4/2 C4/1:2" }, { guide: true }),
    play(["Remando suavemente", "Empieza el meñique y luego salta al 3."], ["Lightly Row", "The little finger begins and then you skip to 3."], { r: "G4/5 E4/3 E4:2 | F4/4 D4/2 D4:2 | C4/1 D4/2 E4/3 F4/4 | G4/5 G4 G4:2" }, { guide: true }),
    play(["La izquierda también canta", "La primera canción, con la otra mano."], ["The left hand sings too", "The first song, with the other hand."], { l: "E3/3 D3/4 C3/5:2 | E3/3 D3/4 C3/5:2 | C3 C3 D3/4 D3 | E3/3 D3/4 C3/5:2" }, { guide: true, fingers: "L" })),
] };

/** Between the lessons of the beat. */
export const BEAT: Record<string, Lesson[]> = {
  "halves-wholes": [
    lesson("count-aloud", "rhythm", "Contar en voz alta", "Counting aloud",
      read(["Tu voz es el metrónomo", "Di «uno, dos, tres, cuatro» sin parar, y toca solo cuando toca. Una nota larga se sigue contando mientras suena."], ["Your voice is the metronome", "Say “one, two, three, four” without stopping, and play only when it is time. A long note keeps being counted while it sounds."], { staff: { r: "G4:2 G4 G4 | G4:4" }, hear: { r: "G4:2 G4 G4 | G4:4", bpm: 72 } }),
      tap({ r: "G4 G4 G4:2 | G4 G4 G4:2" }), tap({ r: "G4:2 G4 G4 | G4 G4 G4:2 | G4:4" }), drill(["Ritmos cortos", ""], ["Short rhythms", ""], "rhythm", 1, 3)),
    lesson("tune-in-time", "rhythm", "Una melodía con pulso", "A tune in time",
      read(["Dos cosas a la vez", "Vas a unir lo que ya sabes: los dedos y el pulso. Las teclas se iluminan para que solo pienses en llegar a tiempo."], ["Two things at once", "You are going to join what you already know: the fingers and the beat. The keys light up so that you only have to think of being on time."], { hear: { r: "E4 D4 C4:2 | E4 D4 C4:2", bpm: 60 } }),
      tap({ r: "E4 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2", bpm: 60 }), hands({ r: "E4/3 D4/2 C4/1:2 | E4/3 D4/2 C4/1:2 | C4 C4 D4/2 D4 | E4/3 D4/2 C4/1:2" }), steady({ r: "E4/3 D4/2 C4/1:2 | E4/3 D4/2 C4/1:2 | C4 C4 D4/2 D4 | E4/3 D4/2 C4/1:2" })),
  ],
  rests: [
    lesson("rests-more", "rhythm", "Callar a tiempo", "Being silent on time",
      ask(["¿Cuántos pulsos se calla en un silencio de negra?", ""], ["How many beats of silence is a quarter rest?", ""], [["Uno", "One"], ["Dos", "Two"], ["Cuatro", "Four"]]),
      tap({ r: "G4 G4 G4 r | G4 G4 G4 r" }), tap({ r: "G4 r G4 G4 | G4:2 r:2 | G4 r G4 r" }), steady({ r: "C4/1 D4/2 E4/3 r | E4/3 D4/2 C4/1 r" })),
  ],
  "four-four": [
    lesson("beat-review", "rhythm", "Repaso: leer ritmos", "Review: reading rhythms",
      drill(["¿Cuánto dura?", ""], ["How long does it last?", ""], "value", 1, 5), drill(["Ritmos cortos", ""], ["Short rhythms", ""], "rhythm", 1, 4), tap({ r: "G4 G4 G4:2 | G4:2 r G4 | G4 r G4 r | G4:4" }),
      cards("find", "C4 D4 E4 F4 G4 A4 B4", 5)),
  ],
};

/** The first five notes on the page. */
export const STAFF: Record<string, Lesson[]> = {
  staff: [
    lesson("line-space", "reading", "¿Línea o espacio?", "Line or space?",
      read(["Dos sitios para una nota", "O la línea la atraviesa por el centro, o queda encajada entre dos líneas. Las líneas se cuentan de abajo arriba, de la primera a la quinta."], ["Two places for a note", "Either the line runs through its middle, or it sits between two lines. Lines are counted from the bottom up, from the first to the fifth."], { staff: { r: "G4:2 A4:2" } }),
      cards("line", "E4 F4 G4 A4 B4 C5", 7), ask(["¿Dónde está esta nota?", "Cuenta desde abajo."], ["Where is this note?", "Count from the bottom."], [["En la segunda línea", "On the second line"], ["En la cuarta línea", "On the fourth line"], ["En el segundo espacio", "In the second space"]], { staff: { r: "G4:4" } })),
    lesson("steps-skips", "reading", "Paso, salto o repetición", "Step, skip or repeat",
      read(["La forma se lee antes que el nombre", "De línea a espacio hay un paso: la tecla de al lado. De línea a línea hay un salto: te dejas una tecla en medio."], ["You read the shape before the name", "From a line to a space is a step: the next key. From a line to a line is a skip: you leave out one key."], { staff: { r: "G4 A4 G4 B4" }, hear: { r: "G4 A4 G4 B4", bpm: 72 } }),
      ask(["¿Qué hace esta melodía?", "Mira solo el dibujo."], ["What does this tune do?", "Look only at the shape."], [["Sube paso a paso", "It goes up step by step"], ["Baja paso a paso", "It goes down step by step"], ["Se repite", "It repeats"]], { staff: { r: "E4 F4 G4 A4" } }), cards("move", "E4 F4 G4 A4 B4", 8)),
  ],
  "treble-clef": [
    lesson("do-on-staff", "reading", "El do central en el papel", "Middle C on the page",
      read(["Tiene una línea para él solo", "El do central queda por debajo del pentagrama, con su propia rayita. Es la nota más fácil de reconocer."], ["It has a line of its own", "Middle C sits below the staff, with its own short line. It is the easiest note to recognise."], { staff: { r: "C4:4" }, hear: { r: "C4:4" }, mark: [60], keys: [48, 84] }),
      cards("read", "C4 G4", 4), cards("play", "C4 G4", 6), alone({ r: "C4/1 C4 G4/5:2 | G4 G4 C4/1:2" })),
    lesson("re-on-staff", "reading", "Re", "D",
      read(["Colgado de la primera línea", "Re está justo debajo del pentagrama, sin rayita. Es la tecla que sigue al do."], ["Hanging from the first line", "D is just below the staff, with no short line. It is the key after C."], { staff: { r: "C4:2 D4:2" }, mark: [62], keys: [48, 84] }),
      cards("read", "C4 D4 G4", 6), lit({ r: "C4/1 D4/2 C4/1:2 | D4/2 D4 C4/1:2" }), alone({ r: "D4/2 C4/1 D4/2:2 | C4/1 D4/2 C4/1:2" }), cards("play", "C4 D4 G4", 6)),
    lesson("mi-on-staff", "reading", "Mi", "E",
      read(["La primera línea", "La línea de abajo del todo atraviesa el mi. Do, re y mi suben un paso cada vez."], ["The first line", "The lowest line runs through E. C, D and E go up one step at a time."], { staff: { r: "C4 D4 E4:2" }, mark: [64], keys: [48, 84] }),
      cards("read", CDE, 6), lit({ r: "C4/1 D4/2 E4/3:2 | E4/3 D4/2 C4/1:2" }), alone({ r: "E4/3 D4/2 C4/1:2 | D4/2 E4/3 C4/1:2" }), cards("play", CDE, 6)),
    lesson("cde-tunes", "reading", "Leer con tres notas", "Reading with three notes",
      cards("play", CDE, 6), play(["¿La reconoces?", "Es una de las canciones que tocaste con luces. Esta vez, la lees."], ["Do you recognise it?", "It is one of the songs you played with lights. This time you read it."], { r: "E4/3 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2" }, { eyes: true }), other({ r: "C4/1 D4 E4 E4 | D4 D4 C4:2 | E4 E4 D4 C4 | D4:2 C4:2" }), paced({ r: "E4/3 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2" })),
    lesson("fa-on-staff", "reading", "Fa", "F",
      read(["El primer espacio", "Entre la primera línea, que es mi, y la segunda, que es sol. Está justo en medio de dos notas que ya conoces."], ["The first space", "Between the first line, which is E, and the second, which is G. It sits right between two notes you already know."], { staff: { r: "E4 F4 G4:2" }, mark: [65], keys: [48, 84] }),
      cards("read", "E4 F4 G4", 6), lit({ r: "E4/3 F4/4 G4/5:2 | G4/5 F4/4 E4/3:2" }), alone({ r: "G4/5 F4/4 G4/5:2 | E4/3 F4/4 E4/3:2" }), cards("play", "C4 E4 F4 G4", 6)),
    lesson("five-on-staff", "reading", "Las cinco juntas", "All five together",
      read(["De do a sol", "Cinco notas, cinco teclas y cinco dedos. No cuentes desde el do cada vez: apóyate en la nota conocida más cercana."], ["From C to G", "Five notes, five keys and five fingers. Do not count from C every time: lean on the nearest note you know."], { staff: { r: "C4 D4 E4 F4 | G4:4" }, hear: { r: "C4 D4 E4 F4 | G4:4" } }),
      cards("read", FIVE, 7), cards("play", FIVE, 8), alone({ r: "C4/1 D4 E4 F4 | G4 F4 E4 D4 | C4:4" }), other({ r: "C4/1 E4/3 D4/2 F4/4 | E4/3 G4/5 C4/1:2" })),
    lesson("five-tunes", "reading", "Melodías que ya puedes leer", "Tunes you can already read",
      play(["Remando suavemente, leída", "Fíjate en los saltos: de sol a mi y de fa a re."], ["Lightly Row, read", "Watch the skips: from G to E and from F to D."], { r: "G4/5 E4 E4:2 | F4 D4 D4:2 | C4 D4 E4 F4 | G4 G4 G4:2" }, { eyes: true }), play(["El Himno de la Alegría, leído", "La misma canción del primer día. Ahora ya sabes qué dice el papel."], ["Ode to Joy, read", "The same song as on your first day. Now you know what the page says."], { r: "E4/3 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:2 D4:2" }, { eyes: true }), paced({ r: "E4/3 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:2 D4:2" })),
    lesson("no-numbers", "reading", "Sin números de dedos", "Without finger numbers",
      read(["Los números se van", "Solo verás el primero. Si el pulgar está en do, los demás ya saben dónde van. Cuando toques, no mires las manos."], ["The numbers go away", "You will see only the first. If your thumb is on C, the others already know where they go. While you play, do not look at your hands."], { fingers: "R" }),
      ask(["El pulgar está en do. ¿Con qué dedo tocas esta nota?", ""], ["Your thumb is on C. Which finger plays this note?", ""], [["Con el 4", "Finger 4"], ["Con el 3", "Finger 3"], ["Con el 5", "Finger 5"]], { staff: { r: "F4:4" } }), alone({ r: "C4/1 E4 G4 E4 | F4 D4 C4:2" }), other({ r: "G4/5 F4 D4 E4 | C4 D4 G4:2 | F4 E4 D4 D4 | C4:4" })),
    lesson("five-rests", "reading", "Notas y silencios juntos", "Notes and rests together",
      tap({ r: "C4 E4 r G4 | F4 r D4 r | C4:4" }), alone({ r: "C4/1 E4 r G4 | F4 r D4 r | C4:4" }), other({ r: "r G4/5 E4 r | r F4 D4 r | E4:2 r D4 | C4:4" }), cards("play", FIVE, 6)),
    lesson("five-check", "reading", "Repaso: cinco notas de memoria", "Review: five notes by heart",
      cards("read", FIVE, 8), cards("play", FIVE, 10), cards("move", FIVE, 5), other({ r: "E4/3 G4 F4 D4 | E4 C4 D4:2 | G4 E4 F4 D4 | C4:4" })),
  ],
};

/** The rest of the staff, one or two notes at a time. */
export const treble = (old: Record<string, Lesson>): Module => ({ id: "reading-treble", es: "El pentagrama completo", en: "The whole staff", goalEs: "Leer cualquier nota de la clave de sol, en líneas y en espacios, sin ayudas.", goalEn: "Read any note in the treble clef, on lines and in spaces, without help.", pieces: ["pop:lightlyrow", "Ludwig van Beethoven:ode"], lessons: [
  lesson("sol-seat", "keys", "La mano se muda a sol", "The hand moves to G",
    read(["Misma mano, otro sitio", "Hasta ahora el pulgar vivía en do. Levanta la mano entera, llévala a la derecha y apoya el pulgar en sol. Los dedos no cambian de forma."], ["Same hand, another place", "Until now your thumb lived on C. Lift your whole hand, take it to the right and rest your thumb on G. The shape of your fingers does not change."], { fingers: "R" }),
    press(["Un dedo en cada tecla", "Pulgar en sol, y después la, si, do y re. Tócalas una a una."], ["One finger on each key", "Thumb on G, then A, B, C and D. Play them one by one."], { exact: [67, 69, 71, 72, 74], mark: [67, 69, 71, 72, 74], digits: { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 }, keys: [48, 84], hint: ["Las cinco están marcadas, con su dedo.", "All five are marked, with their finger."] }),
    hands({ r: "G4/1 A4/2 B4/3 C5/4 | D5/5 C5/4 B4/3 A4/2 | G4/1:4" }), hands({ r: "G4/1 B4/3 A4/2 C5/4 | B4/3 D5/5 G4/1:2" }),
    ask(["El pulgar está en sol. ¿Qué dedo toca el si?", ""], ["Your thumb is on G. Which finger plays B?", ""], [["El 3", "Finger 3"], ["El 2", "Finger 2"], ["El 5", "Finger 5"]])),
  lesson("la-on-staff", "reading", "La", "A",
    read(["El segundo espacio", "Justo encima de la línea del sol. Con el pulgar en sol, el la es del dedo 2."], ["The second space", "Just above the G line. With your thumb on G, A belongs to finger 2."], { staff: { r: "G4:2 A4:2" }, mark: [69], keys: [48, 84] }),
    cards("read", "F4 G4 A4", 6), lit({ r: "G4/1 A4/2 G4/1:2 | A4/2 A4 G4/1:2" }), alone({ r: "A4/2 G4/1 A4/2:2 | G4/1 A4/2 G4/1:2" }), cards("play", "E4 F4 G4 A4", 6)),
  lesson("si-on-staff", "reading", "Si", "B",
    read(["La línea del medio", "Hay dos líneas por debajo y dos por encima. Si la nota parte el pentagrama en dos, es si."], ["The middle line", "There are two lines below it and two above. If the note cuts the staff in half, it is B."], { staff: { r: "G4 A4 B4:2" }, mark: [71], keys: [48, 84] }),
    cards("read", "G4 A4 B4", 6), lit({ r: "G4/1 A4/2 B4/3:2 | B4/3 A4/2 G4/1:2" }), alone({ r: "B4/3 A4/2 G4/1:2 | A4/2 B4/3 G4/1:2" }), cards("play", "C4 G4 A4 B4", 7)),
  lesson("gab-tunes", "reading", "Leer con sol, la y si", "Reading with G, A and B",
    cards("play", "G4 A4 B4", 5), play(["La misma canción, en otro sitio", "Los dedos hacen lo mismo que en do. Cambian las teclas y las notas escritas."], ["The same song in another place", "Your fingers do the same as on C. The keys and the written notes change."], { r: "B4/3 A4 G4:2 | B4 A4 G4:2 | G4 G4 A4 A4 | B4 A4 G4:2" }, { eyes: true }), other({ r: "G4/1 A4 B4 B4 | A4 G4 A4:2 | B4 G4 A4 B4 | G4:4" }), paced({ r: "B4/3 A4 G4:2 | B4 A4 G4:2 | G4 G4 A4 A4 | B4 A4 G4:2" })),
  lesson("do-re-high", "reading", "El do y el re de arriba", "The C and D above",
    read(["Otro do, una octava más arriba", "El do agudo está en el tercer espacio, justo encima de la línea del medio. El re está en la cuarta línea."], ["Another C, one octave up", "High C is in the third space, just above the middle line. D is on the fourth line."], { staff: { r: "B4 C5 D5:2" }, mark: [72, 74], keys: [48, 84] }),
    cards("read", "B4 C5 D5", 6), lit({ r: "B4/3 C5/4 D5/5:2 | D5/5 C5/4 B4/3:2" }), alone({ r: "G4/1 A4/2 B4/3 C5/4 | D5/5 C5/4 B4/3:2" }), cards("play", "G4 B4 C5 D5", 7)),
  lesson("sol-tunes", "reading", "Cinco notas desde el sol", "Five notes from G",
    cards("play", UP, 7), alone({ r: "D5/5 B4 B4:2 | C5 A4 A4:2 | G4 A4 B4 C5 | D5 D5 D5:2" }), other({ r: "B4/3 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:2 A4:2" }), paced({ r: "B4/3 B4 C5 D5 | D5 C5 B4 A4 | G4 G4 A4 B4 | B4:2 A4:2" })),
  lesson("two-seats", "keys", "Cambiar de sitio en mitad de la melodía", "Changing place in the middle of the tune",
    read(["Usa el silencio para viajar", "Con el pulgar en do tocas de do a sol; con el pulgar en sol, de sol a re. En el silencio, levanta la mano y colócala en el sitio nuevo antes de tocar."], ["Use the rest to travel", "With your thumb on C you play from C to G; with your thumb on G, from G to D. During the rest, lift your hand and set it in the new place before playing."], { hear: { r: "C4 D4 E4 r | G4 A4 B4 r", bpm: 60 } }),
    hands({ r: "C4/1 D4/2 E4/3 r | G4/1 A4/2 B4/3 r | C4/1:4" }), alone({ r: "G4/1 B4 A4 r | C4/1 E4 D4 r | G4/1:4" }), paced({ r: "C4/1 D4 E4 r | G4/1 A4 B4 r | C4/1:4", bpm: 52 })),
  lesson("mi-fa-high", "reading", "El mi y el fa de arriba", "The E and F above",
    read(["Lo que falta hasta arriba", "El mi agudo está en el cuarto espacio y el fa, en la quinta línea, la última. Pon el pulgar en el do agudo para llegar bien."], ["What is left up to the top", "High E is in the fourth space and F on the fifth line, the last one. Put your thumb on high C to reach them well."], { staff: { r: "C5 D5 E5 F5" }, mark: [72, 74, 76, 77], keys: [48, 84] }),
    cards("read", "D5 E5 F5", 6), lit({ r: "C5/1 D5/2 E5/3 F5/4 | E5/3 D5/2 C5/1:2" }), alone({ r: "C5/1 E5/3 D5/2 F5/4 | E5/3 F5/4 C5/1:2" }), cards("play", "C5 D5 E5 F5", 7)),
  lesson("staff-review", "reading", "Repaso: once notas", "Review: eleven notes",
    cards("read", ALL, 8), cards("move", ALL, 5), cards("play", ALL, 10), other({ r: "C4/1 E4 G4 r | G4/1 B4 D5 r | C5/1 E5 F5 E5 | C5:4" })),
  old.lines,
  lesson("lines-cards", "reading", "Las cinco líneas, salteadas", "The five lines, in any order",
    ask(["¿Qué nota está en la línea del medio?", ""], ["Which note is on the middle line?", ""], [["Si", "B"], ["Sol", "G"], ["Re", "D"]]), cards("read", "E4 G4 B4 D5 F5", 7), cards("play", "E4 G4 B4 D5 F5", 8), other({ r: "E4/1 G4/3 B4/5 G4 | E4 B4 G4:2" }), cards("play", "C4 D4 F4 A4 C5", 5)),
  old.spaces,
  lesson("spaces-cards", "reading", "Los cuatro espacios, salteados", "The four spaces, in any order",
    ask(["¿Qué nota está en el primer espacio, empezando por abajo?", ""], ["Which note is in the first space, starting from the bottom?", ""], [["Fa", "F"], ["La", "A"], ["Mi", "E"]]), cards("read", "F4 A4 C5 E5", 6), cards("play", "F4 A4 C5 E5", 8), other({ r: "F4/1 A4/3 C5/5 A4 | F4 C5 A4:2" }), cards("line", ALL, 5)),
  old["by-distance"],
  lesson("treble-check", "reading", "Leer sin ayudas", "Reading without help",
    read(["Esto ya es leer", "Ni luces, ni nombres, ni dedos. Antes de tocar, mira dónde empieza, hacia dónde va y dónde salta."], ["This is reading", "No lights, no names, no fingers. Before you play, look at where it starts, where it goes and where it skips."]),
    alone({ r: "G4 E4 F4 D4 | E4 C4 D4:2 | E4 G4 F4 E4 | D4:2 C4:2" }), other({ r: "D5 B4 C5 A4 | B4 G4 A4:2 | B4 D5 C5 B4 | A4:2 G4:2" }), cards("play", ALL, 12)),
] });

export const RHYTHM: Record<string, Lesson[]> = {
  "three-four": [
    lesson("waltz-reading", "rhythm", "Leer en tres", "Reading in three",
      tap({ r: "G4 G4 G4 | G4:2 G4 | G4 G4:2 | G4:3", time: [3, 4], bpm: 84 }), alone({ r: "C4/1 E4 G4 | F4:2 D4 | E4 D4 C4 | D4:3 | C4 E4 G4 | F4:2 D4 | E4 D4 D4 | C4:3", time: [3, 4] }), paced({ r: "C4/1 E4 G4 | F4:2 D4 | E4 D4 C4 | D4:3 | C4 E4 G4 | F4:2 D4 | E4 D4 D4 | C4:3", time: [3, 4], bpm: 72 }), cards("play", FIVE, 6)),
  ],
  eighths: [
    lesson("eighths-count", "rhythm", "Corcheas: contar con «y»", "Eighth notes: counting with “and”",
      ask(["¿Cuántas corcheas caben en una negra?", ""], ["How many eighth notes fit in a quarter note?", ""], [["Dos", "Two"], ["Una", "One"], ["Cuatro", "Four"]]), tap({ r: "G4 G4 G4:.5 G4:.5 G4 | G4 G4 G4:.5 G4:.5 G4", bpm: 60 }), tap({ r: "G4:.5 G4:.5 G4 G4 G4 | G4 G4:.5 G4:.5 G4:2", bpm: 60 }), drill(["Ritmos con corcheas", ""], ["Rhythms with eighth notes", ""], "rhythm", 2, 3)),
    lesson("eighths-tune", "reading", "Corcheas en una melodía", "Eighth notes in a tune",
      play(["Un dedo repite", "Las dos corcheas caen en la misma tecla: así solo piensas en el ritmo."], ["One finger repeats", "Both eighth notes fall on the same key: that way you only think of the rhythm."], { r: "C4/1 C4:.5 C4:.5 D4 D4 | E4 E4:.5 E4:.5 D4 C4" }, { eyes: true }), other({ r: "C4/1:.5 D4:.5 E4 E4:.5 F4:.5 G4 | F4:.5 E4:.5 D4 C4:2" }), paced({ r: "C4/1 C4:.5 C4:.5 D4 D4 | E4 E4:.5 E4:.5 D4 C4", bpm: 56 })),
  ],
  dotted: [
    lesson("dotted-more", "rhythm", "El puntillo, paso a paso", "Dotted notes, step by step",
      read(["Primero sin punto, después con él", "Escucha dos veces casi lo mismo. En la segunda, la primera nota se alarga y la otra llega más tarde, en el «y»."], ["First without the dot, then with it", "Listen to nearly the same thing twice. The second time, the first note grows longer and the other comes later, on the “and”."], { staff: { r: "G4 G4 G4:2 | G4:1.5 G4:.5 G4:2" }, hear: { r: "G4 G4 G4:2 | G4:1.5 G4:.5 G4:2", bpm: 60 } }),
      tap({ r: "G4 G4 G4:2 | G4:1.5 G4:.5 G4:2", bpm: 60 }), tap({ r: "G4:1.5 G4:.5 G4 G4 | G4 G4 G4:1.5 G4:.5 | G4:4", bpm: 60 }), other({ r: "E4/3:1.5 D4:.5 C4 D4 | E4 E4 E4:2 | D4:1.5 C4:.5 D4 E4 | C4:4" })),
  ],
  metronome: [
    lesson("rhythm-check", "rhythm", "Repaso: todos los ritmos", "Review: every rhythm",
      drill(["¿Cuánto dura?", ""], ["How long does it last?", ""], "value", 3, 6), drill(["Ritmos con corcheas", ""], ["Rhythms with eighth notes", ""], "rhythm", 2, 3), other({ r: "C4/1 D4:.5 E4:.5 F4 r | E4:1.5 D4:.5 C4:2" }), cards("play", FIVE, 6)),
  ],
};

export const bass = (old: Record<string, Lesson>): Module => ({ id: "reading-bass", es: "La clave de fa, sin prisa", en: "The bass clef, unhurried", goalEs: "Leer las notas graves y tocarlas con la mano izquierda, sin ayudas.", goalEn: "Read the low notes and play them with your left hand, without help.", pieces: ["pop:mary"], lessons: [
  old["bass-clef"],
  lesson("do-bass", "reading", "El do de la izquierda", "The left hand’s C",
    read(["El segundo espacio", "En clave de fa, este do está en el segundo espacio. Lo toca el meñique izquierdo: es el mismo do grave que ya conoces."], ["The second space", "In the bass clef this C is in the second space. The left little finger plays it: it is the same low C you already know."], { staff: { l: "C3:4" }, hear: { l: "C3:4" }, mark: [48], keys: [36, 72] }),
    cards("read", "C3 F3", 4, "bass"), cards("play", "C3 F3", 6, "bass"), alone({ l: "C3/5 C3 F3/2:2 | F3 F3 C3/5:2" })),
  lesson("sol-bass", "reading", "Sol, el del pulgar", "G, for the thumb",
    read(["Encima de la línea del fa", "Sol está en el cuarto espacio, un paso por encima del fa. Con el meñique en do, lo toca el pulgar."], ["Above the F line", "G is in the fourth space, one step above F. With your little finger on C, the thumb plays it."], { staff: { l: "F3:2 G3:2" }, mark: [55], keys: [36, 72] }),
    cards("read", "C3 F3 G3", 6, "bass"), lit({ l: "G3/1 F3/2 G3/1:2 | C3/5:2 G3/1:2" }), alone({ l: "C3/5 G3/1 F3/2 G3/1 | C3/5:4" }), cards("play", "C3 F3 G3", 6, "bass")),
  lesson("re-mi-bass", "reading", "Re y mi", "D and E",
    read(["Los dos que faltan en medio", "Re está en la tercera línea, la del medio, y mi, en el espacio de encima. Suben desde el do, paso a paso."], ["The two missing in between", "D is on the third line, the middle one, and E in the space above it. They go up from C, step by step."], { staff: { l: "C3 D3 E3:2" }, mark: [50, 52], keys: [36, 72] }),
    cards("read", "C3 D3 E3", 6, "bass"), lit({ l: "C3/5 D3/4 E3/3:2 | E3/3 D3/4 C3/5:2" }), alone({ l: "E3/3 D3/4 C3/5:2 | D3/4 E3/3 C3/5:2" }), cards("play", "C3 D3 E3", 6, "bass")),
  lesson("bass-five", "reading", "Las cinco de la izquierda", "The left hand’s five",
    cards("read", LOW, 7, "bass"), cards("play", LOW, 8, "bass"), alone({ l: "C3/5 D3 E3 F3 | G3 F3 E3 D3 | C3:4" }), other({ l: "C3/5 E3 D3 F3 | E3 G3 C3:2" })),
  lesson("bass-tunes", "reading", "Canciones para la izquierda", "Songs for the left hand",
    play(["Una canción conocida", "La que ya tocaste con la derecha, ahora leída en clave de fa."], ["A song you know", "The one you played with your right hand, now read in the bass clef."], { l: "E3/3 D3 C3:2 | E3 D3 C3:2 | C3 C3 D3 D3 | E3 D3 C3:2" }, { eyes: true }), other({ l: "G3/1 E3 E3:2 | F3 D3 D3:2 | C3 D3 E3 F3 | G3 G3 G3:2" }), paced({ l: "E3/3 D3 C3:2 | E3 D3 C3:2 | C3 C3 D3 D3 | E3 D3 C3:2" })),
  lesson("la-si-bass", "reading", "La, si y el do central", "A, B and middle C",
    read(["Hasta la rayita de arriba", "La está en la quinta línea, si, justo encima, y el do central, en su rayita. Pon el pulgar en el do central: la izquierda baja desde ahí."], ["Up to the little line above", "A is on the fifth line, B just above it and middle C on its short line. Put your thumb on middle C: the left hand goes down from there."], { staff: { l: "G3 A3 B3 C4" }, mark: [57, 59, 60], keys: [36, 72] }),
    cards("read", "A3 B3 C4", 6, "bass"), lit({ l: "C4/1 B3/2 A3/3 G3/4 | F3/5:4" }), alone({ l: "A3/3 B3/2 C4/1:2 | C4/1 A3/3 B3/2:2" }), cards("play", "F3 G3 A3 B3 C4", 7, "bass")),
  lesson("bass-high-tunes", "reading", "Leer con el pulgar en do central", "Reading with your thumb on middle C",
    alone({ l: "C4/1 B3 A3 G3 | F3 G3 A3:2 | B3 A3 G3 G3 | C4:4" }), other({ l: "A3/3 C4 B3 G3 | A3 F3 G3:2 | A3 B3 C4:2" }), paced({ l: "C4/1 B3 A3 G3 | F3 G3 A3:2 | B3 A3 G3 G3 | C4:4" }), cards("play", "C3 D3 E3 F3 G3 A3 B3 C4", 7, "bass")),
  lesson("low-bass", "reading", "Las tres más graves", "The three lowest",
    read(["Desde la primera línea", "Sol está en la primera línea, la en el primer espacio y si en la segunda línea. Lleva el meñique hasta ese sol: toda la mano baja con él."], ["From the first line", "G is on the first line, A in the first space and B on the second line. Take your little finger to that G: the whole hand goes down with it."], { staff: { l: "G2 A2 B2:2" }, mark: [43, 45, 47], keys: [36, 72] }),
    cards("read", "G2 A2 B2", 6, "bass"), lit({ l: "G2/5 A2/4 B2/3 C3/2 | D3/1:4" }), alone({ l: "D3/1 C3/2 B2/3 A2/4 | G2/5 B2/3 G2/5:2" }), cards("play", "G2 A2 B2 C3 D3", 7, "bass")),
  lesson("bass-lines", "reading", "Líneas en clave de fa", "Lines in the bass clef",
    read(["Sol, si, re, fa, la", "Ya las conoces todas. Aquí se ven juntas, de abajo arriba."], ["G, B, D, F, A", "You already know them all. Here they are together, from the bottom up."], { staff: { l: "G2 B2 D3 F3 | A3:4" }, hear: { l: "G2 B2 D3 F3 | A3:4" } }),
    cards("read", "G2 B2 D3 F3 A3", 7, "bass"), cards("play", "G2 B2 D3 F3 A3", 8, "bass"), alone({ l: "G2/5 B2/3 D3/1 B2 | G2 D3 G2:2" })),
  lesson("bass-spaces", "reading", "Espacios en clave de fa", "Spaces in the bass clef",
    read(["La, do, mi, sol", "Cuatro espacios. Cada uno queda entre dos líneas que ya sabes."], ["A, C, E, G", "Four spaces. Each one lies between two lines you already know."], { staff: { l: "A2 C3 E3 G3" }, hear: { l: "A2 C3 E3 G3" } }),
    cards("read", "A2 C3 E3 G3", 6, "bass"), cards("play", "A2 C3 E3 G3", 8, "bass"), alone({ l: "C3/5 E3/3 G3/1 E3 | C3 G3 C3:2" })),
  lesson("bass-check", "reading", "Repaso: la clave de fa sin ayudas", "Review: the bass clef without help",
    cards("move", BASS, 5, "bass"), cards("play", BASS, 12, "bass"), alone({ l: "C3 E3 D3 F3 | E3 C3 G3:2 | F3 D3 E3 D3 | C3:4" }), cards("play", ALL, 6)),
] });

export const clefs = (old: Record<string, Lesson>): Module => ({ id: "reading-both", es: "Las dos claves a la vez", en: "Both clefs at once", goalEs: "Pasar de una clave a la otra y leer algo nuevo a la primera.", goalEn: "Switch between clefs and read something new at first sight.", pieces: ["Ludwig van Beethoven:ode", "pop:jingle"], lessons: [
  old["both-clefs"],
  lesson("clef-switch", "reading", "Cambiar de clave sin dudar", "Switching clefs without hesitating",
    read(["Mira la clave antes que la nota", "La misma línea es otra nota en cada clave. La derecha suele leer arriba, en clave de sol; la izquierda, abajo, en clave de fa."], ["Look at the clef before the note", "The same line is a different note in each clef. The right hand usually reads above, in the treble clef; the left hand below, in the bass clef."], { staff: { r: "G4:2 B4:2", l: "G2:2 B2:2" } }),
    cards("read", FIVE, 5), cards("read", LOW, 5, "bass"), cards("play", ALL, 5), cards("play", BASS, 5, "bass"), alone({ r: "G4/5 E4 C4:2 | r:4", l: "r:4 | G3/1 E3 C3:2" })),
  lesson("reading-turns", "reading", "Leer con las dos manos, por turnos", "Reading with both hands, in turn",
    alone({ r: "C4/1 D4 E4:2 | r:4 | G4 F4 E4:2 | r:4", l: "r:4 | C3/5 D3 E3:2 | r:4 | G3 F3 E3:2" }), other({ r: "E4/3 G4 F4 D4 | r:4 | C4 E4 D4 G4 | r:4", l: "r:4 | E3/3 C3 D3 G3 | r:4 | F3 D3 C3:2" }), paced({ r: "C4/1 D4 E4:2 | r:4 | G4 F4 E4:2 | r:4", l: "r:4 | C3/5 D3 E3:2 | r:4 | G3 F3 E3:2" })),
  old.ledger,
  lesson("ledger-cards", "reading", "Fuera del pentagrama, sin contar rayas", "Off the staff, without counting lines",
    cards("read", "B3 C4 D4 F5 G5 A5", 7), cards("play", "B3 C4 F5 G5 A5", 8), other({ r: "F5/1 G5/2 A5/3 G5 | F5 A5 F5:2" })),
  lesson("sight-first", "reading", "Leer algo que nunca has visto", "Reading something you have never seen",
    read(["Tres miradas antes de tocar", "La primera nota, el ritmo y los saltos. Después toca despacio y no te pares a corregir."], ["Three looks before playing", "The first note, the rhythm and the skips. Then play slowly and do not stop to correct."]),
    alone({ r: "E4 F4 G4 E4 | D4 E4 F4 D4 | C4 E4 G4 F4 | E4:2 C4:2" }), other({ l: "G3 F3 E3 G3 | F3 E3 D3 F3 | E3 C3 D3 D3 | C3:4" }), paced({ r: "G4 G4 E4 F4 | D4 E4 C4:2 | D4 F4 E4 D4 | C4:4", bpm: 52 })),
  lesson("reading-check", "reading", "Repaso: leer música", "Review: reading music",
    cards("play", ALL, 8), cards("play", BASS, 8, "bass"), drill(["Ritmos con corcheas", ""], ["Rhythms with eighth notes", ""], "rhythm", 2, 3), alone({ r: "C4 E4 D4 F4 | E4 G4 r:2 | r:4 | C4:4", l: "r:4 | r:2 G3 E3 | F3 D3 E3 G3 | r:4" })),
] });

export const TOGETHER: Record<string, Lesson[]> = {
  "question-answer": [
    lesson("same-finger", "keys", "El mismo dedo en las dos manos", "The same finger in both hands",
      read(["Lo más fácil para empezar juntas", "Pulgares a la vez, índices a la vez, corazones a la vez. Las manos se mueven en espejo y la cabeza da una sola orden."], ["The easiest way to begin together", "Thumbs together, index fingers together, middle fingers together. The hands move like a mirror and your head gives a single order."], { fingers: "both" }),
      hands({ r: "C4/1:2 D4/2:2 | C4/1:4", l: "G3/1:2 F3/2:2 | G3/1:4" }), hands({ r: "C4/1 D4/2 E4/3:2 | E4/3 D4/2 C4/1:2", l: "G3/1 F3/2 E3/3:2 | E3/3 F3/2 G3/1:2" }), steady({ r: "C4/1:2 D4/2:2 | E4/3:2 D4/2:2 | C4/1:4", l: "G3/1:2 F3/2:2 | E3/3:2 F3/2:2 | G3/1:4" })),
  ],
  "long-note": [
    lesson("left-changes", "keys", "La izquierda cambia mientras la derecha canta", "The left hand changes while the right hand sings",
      play(["Ensaya solo los cambios", "Dos notas por compás. Que la izquierda se las sepa sin pensar."], ["Rehearse only the changes", "Two notes in each bar. Let your left hand learn them without thinking."], { l: "C3/5:2 G3/1:2 | C3:2 E3/3:2 | G3:2 C3:2" }, { guide: true }), hands({ r: "E4/3 F4/4 G4/5 G4 | E4/3 D4/2 C4/1:2", l: "C3/5:2 G3/1:2 | C3/5:4" }), steady({ r: "E4/3:2 G4/5:2 | E4/3:2 D4/2:2 | C4/1:4", l: "C3/5:4 | G3/1:4 | C3/5:4", bpm: 52 })),
    lesson("parallel-first", "keys", "Mismas notas, dedos distintos", "Same notes, different fingers",
      read(["Aquí está la dificultad", "Al subir las dos a la vez, el pulgar derecho va con el meñique izquierdo. Empieza con dos notas, no con cinco."], ["This is the difficult part", "When both go up together, the right thumb goes with the left little finger. Begin with two notes, not five."], { fingers: "both" }),
      hands({ r: "C4/1:2 D4/2:2 | C4/1:4", l: "C3/5:2 D3/4:2 | C3/5:4" }), hands({ r: "C4/1:2 D4/2:2 | E4/3:2 D4/2:2 | C4/1:4", l: "C3/5:2 D3/4:2 | E3/3:2 D3/4:2 | C3/5:4" }), hands({ r: "E4/3:2 F4/4:2 | G4/5:4", l: "E3/3:2 F3/2:2 | G3/1:4" })),
  ],
  parallel: [
    lesson("two-rhythms", "keys", "Cada mano, su ritmo", "Each hand, its own rhythm",
      tap({ r: "G4:2 G4:2 | G4 G4 G4 G4 | G4:2 G4:2", bpm: 66 }), hands({ r: "C4/1 D4/2 C4/1 D4/2 | E4/3 D4/2 C4/1:2", l: "C3/5:2 G3/1:2 | C3/5:4" }), hands({ r: "C4/1:2 E4/3:2 | G4/5:4", l: "C3/5 D3/4 C3/5 D3/4 | E3/3 D3/4 C3/5:2" }), steady({ r: "C4/1 D4/2 C4/1 D4/2 | E4/3 D4/2 C4/1:2", l: "C3/5:2 G3/1:2 | C3/5:4", bpm: 50 })),
  ],
  "first-two-hands": [
    lesson("hands-check", "keys", "Repaso: dos manos, leyendo", "Review: two hands, reading",
      cards("play", FIVE, 5), cards("play", LOW, 5, "bass"), alone({ r: "E4/3 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2", l: "C3/5:4 | C3:4 | G3/1:4 | C3:4" }), paced({ r: "E4/3 D4 C4:2 | E4 D4 C4:2 | C4 C4 D4 D4 | E4 D4 C4:2", l: "C3/5:4 | C3:4 | G3/1:4 | C3:4", bpm: 52 })),
  ],
};

export const TRAVEL: Record<string, Lesson[]> = {
  "open-close": [
    lesson("which-finger", "theory", "¿Qué dedo conviene?", "Which finger is best?",
      read(["Mira cuántas teclas quedan", "Antes de poner un dedo, mira hacia dónde va la melodía. Si va a subir, empieza con un dedo bajo en la derecha; si va a bajar, con uno alto."], ["Look at how many keys are left", "Before you choose a finger, look at where the tune is going. If it is going up, start with a low finger in the right hand; if it is going down, with a high one."], { fingers: "R" }),
      ask(["La derecha toca do, re, mi, fa y sol. ¿Con qué dedo empieza?", ""], ["The right hand plays C, D, E, F and G. Which finger begins?", ""], [["Con el 1", "Finger 1"], ["Con el 3", "Finger 3"], ["Con el 5", "Finger 5"]]), ask(["La derecha baja desde sol hasta do. ¿Con qué dedo empieza?", ""], ["The right hand goes down from G to C. Which finger begins?", ""], [["Con el 5", "Finger 5"], ["Con el 1", "Finger 1"], ["Con el 2", "Finger 2"]]), ask(["La izquierda sube desde do hasta sol. ¿Con qué dedo empieza?", ""], ["The left hand goes up from C to G. Which finger begins?", ""], [["Con el 5", "Finger 5"], ["Con el 1", "Finger 1"], ["Con el 2", "Finger 2"]]), hands({ r: "C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4/1:4" })),
    lesson("thumb-ready", "keys", "El pulgar aprende a viajar", "The thumb learns to travel",
      read(["Primero, él solo", "Lleva el pulgar por debajo de la palma sin girar la mano ni subir el codo. Aún no hace falta que suene deprisa."], ["First, all by itself", "Take your thumb under your palm without turning your hand or raising your elbow. There is no need for speed yet."], { demo: "thumb" }),
      play(["Del do al fa", "Solo el pulgar. Desliza el brazo con él."], ["From C to F", "Only the thumb. Let your arm slide along with it."], { r: "C4/1:2 F4/1:2 | C4/1:2 F4/1:2 | C4/1:4" }, { guide: true }), play(["El 2 espera, el pulgar pasa", "Mantén el re con el dedo 2 mientras el pulgar busca el mi por debajo."], ["2 waits, the thumb passes", "Keep D down with finger 2 while your thumb looks for E underneath."], { r: "D4/2:2 E4/1:2 | D4/2:2 E4/1:2 | D4/2:4" }, { guide: true })),
  ],
  "thumb-under-right": [
    lesson("thumb-tune", "keys", "El paso del pulgar en una melodía", "Passing the thumb in a tune",
      hands({ r: "C4/1 D4/2 E4/3 F4/1 | G4/2:2 F4/1:2 | E4/3 D4/2 C4/1:2" }), play(["Seis notas seguidas", "Con cinco dedos no se llega: al llegar al fa, pasa el pulgar."], ["Six notes in a row", "Five fingers do not reach: when you get to F, pass the thumb."], { r: "C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 A4:2 | G4/2 F4/1 E4/3 D4/2 | C4/1:4" }, { guide: true }), alone({ r: "C4/1 D4 E4 F4/1 | G4 A4 G4 F4 | E4/3 D4 C4:2" })),
    lesson("thumb-ready-left", "keys", "El pulgar izquierdo aprende a viajar", "The left thumb learns to travel",
      read(["El mismo viaje, hacia el otro lado", "En la izquierda, el pulgar pasa por debajo cuando la melodía baja. Lleva la mano suelta y ve despacio."], ["The same journey, the other way", "In the left hand, the thumb passes underneath when the tune goes down. Keep your hand loose and go slowly."], { demo: "thumbL" }),
      play(["Del do al sol", "Solo el pulgar izquierdo, hacia abajo."], ["From C to G", "Only the left thumb, going down."], { l: "C4/1:2 G3/1:2 | C4/1:2 G3/1:2 | C4/1:4" }, { guide: true }), play(["El 2 espera, el pulgar pasa", "Mantén el si con el dedo 2 mientras el pulgar busca el la por debajo."], ["2 waits, the thumb passes", "Keep B down with finger 2 while your thumb looks for A underneath."], { l: "B3/2:2 A3/1:2 | B3/2:2 A3/1:2 | B3/2:4" }, { guide: true })),
  ],
  "thumb-under-left": [
    lesson("thumb-tune-left", "keys", "La izquierda baja seis notas", "The left hand goes down six notes",
      hands({ l: "C4/1 B3/2 A3/3 G3/1 | A3/3 B3/2 C4/1:2" }), hands({ l: "C4/1 B3/2 A3/3 G3/1 | F3/2 E3/3 E3:2 | F3/2 G3/1 A3/3 B3/2 | C4/1:4" }), alone({ l: "C4/1 B3 A3 G3/1 | F3 E3 F3 G3 | A3/3 B3 C4:2" })),
  ],
  "same-key": [
    lesson("travel-check", "keys", "Repaso: mover la mano sin perderse", "Review: moving your hand without getting lost",
      hands({ r: "C4/1 E4/3 G4/5 r | G4/1 B4/3 D5/5 r | C5/4:4" }), other({ r: "C4/1 D4 E4 F4/1 | G4 A4 r:2 | G4/5 F4 E4 D4 | C4:4" }), other({ l: "C3/5 D3 E3 r | G2/5 A2 B2 r | C3/5:4" }), cards("play", BASS, 6, "bass")),
  ],
};

export const LATER: Record<string, Lesson[]> = {
  flats: [
    lesson("black-reading", "reading", "Leer sostenidos y bemoles", "Reading sharps and flats",
      ask(["¿Qué tecla es esta?", ""], ["Which key is this?", ""], [["La negra a la derecha del fa", "The black key to the right of F"], ["La negra a la izquierda del fa", "The black key to the left of F"], ["El fa", "F"]], { staff: { r: "F#4:4" } }), cards("play", "F4 F#4 G4", 5), cards("play", "E4 Eb4 D4", 5), alone({ r: "D4/1 E4/2 F#4/3 E4/2 | D4/1 F#4/3 D4/1:2" }), other({ r: "G4/5 Eb4/3 G4/5 Eb4/3 | D4/2 Eb4/3 C4/1:2" })),
  ],
  "c-major": [
    lesson("c-major-halves", "keys", "La escala, por mitades", "The scale, in halves",
      hands({ r: "C4/1 D4/2 E4/3:2 | F4/1 G4/2 A4/3:2 | B4/4 C5/5:3" }), play(["Une las dos mitades", "La misma escala sin paradas. El pulgar se prepara mientras suena el mi."], ["Join the two halves", "The same scale without stops. The thumb gets ready while E is sounding."], { r: "C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5" }, { guide: true }), steady({ r: "C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5", bpm: 56 })),
    lesson("c-major-left", "keys", "La escala con la izquierda", "The scale with the left hand",
      read(["Aquí cruza el 3", "La izquierda gasta los cinco dedos hasta el sol. Entonces el 3 pasa por encima del pulgar para llegar al la."], ["Here finger 3 crosses", "The left hand uses all five fingers up to G. Then finger 3 goes over the thumb to reach A."], { fingers: "L" }),
      hands({ l: "G3/1:2 A3/3:2 | G3/1:2 A3/3:2 | G3/1:4" }), hands({ l: "C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1" }), hands({ l: "C4/1 B3/2 A3/3 G3/1 | F3/2 E3/3 D3/4 C3/5" }), steady({ l: "C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1", bpm: 56 })),
  ],
  "seconds-thirds": [
    lesson("intervals-page", "reading", "Intervalos en el papel", "Intervals on the page",
      read(["El oído y el ojo, de acuerdo", "Una segunda va de línea a espacio. Una tercera, de línea a línea o de espacio a espacio."], ["Ear and eye agree", "A second goes from a line to a space. A third goes from line to line or from space to space."], { staff: { r: "G4 A4 G4 B4" }, hear: { r: "G4 A4:2 G4 B4:2", bpm: 72 } }),
      cards("move", ALL, 7), alone({ r: "C4/1 E4 D4 F4 | E4 G4 F4 D4 | C4:4" }), cards("move", BASS, 5, "bass")),
  ],
  "major-triad": [
    lesson("chord-change", "keys", "Cambiar de acorde sin prisa", "Changing chords without hurry",
      play(["Primero, el salto del pulgar", "Solo la nota de abajo de cada acorde."], ["First, the thumb’s jump", "Only the lowest note of each chord."], { r: "C4/1:2 F4/1:2 | C4/1:2 G4/1:2 | C4/1:4" }, { guide: true }), play(["El acorde entero", "Suelta, mira el sitio nuevo y cae con los tres dedos a la vez."], ["The whole chord", "Let go, look at the new place and land with all three fingers at once."], { r: "C4+E4+G4:2 r:2 | F4+A4+C5:2 r:2 | C4+E4+G4:2 r:2 | G4+B4+D5:2 r:2" }, { guide: true }), steady({ r: "C4+E4+G4:2 r:2 | F4+A4+C5:2 r:2 | C4+E4+G4:4", bpm: 56 })),
  ],
  "one-four-five": [
    lesson("chords-in-time", "keys", "Los tres acordes, a tiempo", "The three chords, on time",
      play(["Solo lo que cambia", "De do a fa, el meñique se queda. Mira qué dedos se mueven."], ["Only what changes", "From C to F the little finger stays. Look at which fingers move."], { l: "C3+E3+G3:2 C3+F3+A3:2 | C3+E3+G3:2 C3+F3+A3:2 | C3+E3+G3:4" }, { guide: true }), play(["De do a sol", "Ahora se queda el pulgar."], ["From C to G", "Now the thumb stays."], { l: "C3+E3+G3:2 B2+D3+G3:2 | C3+E3+G3:2 B2+D3+G3:2 | C3+E3+G3:4" }, { guide: true }), steady({ l: "C3+E3+G3:4 | C3+F3+A3:4 | B2+D3+G3:4 | C3+E3+G3:4", bpm: 60 })),
  ],
};
/** Two keys at once, before the first chord of three. */
export const PAIRS = lesson("two-keys", "keys", "Dos teclas a la vez", "Two keys at once",
  read(["Que suenen juntas de verdad", "Coloca los dos dedos sobre sus teclas antes de bajar. Cae con el peso del brazo, no con los dedos."], ["Make them really sound together", "Set both fingers on their keys before going down. Land with the weight of your arm, not with your fingers."], { fingers: "R", hear: { r: "C4+E4:2 E4+G4:2 | C4+G4:4", bpm: 72 } }),
  hands({ r: "C4+E4:2 C4+E4:2 | E4+G4:2 E4+G4:2 | C4+G4:4" }), hands({ l: "C3+E3:2 C3+E3:2 | E3+G3:2 E3+G3:2 | C3+G3:4" }), steady({ r: "C4+E4:2 E4+G4:2 | C4+G4:4", bpm: 56 }));
