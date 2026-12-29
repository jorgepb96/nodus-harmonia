/** Questions about a few chosen notes, for the lessons: only what has been taught is asked, and what goes wrong comes back soon. Pure. */
import { shuffle, type Question } from "./exercises.ts";
import { pitch } from "./notation.ts";
export const CARDS = ["play", "read", "line", "move", "find", "name"] as const;
/** Play the written note, say its name, tell lines from spaces, tell how the tune moves, find a key and name a key. */
export type Card = (typeof CARDS)[number];
type Dice = () => number;
const LETTERS = "CDEFGAB", place = (n: string) => Number(n.at(-1)) * 7 + LETTERS.indexOf(n[0]);
/** Below middle C it is written in the bass clef, unless it is said otherwise. */
export const bassy = (n: string) => pitch(n) < 60;
/** Lines are at even distances from the lowest one: E4 in the treble clef and G2 in the bass clef. */
export const onLine = (n: string, bass: boolean) => (place(n) - place(bass ? "G2" : "E4")) % 2 === 0;
/** `among` are all the notes of the run, from which the wrong answers are taken. */
export function cardQuestion(card: Card, note: string, among: readonly string[], bass = bassy(note), dice: Dice = Math.random): Question {
  const m = pitch(note), type = bass ? "bass" as const : "treble" as const, q = { level: 1 as const, note: m }, staff = bass ? { l: `${note}:4` } : { r: `${note}:4` };
  const names = () => { const pcs = new Set([m % 12]), pool = [...shuffle([...new Set(among.map((x) => pitch(x) % 12))], dice), ...shuffle([0, 2, 4, 5, 7, 9, 11], dice)]; for (const x of pool) if (pcs.size < Math.min(4, Math.max(3, new Set(among.map((y) => pitch(y) % 12)).size))) pcs.add(x); return [...pcs].sort((a, b) => a - b).map((pc) => ({ pc, ok: pc === m % 12 })); };
  switch (card) {
    case "play": return { ...q, type, key: m, staff, title: ["Toca esta nota", "Play this note"] };
    case "read": return { ...q, type, staff, title: ["¿Cómo se llama esta nota?", "What is this note called?"], choices: names() };
    case "line": { const line = onLine(note, bass); return { ...q, type, staff, title: ["¿Línea o espacio?", "Line or space?"], choices: [{ ok: line, text: ["Línea", "Line"] }, { ok: !line, text: ["Espacio", "Space"] }] }; }
    case "move": {
      const near = among.filter((x) => Math.abs(place(x) - place(note)) <= 2 && bassy(x) === bassy(note)), b = near[Math.floor(dice() * near.length)] ?? note, d = place(b) - place(note), h = `${note}:2 ${b}:2`;
      const all: [number, [string, string]][] = [[2, ["Salta hacia arriba", "It skips up"]], [1, ["Sube un paso", "It steps up"]], [0, ["Se repite", "It repeats"]], [-1, ["Baja un paso", "It steps down"]], [-2, ["Salta hacia abajo", "It skips down"]]];
      return { ...q, type, staff: bass ? { l: h } : { r: h }, title: ["¿Qué hace la segunda nota?", "What does the second note do?"], choices: all.map(([k, text]) => ({ ok: k === d, text })) };
    }
    case "find": return { ...q, type: "find", pc: m % 12, title: ["Toca cualquier {n}", "Play any {n}"] };
    case "name": return { ...q, type: "name", mark: [m], title: ["¿Qué nota es la marcada?", "Which note is marked?"], choices: names() };
  }
}
/** The notes of a run, each as often as the others and never twice in a row while there is another; one that went wrong comes back after two more. */
export class Deck {
  private left: string[] = []; private last = "";
  constructor(private notes: readonly string[], private dice: Dice = Math.random) {}
  next(): string {
    if (!this.left.length) { this.left = shuffle(this.notes, this.dice); if (this.left.length > 1 && this.left[0] === this.last) this.left.push(this.left.shift()!); }
    return (this.last = this.left.shift()!);
  }
  missed(note = this.last) { if (this.left.slice(0, 3).includes(note)) return; while (this.left.length < 2 && this.notes.length > 1) this.left.push(...shuffle(this.notes.filter((x) => x !== note && x !== this.left.at(-1)), this.dice)); this.left.splice(2, 0, note); }
}
/** The written notes that some lesson presents, in each clef, beyond which nothing is asked for without lights. */
export const RANGE = { r: ["E3", "C6"], l: ["A1", "F4"] } as const;
/** Whether an example goes beyond them. Clefs other than the usual ones are taught in their own lessons. */
export const withFarNotes = (x: { r?: string; l?: string; r2?: string; l2?: string }) => ([["r", x.r], ["r", x.r2], ["l", x.l], ["l", x.l2]] as const).some(([h, line]) => [...(line ?? "").replace(/\{[^}]*\}|\[[^\]]*\]/g, "").matchAll(/[A-G][#b]*\d/g)].some(([n]) => place(n) < place(RANGE[h][0]) || place(n) > place(RANGE[h][1])));
