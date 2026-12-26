/**
 * Accompaniments to make music over, written for the app: a chord sequence, a way of playing it and something to try.
 * They are recipes and not recordings, so they work in any key and at any tempo.
 */
import { CHORD_TONES, keyOf, SCALE_TONES, symbolOf, type ChordKind, type LoopKind, type ScaleKind, type StyleKind } from "./studies.ts";

type Pair = [es: string, en: string];
export type JamStyle = "pad" | "steps" | "pop" | "waltz" | "arp" | "sway" | "swing" | "groove" | "shuffle";
/** Distance from the tonic, kind and bars it lasts. `over`: the scale that suits it, when it is not that of the piece. */
export interface JamStep { d: number; k: ChordKind; bars?: number; bass?: number; over?: [number, ScaleKind] }
export interface Jam { id: string; level: 1 | 2 | 3 | 4 | 5; name: Pair; about: Pair; key: number; minor?: boolean; bpm: number; beats: 3 | 4; style: JamStyle; scale: ScaleKind; steps: JamStep[]; /** Things to try, from less to more. */ tries: Pair[]; /** The same chords, judged, in Technique. */ study?: [LoopKind, StyleKind] }
const s = (d: number, k: ChordKind = "", bars = 1, over?: [number, ScaleKind], bass?: number): JamStep => ({ d, k, bars, over, bass });
export const LEVELS: Record<Jam["level"], Pair> = { 1: ["Primeras notas", "First notes"], 2: ["Cuatro acordes", "Four chords"], 3: ["Color y carácter", "Colour and character"], 4: ["Séptimas y modos", "Sevenths and modes"], 5: ["Cambios de armonía", "Changing harmony"] };
export const JAMS: Jam[] = [
  { id: "calm", level: 1, name: ["Mar en calma", "Calm sea"], about: ["Dos acordes muy largos y cinco notas que siempre suenan bien.", "Two very long chords and five notes that always sound right."], key: 0, bpm: 66, beats: 4, style: "pad", scale: "pentatonic", steps: [s(0, "", 2), s(5, "", 2)],
    tries: [["Toca una sola nota por compás y escúchala hasta el final.", "Play a single note in each bar and listen to it to the end."], ["Tres notas seguidas y un compás de silencio. El silencio también es música.", "Three notes in a row, then a bar of silence. Silence is music too."], ["Repite una idea corta y cambia solo la última nota.", "Repeat a short idea and change only its last note."]] },
  { id: "footprints", level: 1, name: ["Huellas en la nieve", "Tracks in the snow"], about: ["Menor, a paso tranquilo. La mano no se mueve de sitio.", "Minor, at an easy pace. The hand stays where it is."], key: 9, minor: true, bpm: 76, beats: 4, style: "steps", scale: "pentaminor", steps: [s(0, "m", 2), s(10, "", 1), s(0, "m", 1)],
    tries: [["Camina con el bajo: una nota en cada pulso.", "Walk with the bass: one note on each beat."], ["Pregunta en dos compases y responde en los dos siguientes.", "Ask in two bars and answer in the next two."], ["La misma idea, primero fuerte y luego muy suave.", "The same idea, first loud and then very soft."]] },
  { id: "carousel", level: 1, name: ["El tiovivo", "The merry-go-round"], about: ["Un vals de dos acordes para sentir el tres por cuatro.", "A two-chord waltz to feel three beats in a bar."], key: 7, bpm: 104, beats: 3, style: "waltz", scale: "pentatonic", steps: [s(0), s(0), s(7), s(0)],
    tries: [["Una nota larga que dure el compás entero.", "One long note that fills the bar."], ["Larga y corta: dos pulsos y uno.", "Long and short: two beats and one."], ["Sube en un compás y baja en el siguiente.", "Go up in one bar and down in the next."]] },
  { id: "road", level: 2, name: ["Carretera abierta", "Open road"], about: ["Cuatro acordes luminosos con pulso de canción.", "Four bright chords with the beat of a song."], key: 7, bpm: 92, beats: 4, style: "pop", scale: "pentatonic", steps: [s(0), s(4, "m"), s(5), s(7)],
    tries: [["Empieza cada frase en una nota del acorde iluminado.", "Begin each phrase on a note of the chord that is lit."], ["Inventa un estribillo de dos compases y tócalo cuatro veces.", "Make up a two-bar chorus and play it four times."], ["Entra después del primer pulso, no encima.", "Come in after the first beat, not on it."]] },
  { id: "rain", level: 2, name: ["Tarde de lluvia", "Rainy afternoon"], about: ["Menor y melancólica, con acordes nota a nota.", "Minor and wistful, with chords spread note by note."], key: 9, minor: true, bpm: 72, beats: 4, style: "arp", scale: "minor", steps: [s(0, "m"), s(8), s(3), s(10)], study: ["epic", "broken"],
    tries: [["Notas largas arriba: deja que las corcheas sean del acompañamiento.", "Long notes on top: leave the eighths to the accompaniment."], ["Busca la nota que cambia de un acorde a otro y pásala por ahí.", "Find the note that changes between one chord and the next, and go through it."], ["Baja por la escala y descansa en una nota del acorde.", "Go down the scale and rest on a note of the chord."]] },
  { id: "square", level: 2, name: ["Baile en la plaza", "Dance in the square"], about: ["Vals de cuatro acordes que da la vuelta sin parar.", "A four-chord waltz that keeps going round."], key: 5, bpm: 116, beats: 3, style: "waltz", scale: "major", steps: [s(0), s(9, "m"), s(2, "m"), s(7, "7")],
    tries: [["Tres negras que suben por el acorde.", "Three quarter notes going up the chord."], ["Añade la nota de paso entre dos notas del acorde.", "Add the passing note between two notes of the chord."], ["Una frase de cuatro compases con un solo punto más alto.", "A four-bar phrase with a single highest point."]] },
  { id: "blues", level: 3, name: ["Blues de la cocina", "Kitchen blues"], about: ["Doce compases con balanceo y la nota azul.", "Twelve bars with a swing and the blue note."], key: 0, bpm: 88, beats: 4, style: "shuffle", scale: "blues", steps: [s(0, "7", 4), s(5, "7", 2), s(0, "7", 2), s(7, "7"), s(5, "7"), s(0, "7"), s(7, "7")], study: ["blues", "boogie"],
    tries: [["Una frase de dos compases, la misma otra vez, y una respuesta distinta.", "A two-bar phrase, the same again, and a different answer."], ["Resbala de la nota azul a la de al lado.", "Slide from the blue note to the one next to it."], ["Deja respirar: toca en un compás y calla en el otro.", "Let it breathe: play for one bar, keep quiet for the next."]] },
  { id: "south", level: 3, name: ["Viento del sur", "South wind"], about: ["La bajada de la cadencia andaluza, con su sabor frigio.", "The descent of the Andalusian cadence, with its Phrygian flavour."], key: 9, minor: true, bpm: 84, beats: 4, style: "arp", scale: "minor", steps: [s(0, "m"), s(10), s(8), s(7, "", 1, [0, "harmonic"])], study: ["andalusian", "broken"],
    tries: [["Baja con el bajo, una nota por compás.", "Go down with the bass, one note to a bar."], ["En el último acorde aparece una nota nueva: hazla sonar.", "The last chord brings a new note: let it be heard."], ["Adorna una nota larga con su vecina, muy deprisa.", "Decorate a long note with its neighbour, very quickly."]] },
  { id: "terrace", level: 3, name: ["Terraza de verano", "Summer terrace"], about: ["Balanceo suave y a contratiempo, con séptimas.", "A gentle sway off the beat, with sevenths."], key: 5, bpm: 108, beats: 4, style: "sway", scale: "major", steps: [s(0, "maj7", 2), s(2, "m7"), s(7, "7")],
    tries: [["Repite una sola nota con el ritmo de los acordes.", "Repeat a single note with the rhythm of the chords."], ["Empieza en la séptima del acorde: suena a final abierto.", "Begin on the seventh of the chord: it sounds unfinished."], ["Frases que empiezan en el «y» de un pulso.", "Phrases that begin on the “and” of a beat."]] },
  { id: "midnight", level: 4, name: ["Después de medianoche", "After midnight"], about: ["El ii, V, I del jazz con bajo que camina.", "The ii, V, I of jazz with a walking bass."], key: 0, bpm: 112, beats: 4, style: "swing", scale: "major", steps: [s(2, "m7"), s(7, "7"), s(0, "maj7", 2)], study: ["twofive", "charleston"],
    tries: [["Une los acordes por la tercera y la séptima: se mueven medio tono.", "Link the chords through the third and the seventh: they move by a semitone."], ["Corcheas con balanceo: larga y corta.", "Swung eighths: long and short."], ["Llega a la tercera del acorde justo en el primer pulso.", "Land on the third of the chord right on the first beat."]] },
  { id: "alley", level: 4, name: ["El callejón", "The alley"], about: ["Dos acordes en dórico con un ritmo que engancha.", "Two Dorian chords with a rhythm that gets hold of you."], key: 2, minor: true, bpm: 98, beats: 4, style: "groove", scale: "dorian", steps: [s(0, "m7", 2), s(5, "7", 2)],
    tries: [["Tres notas y mucho ritmo.", "Three notes and plenty of rhythm."], ["Subraya la sexta: es la nota que hace dórico al dórico.", "Bring out the sixth: it is the note that makes Dorian what it is."], ["Un motivo que empieza cada vez en un pulso distinto.", "A motif that begins on a different beat each time."]] },
  { id: "highland", level: 4, name: ["Tierras altas", "High country"], about: ["Mixolidio: mayor, pero con la séptima baja.", "Mixolydian: major, but with a lowered seventh."], key: 7, bpm: 100, beats: 4, style: "pop", scale: "mixolydian", steps: [s(0), s(10), s(5), s(0)],
    tries: [["Toca la séptima baja sobre el segundo acorde: ahí está en casa.", "Play the lowered seventh over the second chord: there it is at home."], ["Mantén la tónica sonando y mueve otra voz por debajo.", "Hold the tonic and move another voice below it."], ["Una melodía que se pueda cantar a la primera.", "A tune that can be sung at once."]] },
  { id: "station", level: 5, name: ["Última estación", "Last station"], about: ["El ii, V, i menor, con su acorde semidisminuido.", "The minor ii, V, i, with its half-diminished chord."], key: 0, minor: true, bpm: 104, beats: 4, style: "swing", scale: "minor", steps: [s(2, "m7b5"), s(7, "7", 1, [0, "harmonic"]), s(0, "m7", 2)], study: ["minortwofive", "charleston"],
    tries: [["Sobre el V7, usa la sensible; en el i, vuelve a la séptima baja.", "Over the V7 use the leading note; on the i go back to the lowered seventh."], ["Arpegia cada acorde y une uno con otro por la nota más cercana.", "Spread each chord and link one to the next through the nearest note."], ["Una frase que empiece antes del cambio y acabe después.", "A phrase that begins before the change and ends after it."]] },
  { id: "wheel", level: 5, name: ["La rueda", "The wheel"], about: ["El círculo de quintas entero, un acorde por compás.", "The whole circle of fifths, one chord to a bar."], key: 9, minor: true, bpm: 88, beats: 4, style: "sway", scale: "minor", steps: [s(0, "m7"), s(5, "m7"), s(10, "7"), s(3, "maj7"), s(8, "maj7"), s(2, "m7b5"), s(7, "7", 1, [0, "harmonic"]), s(0, "m7")],
    tries: [["Una idea de un compás, un peldaño más abajo en cada acorde.", "A one-bar idea, one step lower on each chord."], ["Solo terceras y séptimas: con dos notas se oye toda la armonía.", "Thirds and sevenths alone: two notes are enough to hear all the harmony."], ["Cruza la barra de compás: que la frase no acabe donde acaba el acorde.", "Cross the bar line: let the phrase not end where the chord does."]] },
  { id: "twocities", level: 5, name: ["Dos ciudades", "Two cities"], about: ["Empieza en un tono, se va a otro y vuelve.", "It starts in one key, goes to another and comes back."], key: 0, bpm: 108, beats: 4, style: "swing", scale: "major", steps: [s(2, "m7"), s(7, "7"), s(0, "maj7", 2), s(5, "m7", 1, [3, "major"]), s(10, "7", 1, [3, "major"]), s(3, "maj7", 2, [3, "major"])],
    tries: [["La misma frase en las dos ciudades: transpórtala al cambiar.", "The same phrase in both cities: move it when the key changes."], ["Busca una nota que valga en los dos tonos y quédate en ella durante el cambio.", "Find a note that belongs to both keys and stay on it through the change."], ["Haz que se note el viaje: algo distinto al llegar.", "Let the journey be heard: something different on arriving."]] },
];
export const jamOf = (id: string) => JAMS.find((j) => j.id === id);

