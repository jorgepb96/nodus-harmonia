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
    version: "0.8.1",
    date: "2026-12-29",
    highlights: [
      { category: "new", scope: "midi", es: "«Comprobar las teclas», en Ajustes > Piano: si tu piano manda otra nota al tocar una tecla, por tener el teclado dividido o la octava cambiada, la app aprende cuál es cada una.", en: "“Check the keys”, in Settings > Piano: if your piano sends another note when you press a key, because of a split keyboard or a changed octave, the app learns which one is which." },
      { category: "enhancement", scope: "midi", es: "Si varias notas seguidas llegan en otra octava, la app te dice cómo arreglarlo en vez de seguir marcándolas mal.", en: "If several notes in a row arrive in another octave, the app tells you how to fix it instead of going on marking them wrong." },
      { category: "fix", scope: "midi", es: "Una tecla con dos sonidos ya no cuenta como dos notas, y con el piano por cable el micrófono no se mezcla.", en: "A key with two sounds no longer counts as two notes, and with the piano on a cable the microphone does not interfere." },
      { category: "fix", scope: "general", es: "La sincronización con varios dispositivos a la vez es más rápida y no hace llamadas de más.", en: "Syncing several devices at once is quicker and makes no needless calls." },
    ],
  },
  {
    version: "0.8.0",
    date: "2026-12-29",
    highlights: [
      { category: "new", scope: "course", es: "El curso se ha rehecho para quien empieza de cero: 489 lecciones, pocas notas nuevas cada vez, repasos y ayudas que van desapareciendo.", en: "The course has been rebuilt for complete beginners: 489 lessons, a few new notes at a time, reviews, and aids that gradually disappear." },
      { category: "new", scope: "course", es: "Los bloques de la primera etapa terminan con una canción: la escuchas, tocas una mano, la otra y luego las dos.", en: "The blocks of the first stage end with a song: you listen to it, play one hand, then the other, then both." },
      { category: "new", scope: "progress", es: "«Canciones que ya sé tocar» reúne lo que has aprendido, en Curso y en Progreso, para que vuelvas a tocarlo.", en: "“Songs I can play” gathers what you have learnt, in Course and in Progress, for you to play again." },
      { category: "new", scope: "library", es: "34 clásicas famosas tienen ahora dos versiones escritas para principiantes: muy fácil y fácil.", en: "34 famous classics now have two versions written for beginners: very easy and easy." },
      { category: "enhancement", scope: "practice", es: "Las piezas y los estudios se puntúan también con medias estrellas.", en: "Pieces and studies are now marked with half stars too." },
      { category: "enhancement", scope: "sound", es: "En iPhone y iPad con el piano por cable, la app insiste más en que la voz salga por el dispositivo, y «Probar la voz» te dice por dónde ha salido.", en: "On iPhone and iPad with the piano on a cable, the app tries harder to play the voice from the device, and a voice test tells you where it came out." },
      { category: "fix", scope: "sound", es: "«Sonando ahora» ya no se queda en la pantalla de bloqueo cuando no suena nada.", en: "“Now playing” no longer stays on the lock screen when nothing is sounding." },
    ],
  },
  {
    version: "0.7.3",
    date: "2026-12-27",
    highlights: [
      { category: "fix", scope: "sound", es: "En iPhone y iPad con el piano por cable, la voz sale por el dispositivo, y por el piano suena mucho más baja si la prefieres ahí.", en: "On iPhone and iPad with the piano on a cable, the voice comes out of the device, and through the piano it is much quieter if you prefer it there." },
      { category: "fix", scope: "general", es: "El aviso de actualización sale en una tira bajo la cabecera y ya no recorta la ventana.", en: "The update notice shows in a strip under the header and no longer cuts the window." },
      { category: "fix", scope: "general", es: "Un perfil sin nombre toma el nombre y la imagen que tiene en el dispositivo vinculado.", en: "A profile without a name takes the name and picture it has on the linked device." },
    ],
  },
  {
    version: "0.7.2",
    date: "2026-12-27",
    highlights: [
      { category: "new", scope: "general", es: "Los perfiles se crean solos en los dos dispositivos vinculados, con un único vínculo para todos.", en: "Profiles are created by themselves on both linked devices, with a single link for all of them." },
      { category: "fix", scope: "general", es: "Al vincular dos dispositivos ya no se mezclan los datos de dos personas: si los nombres no coinciden, la app pregunta quién eres.", en: "Linking two devices no longer mixes the data of two people: if the names do not match, the app asks who you are." },
    ],
  },
  {
    version: "0.7.1",
    date: "2026-12-27",
    highlights: [
      { category: "fix", scope: "midi", es: "En iPhone y iPad, el piano ya no se queda conectado sin que se oigan sus notas, y la conexión se rehace sola.", en: "On iPhone and iPad, the piano no longer stays connected without its notes being heard, and the connection is made again by itself." },
      { category: "enhancement", scope: "practice", es: "Si no llega ninguna nota de tu piano, o tocas sin esperar la cuenta, la app te lo dice.", en: "If no note arrives from your piano, or you play without waiting for the count, the app tells you." },
      { category: "new", scope: "course", es: "Al acabar una lección, toca do para ir a la siguiente o re para volver al curso.", en: "At the end of a lesson, play C to go to the next one or D to go back to the course." },
    ],
  },
  {
    version: "0.7.0",
    date: "2026-12-27",
    highlights: [
      { category: "new", scope: "course", es: "Al escuchar un ejemplo, la línea recorre también su partitura, y siempre llega hasta la barra final: las últimas notas y los silencios duran sus pulsos.", en: "When you listen to an example, the line now moves along its score too, and it always reaches the final bar line: the last notes and the rests take their full beats." },
      { category: "new", scope: "practice", es: "Toca cualquier tecla para empezar un ejercicio a tempo: suena el compás de entrada y a tocar.", en: "Play any key to start an exercise in time: you hear the count-in and off you go." },
      { category: "new", scope: "exercises", es: "Responde a las preguntas con opciones desde el piano: do, re, mi, fa… son las opciones de izquierda a derecha, en cualquier octava.", en: "Answer questions with options from the piano: C, D, E, F… are the options from left to right, in any octave." },
      { category: "enhancement", scope: "course", es: "Con el avance automático, las explicaciones pasan solas cuando la voz termina de leerlas.", en: "With auto-advance on, explanations move on by themselves when the voice has finished reading them." },
      { category: "enhancement", scope: "sound", es: "En Ajustes puedes apagar por separado la lectura de las lecciones y los ánimos de la voz.", en: "In Settings you can switch off the reading of the lessons and the encouragement separately." },
      { category: "fix", scope: "library", es: "En iPhone y iPad, las listas de los filtros de la biblioteca se despliegan enteras.", en: "On iPhone and iPad, the lists of the library filters open in full." },
      { category: "new", scope: "course", es: "Cada pasaje suena una vez antes de tocarlo, y puedes pausarlo, seguir o empezar cuando quieras.", en: "Each passage sounds once before you play it, and you can pause it, carry on or start whenever you like." },
      { category: "fix", scope: "practice", es: "Las notas correctas tocadas fuera del pulso ya no salen en rojo, sino en ámbar, y la app te explica qué ha pasado.", en: "Right notes played off the beat no longer turn red but amber, and the app explains what happened." },
      { category: "new", scope: "sound", es: "En iPhone y iPad, con un piano por cable, elige en Ajustes si la voz y el metrónomo suenan por el dispositivo o por el piano.", en: "On iPhone and iPad, with a piano on a cable, choose in Settings whether the voice and the metronome sound on the device or on the piano." },
    ],
  },
  {
    version: "0.6.0",
    date: "2026-12-27",
    highlights: [
      { category: "new", scope: "course", es: "Cada bloque de Curso, Teoría, Ejercicios y Técnica tiene su imagen: mecanismos de piano, manuscritos, huesos y tendones de la mano… Púlsala para verla entera y saber en qué fijarte.", en: "Every block of Course, Theory, Exercises and Technique has its picture: piano mechanisms, manuscripts, the bones and tendons of the hand… Click it to see it whole and learn what to look at." },
      { category: "new", scope: "course", es: "También hay ilustraciones dentro de muchas lecciones y temas de teoría, donde ayudan a entender lo que se explica.", en: "There are also illustrations inside many lessons and theory topics, where they help to understand what is explained." },
      { category: "enhancement", scope: "exercises", es: "Técnica y Ejercicios se presentan como Curso y Teoría: un índice por bloques, tu avance a la vista y cada estudio en su propia página.", en: "Technique and Exercises now look like Course and Theory: an index by blocks, your progress in view and each study on its own page." },
      { category: "enhancement", scope: "library", es: "Los filtros de la biblioteca se abren en un globo y en cada lista puedes elegir una o varias opciones a la vez.", en: "The library filters open in a balloon, and in each list you can choose one or several options at once." },
      { category: "enhancement", scope: "library", es: "El compositor con IA va en cuatro pasos: qué quieres tocar, cómo suena, cómo se toca y quién la escribe.", en: "The AI composer goes in four steps: what you want to play, how it sounds, how it plays and who writes it." },
    ],
  },
  {
    version: "0.5.0",
    date: "2026-12-26",
    highlights: [
      { category: "new", scope: "course", es: "La voz ahora te acompaña mientras tocas: te anima, te dice qué tecla has tocado y hacia qué lado está la buena. Tiene muchas frases distintas, en español y en inglés.", en: "The voice now keeps you company while you play: it cheers you on, says which key you played and which way the right one is. It has many different phrases, in English and in Spanish." },
      { category: "new", scope: "sound", es: "Elige en Ajustes la velocidad de la voz, de 0,75 a 1,50.", en: "Choose the speed of the voice in Settings, from 0.75 to 1.50." },
      { category: "enhancement", scope: "general", es: "En el iPhone, todas las pantallas se adaptan mejor: más compactas en horizontal y más finas en vertical.", en: "On iPhone, every screen fits better: more compact on its side and finer upright." },
      { category: "enhancement", scope: "library", es: "El compositor escribe a la vez las partes de una pieza larga, y te avisa si el nivel de razonamiento elegido la hará tardar.", en: "The composer writes the parts of a long piece at the same time, and tells you when the chosen reasoning level will make it slow." },
      { category: "fix", scope: "course", es: "En el iPhone y el iPad, las partituras de las lecciones salen enteras, centradas y a buen tamaño.", en: "On iPhone and iPad, the scores of the lessons are whole, centred and a good size." },
      { category: "fix", scope: "midi", es: "Con un piano conectado al iPhone o al iPad, la voz y el metrónomo suenan por el altavoz del dispositivo.", en: "With a piano connected to an iPhone or iPad, the voice and the metronome come out of the device’s speaker." },
      { category: "fix", scope: "course", es: "Con el avance automático, al terminar bien un paso pasas al siguiente aunque sigas tocando.", en: "With auto-advance, once a step is done well you move on to the next even if you keep playing." },
    ],
  },
  {
    version: "0.4.0",
    date: "2026-12-26",
    highlights: [
      { category: "new", scope: "course", es: "Una voz lee cada paso del curso de piano, en español de España y en inglés británico. Se calla cuando suena la música, y puedes repetirla o apagarla desde la lección.", en: "A voice reads each step of the piano course, in British English and in Spanish from Spain. It gives way to the music, and you can repeat it or turn it off from the lesson." },
      { category: "enhancement", scope: "course", es: "La primera lección empieza desde cero: cómo sentarte, cómo poner la mano, qué número tiene cada dedo y dónde está el do.", en: "The first lesson starts from nothing: how to sit, how to hold your hand, which number each finger has and where C is." },
      { category: "enhancement", scope: "course", es: "En el iPhone y el iPad, cada paso de la lección cabe entero en la pantalla: texto, partitura y teclado, sin desplazarte.", en: "On iPhone and iPad, every step of a lesson fits on the screen: text, score and keyboard, without scrolling." },
      { category: "new", scope: "practice", es: "Con el tema oscuro, las partituras también se ven en oscuro. Si prefieres el papel blanco, cámbialo en Ajustes.", en: "With the dark theme, scores are dark too. If you prefer white paper, change it in Settings." },
      { category: "fix", scope: "general", es: "La sincronización encuentra el ordenador aunque tenga una VPN activa. Si tu red no lo permite, puedes escribir su dirección a mano.", en: "Sync finds the computer even when a VPN is on. If your network does not allow it, you can write its address by hand." },
    ],
  },
  {
    version: "0.3.1",
    date: "2026-12-26",
    highlights: [
      { category: "enhancement", scope: "practice", es: "Las partituras cortas crecen hasta llenar el espacio y salen centradas, en lugar de quedarse pequeñas en una esquina.", en: "Short scores grow to fill the room and sit in the middle, instead of staying small in a corner." },
      { category: "enhancement", scope: "practice", es: "El tamaño de la partitura y la vista en una sola línea que avanza están a mano en ordenador y tablet. En el móvil siguen en «Más opciones».", en: "The size of the score and the view on one line that moves along are at hand on computers and tablets. On a phone they are still under “More options”." },
      { category: "new", scope: "general", es: "Dieciséis retratos de compositoras y compositores para tu perfil, de Marianna Martines a Chopin.", en: "Sixteen portraits of composers for your profile, eight women and eight men, from Marianna Martines to Chopin." },
      { category: "fix", scope: "practice", es: "Con el móvil tumbado, los controles de la práctica caben en una fila y dejan más sitio a la partitura.", en: "With the phone on its side, the practice controls fit in one row and leave more room for the score." },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-12-26",
    highlights: [
      { category: "new", scope: "practice", es: "Modo partitura: la obra a pantalla completa y con páginas fijas, sin cursor ni colores mientras tocas. Los errores aparecen al terminar, sobre la propia partitura.", en: "Score mode: the piece full screen on fixed pages, with no cursor or colours while you play. Mistakes appear when you finish, on the score itself." },
      { category: "new", scope: "practice", es: "Interpretación libre: toca con tu rubato y tus cambios de tempo sin penalizaciones. Se graba sola, y después puedes escucharte, ver tu tempo compás a compás y guardarla como MIDI.", en: "Free performance: play with your own rubato and tempo changes, without penalties. It is recorded by itself, and afterwards you can hear yourself, see your tempo bar by bar and save it as MIDI." },
      { category: "new", scope: "practice", es: "Un lápiz para la partitura: marca compases difíciles, cambia dedos, escribe recordatorios y guarda pasajes. Los difíciles vuelven a tu sesión de hoy cuando toca repasarlos.", en: "A pencil for the score: mark hard bars, change fingers, write reminders and save passages. The hard ones come back to today’s session when they are due." },
      { category: "new", scope: "library", es: "Partituras en PDF para practicar con papel, con tus anotaciones si quieres, cuando los derechos de la edición lo permiten.", en: "Scores as PDF to practise on paper, with your notes if you like, when the rights of the edition allow it." },
      { category: "new", scope: "practice", es: "Improvisar: quince acompañamientos propios, ordenados por nivel. La app toca los acordes, ilumina las notas que encajan y te graba.", en: "Improvise: fifteen accompaniments of our own, ordered by level. The app plays the chords, lights up the notes that fit and records you." },
      { category: "enhancement", scope: "practice", es: "El ritmo ya cuenta para dominar una pieza, no solo las notas y la velocidad. El margen se ajusta al tempo: más amplio en una obra lenta, más justo en una rápida.", en: "Rhythm now counts towards mastering a piece, not only notes and speed. The margin follows the tempo: wider in a slow piece, tighter in a fast one." },
      { category: "enhancement", scope: "practice", es: "El resultado distingue entre no haber usado el pedal cuando tocaba y no haberlo podido evaluar.", en: "The result tells apart not having used the pedal when it was due from not having been able to judge it." },
    ],
  },
  {
    version: "0.2.1",
    date: "2026-12-26",
    highlights: [
      { category: "fix", scope: "sound", es: "Al elegir que suene solo en el dispositivo, el piano conectado se queda callado. Vuelve a sonar al cambiar de salida o al cerrar la app. Algún modelo puede no admitirlo.", en: "When you choose to hear only the device, the connected piano stays quiet. It sounds again when you change the output or close the app. Some models may not support it." },
      { category: "new", scope: "general", es: "Un botón para sincronizar, arriba, cuando has vinculado un móvil o una tablet. Y con Harmonia abierta en los dos, lo que cambias en uno llega solo al otro en unos segundos.", en: "A sync button at the top once you have linked a phone or tablet. And with Harmonia open on both, what you change on one reaches the other by itself in a few seconds." },
      { category: "fix", scope: "midi", es: "Harmonia ya no confunde las conexiones MIDI de red del sistema con un piano.", en: "Harmonia no longer mistakes the system’s network MIDI connections for a piano." },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-26",
    highlights: [
      { category: "new", scope: "library", es: "Aprender paso a paso: cada pieza se puede preparar de cero, por fragmentos y con cada mano. Escuchas, tocas las manos por separado, las juntas, unes los fragmentos, subes el tempo y acabas tocándola sin ayudas. La página de la pieza guarda por dónde vas.", en: "Learn it step by step: every piece can be prepared from scratch, section by section and one hand at a time. You listen, play each hand, put them together, join the sections, raise the tempo and end up playing it without help. The page of the piece remembers where you are." },
      { category: "new", scope: "library", es: "Cada pieza distingue si la dominas guiada, a tempo o sin ayudas. El modo «Sin ayudas» quita las teclas encendidas, los dedos y el acompañamiento.", en: "Every piece tells apart whether you have it guided, in time or without help. “Without help” removes the lit keys, the fingers and the accompaniment." },
      { category: "new", scope: "general", es: "La evaluación escucha más: cuánto mantienes cada nota, el legato y el staccato, cuándo sueltas el pedal y en qué compases te adelantas o te retrasas.", en: "Playing is judged more closely: how long you hold each note, legato and staccato, when you let the pedal go, and which bars you rush or drag." },
      { category: "new", scope: "exercises", es: "Lectura a primera vista: cada semana, tres fragmentos que no has tocado nunca, sin ayudas y con un solo intento. El nivel se adapta a cómo lees.", en: "Sight-reading: every week, three passages you have never played, without help and with a single try. The level adapts to how you read." },
      { category: "new", scope: "library", es: "Tres colecciones para empezar: «Mis primeras diez piezas», «Primeras obras a dos manos» y «Aprender acordes acompañando».", en: "Three collections to start with: “My first ten pieces”, “First pieces for both hands” and “Learn chords by accompanying”." },
      { category: "new", scope: "course", es: "Demostraciones animadas de la forma de la mano, soltar el peso, el paso del pulgar y el pedal, en Técnica y en sus lecciones.", en: "Animated demonstrations of the shape of the hand, letting the weight drop, passing the thumb and the pedal, in Technique and in their lessons." },
      { category: "new", scope: "general", es: "Sincronizar: dos dispositivos de la misma red juntan su avance sin pasar por internet. Se empareja una vez, con un código, en Ajustes, Tus datos.", en: "Sync: two devices on the same network join their progress without going through the internet. You pair them once, with a code, in Settings, Your data." },
      { category: "enhancement", scope: "exercises", es: "Si fallas una pregunta, se queda en pantalla hasta que la respondas bien. Cuenta como acierto solo a la primera.", en: "If you miss a question, it stays on screen until you answer it right. It only counts as right at the first try." },
      { category: "new", scope: "course", es: "Dentro de una lección puedes elegir por dónde suena: el teclado conectado, este dispositivo o ambos. Al principio suena en el teclado; si el tuyo no tiene sonido propio, elige Dispositivo.", en: "Inside a lesson you can choose where it sounds: the connected keyboard, this device or both. It starts with the keyboard; if yours makes no sound of its own, choose Device." },
      { category: "new", scope: "course", es: "Las flechas izquierda y derecha del ordenador van al paso anterior y al siguiente de la lección.", en: "The left and right arrow keys go to the previous and next step of a lesson." },
      { category: "fix", scope: "course", es: "Las lecciones y los ejercicios muestran todas las teclas de tu piano, según el tamaño que elegiste.", en: "Lessons and exercises show every key on your piano, for the size you chose." },
    ],
  },
  {
    version: "0.1.2",
    date: "2026-12-25",
    highlights: [
      { category: "new", scope: "general", es: "Perfiles: varias personas pueden usar la aplicación, cada una con su nombre, icono y color, y con su avance, sus ajustes y sus claves de IA por separado.", en: "Profiles: several people can use the app, each with a name, icon and colour, and with separate progress, settings and AI keys." },
      { category: "new", scope: "course", es: "26 lecciones nuevas para moverte por el teclado: posiciones, paso del pulgar, cambios de dedo, saltos y escalas con cada mano y con las dos.", en: "26 new lessons on moving around the keyboard: positions, passing the thumb, changing fingers, leaps and scales with each hand and with both." },
    ],
  },
  {
    version: "0.1.1",
    date: "2026-12-25",
    highlights: [
      { category: "fix", scope: "midi", es: "Los pianos y teclados conectados por USB, MIDI o Bluetooth ya se reconocen: la 0.1.0 se negaba a sí misma el permiso.", en: "Pianos and keyboards connected by USB, MIDI or Bluetooth are recognised now: 0.1.0 was refusing itself permission." },
      { category: "enhancement", scope: "course", es: "La primera lección se toca solo con la mano derecha, y la izquierda se presenta después, paso a paso.", en: "The first lesson is played with the right hand only, and the left hand comes later, step by step." },
      { category: "new", scope: "exercises", es: "Avance automático, si lo activas: al completar un ejercicio sin fallos pasa solo al siguiente.", en: "Auto-advance, if you turn it on: after an exercise without slips, the next one comes on its own." },
      { category: "enhancement", scope: "progress", es: "La puntuación va ahora de una a cinco estrellas. Las que ya tenías se han adaptado.", en: "Scores now go from one to five stars. The ones you already had have been carried over." },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-12-25",
    highlights: [
      { category: "new", scope: "general", es: "Primera versión de Nodus Harmonia: aprende piano y música desde cero, en español, inglés, francés o portugués, gratis y sin conexión.", en: "First version of Nodus Harmonia: learn piano and music from scratch, in Spanish, English, French or Portuguese, free and offline." },
      { category: "new", scope: "practice", es: "Práctica con la partitura delante: la app espera a que toques la nota correcta o te acompaña al tempo que elijas, y marca aciertos y errores en cada nota.", en: "Practice with the score in front of you: the app waits for the right note or keeps the tempo you choose, and marks every note right or wrong." },
      { category: "new", scope: "practice", es: "Manos separadas, repetición de compases, metrónomo, notas que caen y un tempo que se adapta a cómo vas.", en: "Separate hands, bar looping, metronome, falling notes and a tempo that adapts to how you are doing." },
      { category: "new", scope: "practice", es: "La partitura avanza sola con la música, línea a línea o en una sola línea continua hacia la derecha.", en: "The score moves by itself with the music, line by line or on a single line that goes on to the right." },
      { category: "new", scope: "library", es: "Biblioteca de partituras de dominio público, clásicas y populares, con varias versiones por obra, búsqueda, filtros y favoritas.", en: "A library of public-domain scores, classical and popular, with several versions per work, search, filters and favourites." },
      { category: "new", scope: "course", es: "Curso completo en cinco etapas y 251 lecciones: tocas una canción conocida en la primera y terminas preparando grandes obras.", en: "A complete course in five stages and 251 lessons: you play a tune you know in the first one and end up preparing great works." },
      { category: "new", scope: "course", es: "Teoría musical y del piano en 107 temas, con ejemplos que se escuchan, se ven en el teclado y se tocan. Puedes estudiarla junto al piano o por separado.", en: "Music and piano theory in 107 topics, with examples to hear, see on the keyboard and play. You can study it together with the piano or separately." },
      { category: "new", scope: "course", es: "35 tipos de acorde en los doce tonos, de las tríadas a las treceavas y los alterados, con las manos, de oído y por su cifrado.", en: "35 kinds of chord in all twelve keys, from triads to thirteenths and altered chords, by hand, by ear and from their symbols." },
      { category: "new", scope: "course", es: "Preguntas al empezar que encuentran tu nivel y marcan las lecciones que ya te sabes.", en: "Questions at the start that find your level and tick the lessons you already know." },
      { category: "new", scope: "course", es: "Prueba de nivel de cinco minutos para empezar donde te toca.", en: "A five-minute level test, to begin where you should." },
      { category: "new", scope: "exercises", es: "Doce tipos de ejercicio de teclado, lectura, ritmo, oído y teoría, con preguntas nuevas cada vez.", en: "Twelve kinds of exercise for keyboard, reading, rhythm, ear and theory, with new questions every time." },
      { category: "new", scope: "practice", es: "Micrófono para pianos sin conexión: la app te oye y corrige igual, sin grabar sonido.", en: "A microphone for pianos without a connection: the app hears you and corrects you just the same, recording no sound." },
      { category: "new", scope: "practice", es: "Digitación sugerida en cada partitura, sobre las teclas y sobre las notas.", en: "Suggested fingering for every score, on the keys and on the notes." },
      { category: "new", scope: "exercises", es: "Técnica y lectura: escalas, arpegios, acordes, ritmo, acompañamientos y lectura a primera vista en todos los tonos, con 164 estudios por orden y música nueva cada vez.", en: "Technique and reading: scales, arpeggios, chords, rhythm, accompaniments and sight-reading in every key, with 164 studies in order and new music every time." },
      { category: "new", scope: "library", es: "Versiones más fáciles: la app saca de una partitura difícil una sencilla, con su melodía y su bajo.", en: "Easier versions: from a hard score, the app makes a simple one with its melody and its bass." },
      { category: "new", scope: "library", es: "Importa tus partituras: MusicXML, MIDI y también PDF o fotos, que se leen en tu ordenador.", en: "Import your scores: MusicXML, MIDI and also PDFs or photos, which are read on your computer." },
      { category: "new", scope: "midi", es: "Conexión con pianos por USB-MIDI, adaptador DIN o Bluetooth, con reconexión automática y diagnóstico de latencia.", en: "Connects to pianos over USB-MIDI, a DIN adapter or Bluetooth, with automatic reconnection and latency diagnosis." },
      { category: "new", scope: "midi", es: "¿Tu teclado tiene 49, 61, 73 o 76 teclas? Las partituras que no caben se adaptan a él, y la original está siempre a un clic.", en: "Does your keyboard have 49, 61, 73 or 76 keys? Scores that do not fit are fitted to it, and the original is always one click away." },
      { category: "new", scope: "sound", es: "Piano muestreado incluido, o el sonido de tu propio piano, con volúmenes separados.", en: "A sampled piano included, or your own piano's sound, with separate volumes." },
      { category: "new", scope: "progress", es: "Objetivo diario, racha, logros y un plan que se ajusta a tus puntos fuertes y débiles.", en: "A daily goal, a streak, achievements and a plan that follows your strengths and weaknesses." },
      { category: "new", scope: "progress", es: "Repaso a su tiempo: lo que ya dominas vuelve antes de que se olvide, y los compases que fallaste, al día siguiente.", en: "Timely review: what you have mastered comes back before it fades, and the bars you missed, the next day." },
      { category: "new", scope: "progress", es: "Antes y ahora: escucha tu primera vez y la última en cada pieza.", en: "Then and now: hear your first time and your latest on every piece." },
      { category: "new", scope: "progress", es: "Días de descanso sin perder la racha, resumen de la semana y próxima meta.", en: "Rest days that keep your streak, a weekly summary and your next goal." },
      { category: "new", scope: "general", es: "Compositor y Tutor con IA, opcionales, con tu propia clave o con un modelo de tu ordenador.", en: "An optional AI composer and tutor, with your own key or a model on your computer." },
      { category: "new", scope: "general", es: "El compositor mezcla los estilos que elijas, trae ejemplos con sus ajustes y tiene un nivel imposible, para quien quiera ver arder la partitura.", en: "The composer blends the styles you choose, brings examples with their settings and has an impossible level, for those who want to watch the score catch fire." },
    ],
  },
];

/** Notes up to the installed version, newest first. A beta sees those of its own release. */
export const releaseNotesUpTo = (version: string, notes: ReleaseNote[] = RELEASE_NOTES) => notes.filter((n) => compareVersions(n.version, version.split("-")[0]) <= 0);
