import { isBlack, noteName, whiteIndex } from "./theory";
import type { Text } from "./lesson";
/** What a teacher says next to you: when it comes out right, when it does not, and which way to go. Every text here has its recording (scripts/voices.mjs). */
export const CUES = {
  right: [
    ["¡Eso es!", "That’s it!"],
    ["Muy bien.", "Very good."],
    ["¡Perfecto!", "Perfect!"],
    ["Así, justo así.", "Just like that."],
    ["¡Genial! Seguimos.", "Great! On we go."],
    ["Lo tienes.", "You’ve got it."],
    ["¡Qué bien!", "How nice!"],
    ["Exacto, a la primera.", "Exactly, first time."],
    ["Muy bien visto.", "Well spotted."],
    ["¡Bravo!", "Bravo!"],
    ["Correcto. Vas muy bien.", "Correct. You’re doing really well."],
    ["Estupendo.", "Lovely."],
    ["Eso ha estado muy bien.", "That was very nicely done."],
    ["¡Sí, señor! Así se hace.", "Yes! That’s the way."],
    ["Bien hecho. Cada vez te sale mejor.", "Well done. It gets better every time."],
    ["Fenomenal. Vamos a por lo siguiente.", "Wonderful. Let’s see what comes next."],
  ],
  fixed: [
    ["Ahora sí. ¿Ves como podías?", "There it is. See? You could do it."],
    ["¡Ahí está! Bien corregido.", "There you go! Nicely corrected."],
    ["Eso es. Ha costado un poco, pero ya es tuya.", "That’s it. It took a moment, but it’s yours now."],
    ["Muy bien. Equivocarse también es aprender.", "Very good. Slips are part of learning."],
    ["Lo has encontrado. Buen oído.", "You found it. Good ear."],
    ["Así me gusta, sin rendirse.", "That’s the spirit, no giving up."],
    ["Bien. La próxima vez te saldrá a la primera.", "Good. Next time you’ll get it straight away."],
    ["Esa era. Ya no se te olvida.", "That was the one. You won’t forget it now."],
  ],
  passage: [
    ["Suena muy bien. Ya estás haciendo música.", "That sounds lovely. You’re making music now."],
    ["¡Lo has tocado entero! Muy bien.", "You played it all the way through! Very good."],
    ["Qué bien ha sonado eso.", "That sounded really good."],
    ["Conseguido. Tus dedos ya se lo van aprendiendo.", "Done. Your fingers are starting to learn it."],
    ["Muy bien llevado, de principio a fin.", "Nicely kept up, from start to finish."],
    ["Bonito. Si te ha gustado, repítelo y disfrútalo.", "Lovely. If you liked it, play it again and enjoy it."],
    ["¡Eso ya es tocar el piano!", "Now that’s playing the piano!"],
    ["Vas avanzando de verdad. Se nota.", "You’re really coming along. It shows."],
  ],
  again: [
    ["Casi. Otra vez, con calma.", "Almost. Once more, nice and calm."],
    ["Vas por buen camino. Prueba una vez más.", "You’re on the right track. Try it once more."],
    ["No pasa nada. Respira y repítelo despacio.", "That’s all right. Take a breath and do it again slowly."],
    ["Ya falta poco. Escúchalo antes de volver a tocar.", "Not far now. Listen to it before you play again."],
    ["A todos nos cuesta al principio. Otra vez, sin prisa.", "Everyone finds it hard at first. Again, no rush."],
    ["Cuenta en voz alta y vuelve a intentarlo.", "Count out loud and have another go."],
    ["Se aprende repitiendo. Vamos otra vez.", "We learn by repeating. Let’s go again."],
    ["Suelta los hombros y prueba de nuevo.", "Loosen your shoulders and try again."],
  ],
  no: [
    ["No es esa. Prueba otra.", "Not that one. Try another."],
    ["Casi. Míralo otra vez.", "Close. Have another look."],
    ["Esa no era. Piénsalo con calma.", "That wasn’t it. Take your time."],
    ["Todavía no. Tú puedes.", "Not yet. You can do it."],
    ["No pasa nada, prueba con otra.", "That’s fine, try a different one."],
    ["Por ahí no es. Una vez más.", "Not quite. One more go."],
  ],
  listen: [
    ["No es esa. Escucha otra vez.", "Not that one. Listen again."],
    ["Casi. Escúchalo de nuevo, con atención.", "Close. Listen once more, carefully."],
    ["Todavía no. Cierra los ojos y vuelve a escuchar.", "Not yet. Close your eyes and listen again."],
    ["El oído se entrena poco a poco. Otra vez.", "The ear learns little by little. Once more."],
    ["Esa no era. Tararéalo y prueba de nuevo.", "That wasn’t it. Hum it and try again."],
  ],
  end: [
    ["Lección completada. ¡Muy buen trabajo!", "Lesson complete. Lovely work!"],
    ["Hemos llegado al final. Hoy sabes algo que ayer no sabías.", "We’ve reached the end. You know something today that you didn’t know yesterday."],
    ["¡Lección terminada! Me ha encantado acompañarte.", "Lesson finished! It’s been a pleasure."],
    ["Un paso más. Poco a poco se llega muy lejos.", "One more step. Little by little, you’ll go far."],
    ["Muy bien. Descansa un momento, o sigue si te apetece.", "Very good. Take a little break, or carry on if you feel like it."],
    ["Lección superada. Ya tocas un poco mejor que hace un rato.", "Lesson done. You already play a little better than a while ago."],
  ],
} satisfies Record<string, Text[]>;
export type Cue = keyof typeof CUES;
/** Which way the right key is, by how far: white keys, the one next to it, a black one, near, far, or the same note in another octave. */
export const WAYS: Record<string, Text[]> = {
  R1: [["Prueba una tecla blanca más a la derecha.", "Try one white key further to the right."], ["Muévete una tecla blanca hacia la derecha.", "Move one white key to the right."]],
  R2: [["Prueba dos teclas blancas más a la derecha.", "Try two white keys further to the right."], ["Muévete dos teclas blancas hacia la derecha.", "Move two white keys to the right."]],
  R3: [["Prueba tres teclas blancas más a la derecha.", "Try three white keys further to the right."], ["Muévete tres teclas blancas hacia la derecha.", "Move three white keys to the right."]],
  R4: [["Prueba cuatro teclas blancas más a la derecha.", "Try four white keys further to the right."], ["Muévete cuatro teclas blancas hacia la derecha.", "Move four white keys to the right."]],
  R5: [["Prueba cinco teclas blancas más a la derecha.", "Try five white keys further to the right."], ["Muévete cinco teclas blancas hacia la derecha.", "Move five white keys to the right."]],
  R6: [["Prueba seis teclas blancas más a la derecha.", "Try six white keys further to the right."], ["Muévete seis teclas blancas hacia la derecha.", "Move six white keys to the right."]],
  Rnext: [["Es justo la tecla de al lado, a la derecha.", "It’s the very next key, to the right."], ["Casi: la siguiente tecla hacia la derecha.", "Close: the next key along, to the right."]],
  Rblack: [["Es una tecla negra, un poco más a la derecha.", "It’s a black key, a little further to the right."]],
  Rnear: [["Está un poco más a la derecha.", "It’s a little further to the right."], ["Ve un poquito hacia la derecha.", "Go a tiny bit to the right."]],
  Rfar: [["Está bastante más a la derecha.", "It’s quite a bit further to the right."]],
  Roctave: [["Es la misma nota, pero una octava más a la derecha.", "It’s the same note, but an octave further to the right."]],
  L1: [["Prueba una tecla blanca más a la izquierda.", "Try one white key further to the left."], ["Muévete una tecla blanca hacia la izquierda.", "Move one white key to the left."]],
  L2: [["Prueba dos teclas blancas más a la izquierda.", "Try two white keys further to the left."], ["Muévete dos teclas blancas hacia la izquierda.", "Move two white keys to the left."]],
  L3: [["Prueba tres teclas blancas más a la izquierda.", "Try three white keys further to the left."], ["Muévete tres teclas blancas hacia la izquierda.", "Move three white keys to the left."]],
  L4: [["Prueba cuatro teclas blancas más a la izquierda.", "Try four white keys further to the left."], ["Muévete cuatro teclas blancas hacia la izquierda.", "Move four white keys to the left."]],
  L5: [["Prueba cinco teclas blancas más a la izquierda.", "Try five white keys further to the left."], ["Muévete cinco teclas blancas hacia la izquierda.", "Move five white keys to the left."]],
  L6: [["Prueba seis teclas blancas más a la izquierda.", "Try six white keys further to the left."], ["Muévete seis teclas blancas hacia la izquierda.", "Move six white keys to the left."]],
  Lnext: [["Es justo la tecla de al lado, a la izquierda.", "It’s the very next key, to the left."], ["Casi: la siguiente tecla hacia la izquierda.", "Close: the next key along, to the left."]],
  Lblack: [["Es una tecla negra, un poco más a la izquierda.", "It’s a black key, a little further to the left."]],
  Lnear: [["Está un poco más a la izquierda.", "It’s a little further to the left."], ["Ve un poquito hacia la izquierda.", "Go a tiny bit to the left."]],
  Lfar: [["Está bastante más a la izquierda.", "It’s quite a bit further to the left."]],
  Loctave: [["Es la misma nota, pero una octava más a la izquierda.", "It’s the same note, but an octave further to the left."]],
};
const said = new Map<unknown, Text[]>();
/** One of them, and none of those heard last. */
export function pick(list: readonly Text[], random = Math.random): Text {
  const last = said.get(list) ?? [], free = list.filter((x) => !last.includes(x)), x = free[Math.floor(random() * free.length)] ?? list[0];
  said.set(list, [x, ...last].slice(0, Math.floor(list.length / 2))); return x;
}
export const cue = (k: Cue) => pick(CUES[k]);
/** The name of the key that was played, as it is said. */
export const named = (midi: number): Text => ["Eso es " + noteName(midi, "es") + ".", "That’s " + noteName(midi, "en") + "."];
/** From the key that was played to the nearest that would be right. */
export function wayOf(from: number, wanted: readonly number[]): string | null {
  const to = [...wanted].sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0]; if (to === undefined || to === from) return null;
  const side = to > from ? "R" : "L", d = Math.abs(to - from), white = Math.abs(whiteIndex(to) - whiteIndex(from));
  if (d === 12) return `${side}octave`; if (d === 1) return `${side}next`; if (!isBlack(from) && !isBlack(to) && white < 7) return `${side}${white}`;
  return `${side}${isBlack(to) && d < 8 ? "black" : d < 5 ? "near" : "far"}`;
}
export const way = (from: number, wanted: readonly number[]): Text | null => { const k = wayOf(from, wanted); return k ? pick(WAYS[k]) : null; };
/** The corrections written in the lessons themselves, that are read too. */
export const FREE = {
  soft: ["Aún suena fuerte. Baja la tecla más despacio y sigue.", "Still a bit loud. Lower the key more slowly and keep going."],
  loud: ["Se puede más. Deja caer el peso y sigue.", "There is more in you. Let the weight drop and keep going."],
  pedal: ["Ahora con el pedal pisado, o con la tecla de mayúsculas.", "Now with the pedal down, or with the Shift key."],
  hands: ["Más diferencia: las agudas fuertes y las graves suaves.", "More contrast: the high ones loud and the low ones soft."],
  rhythm: ["Alguna nota llegó fuera de tiempo o faltó. Repítelo.", "A note was off the beat or missing. Do it again."],
} satisfies Record<string, Text>;
/** All that can be said besides the lessons. */
export const coachTexts = (): Text[] => [...Object.values(CUES).flat(), ...Object.values(WAYS).flat(), ...Object.values(FREE), ...Array.from({ length: 12 }, (_, i) => named(60 + i))] as Text[];