const mod = (n: number) => ((n % 12) + 12) % 12;
export interface JamChord { /** First beat of the turn and how many it lasts. */ at: number; beats: number; bar: number; bars: number; root: number; kind: ChordKind; symbol: string; tones: number[]; scale: number[]; low: number }
/** The chords in a key, one after another, with what suits each. */
export function chordsOf(j: Jam, pc: number): JamChord[] {
  let bar = 0; const key = keyOf(pc, j.minor);
  return j.steps.map((x) => {
    const bars = x.bars ?? 1, root = mod(pc + x.d), [from, scale] = x.over ?? [0, j.scale], home = mod(pc + from), sign = x.over && from !== 0 ? keyOf(home, false) : key, c = { at: bar * j.beats, beats: bars * j.beats, bar, bars, root, kind: x.k, symbol: symbolOf(root, x.k, sign), tones: (CHORD_TONES[x.k] as readonly number[]).map((t) => mod(root + t)), scale: (SCALE_TONES[scale] as readonly number[]).map((t) => mod(home + t)), low: mod(pc + (x.bass ?? x.d)) };
    bar += bars; return c;
  });
}
export const beatsOf = (j: Jam) => j.steps.reduce((n, x) => n + (x.bars ?? 1), 0) * j.beats;
export interface JamSound { beat: number; midi: number; vel: number; beats: number; part: "bass" | "chord" }
/** One whole turn of the accompaniment. The bass keeps to the left end and the chords to the middle: from the C above it is all for whoever plays. */
export function backing(j: Jam, pc: number): JamSound[] {
  const out: JamSound[] = [], chords = chordsOf(j, pc), n = j.beats, swing = j.style === "swing" || j.style === "shuffle"; let mid = 57;
  // In a swing, the second half of each beat comes late.
  const late = (b: number) => { const r = b % 1; return swing && Math.abs(r - 0.5) < 0.01 ? b + 1 / 6 : b; }, put = (at: number, notes: number[], beats: number, vel: number, part: JamSound["part"]) => { for (const midi of notes) out.push({ beat: late(at), midi, vel, beats, part }); };
  chords.forEach((c, i) => {
    const tones = CHORD_TONES[c.kind] as readonly number[], bass = 36 + c.low, over = bass + (tones[2] ?? 7), next = 36 + chords[(i + 1) % chords.length].low;
    // The position nearest to the one before, so that voices move as little as possible.
    const spots = tones.map((_, v) => tones.map((x, k) => x + (k < v ? 12 : 0)).sort((a, b) => a - b)).flatMap((p) => [48, 36, 60].map((o) => p.map((x) => x + o + c.root))).filter((p) => p[0] >= 49 && p[p.length - 1] <= 69), mean = (p: number[]) => p.reduce((s, x) => s + x, 0) / p.length, v = spots.sort((a, b) => Math.abs(mean(a) - mid) - Math.abs(mean(b) - mid))[0] ?? tones.map((x) => 48 + c.root + x); mid = mean(v) * 0.7 + 59 * 0.3;
    if (j.style === "pad") { put(c.at, [bass], c.beats, 58, "bass"); for (let b = 0; b < c.bars; b++) put(c.at + b * n, v, n, 46, "chord"); return; }
    for (let b = 0; b < c.bars; b++) {
      const t = c.at + b * n, end = b === c.bars - 1;
      switch (j.style) {
        case "steps": put(t, [bass], 2, 64, "bass"); put(t + 2, [over], 2, 56, "bass"); for (let q = 0; q < n; q++) put(t + q, v, 0.8, q ? 42 : 50, "chord"); break;
        case "pop": put(t, [bass], 1.5, 70, "bass"); put(t + 1.5, [bass], 0.5, 56, "bass"); put(t + 2, [over], 2, 62, "bass"); put(t + 1, v, 0.7, 52, "chord"); put(t + 2.5, v, 0.4, 44, "chord"); put(t + 3, v, 0.7, 52, "chord"); break;
        case "waltz": put(t, [b % 2 || (i % 2 && chords[i - 1].root === c.root) ? over : bass], 2.6, 68, "bass"); put(t + 1, v, 0.6, 46, "chord"); put(t + 2, v, 0.6, 42, "chord"); break;
        case "arp": { put(t, [bass], n, 62, "bass"); const line = [v[0], v[1], v[2] ?? v[1], v[1]]; for (let q = 0; q < n * 2; q++) put(t + q / 2, [line[q % 4]], 0.9, q % 4 ? 42 : 50, "chord"); break; }
        case "sway": put(t, [bass], 1.4, 66, "bass"); put(t + 1.5, [over], 0.5, 54, "bass"); put(t + 2, [over], 1.4, 62, "bass"); put(t + 3.5, [end ? next : bass], 0.5, 54, "bass"); put(t, v, 0.9, 46, "chord"); put(t + 1.5, v, 0.6, 50, "chord"); put(t + 3, v, 0.4, 44, "chord"); break;
        case "swing": { const third = bass + tones[1], lead = next > bass ? next - 1 : next + 1, walk = end ? [bass, third, over, lead] : [bass, third, over, bass + (tones[3] ?? 12)]; walk.forEach((m, q) => put(t + q, [m], 0.95, q % 2 ? 66 : 60, "bass")); put(t, v, 1.2, 46, "chord"); put(t + 1.5, v, 0.5, 52, "chord"); break; }
        case "groove": put(t, [bass], 0.7, 74, "bass"); put(t + 0.75, [bass], 0.25, 56, "bass"); put(t + 1.5, [bass + 12], 0.4, 62, "bass"); put(t + 2.5, [over], 0.4, 64, "bass"); put(t + 3, [bass + (tones[3] ?? 10)], 0.6, 62, "bass"); put(t + 1, v, 0.25, 54, "chord"); put(t + 2.25, v, 0.25, 46, "chord"); put(t + 3.5, v, 0.3, 50, "chord"); break;
        case "shuffle": [7, 7, 9, 9, 7, 7, 9, 9].forEach((x, q) => put(t + q / 2, [bass, bass + x], 0.4, q % 2 ? 50 : 62, "bass")); put(t + 1, v, 0.4, 44, "chord"); put(t + 3, v, 0.4, 44, "chord"); break;
      }
    }
  });
  return out.sort((a, b) => a.beat - b.beat);
}
