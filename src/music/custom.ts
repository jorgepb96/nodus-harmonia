/** The tutor's items as questions of the usual exercises. The right answers are worked out here, never taken from the model. */
import { CHORD_KINDS, DRILL_TYPES, FOCUS, jsonIn, SCALE_KINDS, type RawDrill, type RawItem, type RawSession } from "../../shared/ai/music.ts";
import { makeQuestion, type ExerciseType, type Level, type Pair, type Question } from "./exercises.ts";
import { pitch } from "./notation.ts";

export interface CustomDrill { type: ExerciseType; level: Level; title: string; why: string; questions: Question[] }
export interface CustomSession { title: string; diagnosis: string; drills: CustomDrill[]; study: { idea: string; focus: (typeof FOCUS)[number]; hands: "both" | "R" | "L"; level: number }; advice: string }
const STEPS: Record<(typeof SCALE_KINDS)[number], [number[], string, string]> = {
  major: [[0, 2, 4, 5, 7, 9, 11, 12], "mayor", "major"], minor: [[0, 2, 3, 5, 7, 8, 10, 12], "menor", "minor"], harmonic_minor: [[0, 2, 3, 5, 7, 8, 11, 12], "menor armónica", "harmonic minor"], melodic_minor: [[0, 2, 3, 5, 7, 9, 11, 12], "menor melódica", "melodic minor"],
  major_pentatonic: [[0, 2, 4, 7, 9, 12], "pentatónica mayor", "major pentatonic"], minor_pentatonic: [[0, 3, 5, 7, 10, 12], "pentatónica menor", "minor pentatonic"], blues: [[0, 3, 5, 6, 7, 10, 12], "de blues", "blues"],
  dorian: [[0, 2, 3, 5, 7, 9, 10, 12], "dórica", "Dorian"], mixolydian: [[0, 2, 4, 5, 7, 9, 10, 12], "mixolidia", "Mixolydian"], lydian: [[0, 2, 4, 6, 7, 9, 11, 12], "lidia", "Lydian"], phrygian: [[0, 1, 3, 5, 7, 8, 10, 12], "frigia", "Phrygian"], chromatic: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "cromática", "chromatic"],
};
const CHORDS: Record<(typeof CHORD_KINDS)[number], [number[], string, string]> = {
  major: [[0, 4, 7], "mayor", "major"], minor: [[0, 3, 7], "menor", "minor"], diminished: [[0, 3, 6], "disminuido", "diminished"], augmented: [[0, 4, 8], "aumentado", "augmented"], sus2: [[0, 2, 7], "con segunda suspendida", "suspended second"], sus4: [[0, 5, 7], "con cuarta suspendida", "suspended fourth"],
  dominant7: [[0, 4, 7, 10], "de séptima", "seventh"], major7: [[0, 4, 7, 11], "de séptima mayor", "major seventh"], minor7: [[0, 3, 7, 10], "menor con séptima", "minor seventh"], diminished7: [[0, 3, 6, 9], "de séptima disminuida", "diminished seventh"], half_diminished7: [[0, 3, 6, 10], "semidisminuido", "half-diminished"], sixth: [[0, 4, 7, 9], "de sexta", "sixth"],
};
const INTERVALS: Pair[] = [["Unísono", "Unison"], ["Segunda menor", "Minor second"], ["Segunda mayor", "Major second"], ["Tercera menor", "Minor third"], ["Tercera mayor", "Major third"], ["Cuarta justa", "Perfect fourth"], ["Tritono", "Tritone"], ["Quinta justa", "Perfect fifth"], ["Sexta menor", "Minor sixth"], ["Sexta mayor", "Major sixth"], ["Séptima menor", "Minor seventh"], ["Séptima mayor", "Major seventh"], ["Octava", "Octave"]];
const VALUES: [number, Pair][] = [[4, ["4 pulsos", "4 beats"]], [3, ["3 pulsos", "3 beats"]], [2, ["2 pulsos", "2 beats"]], [1.5, ["1 pulso y medio", "1½ beats"]], [1, ["1 pulso", "1 beat"]], [0.5, ["Medio pulso", "½ beat"]]];
const QUALITY = ["major", "minor", "diminished", "augmented"] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), row = (g: number[][], step = 1.2) => g.map((midi, i) => ({ midi, at: i * step, len: i === g.length - 1 ? 2.4 : step }));
/** `count` options in their own order, the right one among them. */
const among = (right: number, pool: number[], count: number, seed: number) => { const o = pool.filter((x) => x !== right).map((x, i) => ({ x, k: Math.abs(x - right) + ((seed * (i + 3)) % 5) / 2 })).sort((a, b) => a.k - b.k).slice(0, count - 1).map((y) => y.x); return [...o, right].sort((a, b) => a - b); };

/** Null when the item cannot be asked: a note out of range, a rhythm that does not add up, a kind that does not exist. */
export function questionOf(type: ExerciseType, level: Level, x: RawItem): Question | null {
  let notes: number[]; try { notes = (Array.isArray(x?.notes) ? x.notes : []).map((n) => pitch(String(n).trim().replace("♯", "#").replace("♭", "b"))); } catch { return null; }
  const beats = (Array.isArray(x?.beats) ? x.beats : []).map(Number), kind = String(x?.kind ?? ""), m = notes[0], q = { ...makeQuestion(type, level), staff: undefined, sound: undefined, mark: undefined } as Question, within = (a: number, b: number) => notes.every((n) => n >= a && n <= b), seed = notes.reduce((s, n) => s + n, 7);
  switch (type) {
    case "find": return notes.length === 1 ? { ...q, note: m, pc: m % 12 } : null;
    case "name": return notes.length === 1 && within(48, 83) ? { ...q, note: m, mark: [m], choices: among(m % 12, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((p) => level > 2 || ![1, 3, 6, 8, 10].includes(p)), level > 2 ? 6 : 4, seed).map((pc) => ({ pc, ok: pc === m % 12 })) } : null;
    case "treble": case "bass": { if (notes.length !== 1 || !(type === "treble" ? within(57, 84) : within(36, 64))) return null; const n = `${String(x.notes[0]).trim()}:4`; return { ...q, key: m, note: m, staff: type === "treble" ? { r: n } : { l: n }, sub: undefined }; }
    case "value": { const v = VALUES.find((y) => y[0] === beats[0]); return v ? { ...q, staff: { r: `B4:${v[0]}${v[0] < 1 ? " r:.5" : ""}`, time: v[0] === 3 ? [3, 4] : [4, 4] }, choices: VALUES.map((y) => ({ ok: y === v, text: y[1] })) } : null; }
    case "rhythm": { const sum = beats.reduce((s, b) => s + b, 0); return beats.length >= 2 && beats.length <= 12 && beats.every((b) => VALUES.some((v) => v[0] === b)) && (sum === 4 || sum === 8) ? { ...q, rhythm: beats, staff: { r: beats.map((b) => `G4:${b}`).join(" "), bpm: 76 } } : null; }
    case "high": return notes.length === 2 && notes[0] !== notes[1] && within(48, 84) ? { ...q, sound: row([[notes[0]], [notes[1]]]), choices: [{ ok: notes[0] > notes[1], text: ["La primera", "The first"] }, { ok: notes[1] > notes[0], text: ["La segunda", "The second"] }] } : null;
    case "interval": { const d = Math.abs((notes[1] ?? NaN) - m); return notes.length === 2 && d >= 1 && d <= 12 && within(48, 84) ? { ...q, sound: row([[notes[0]], [notes[1]], [...notes].sort((a, b) => a - b)]), choices: among(d, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], level === 1 ? 3 : level === 2 ? 4 : 6, seed).map((k) => ({ ok: k === d, text: INTERVALS[k] })) } : null; }
    case "quality": { const c = QUALITY.find((k) => k === kind); if (!c || notes.length !== 1 || !within(45, 72)) return null; const chord = CHORDS[c][0].map((s) => m + s); return { ...q, sub: undefined, sound: level === 1 ? row([...chord.map((n) => [n]), chord], 0.9) : row([chord]), choices: QUALITY.slice(0, level === 1 && (c === "major" || c === "minor") ? 2 : 4).map((k) => ({ ok: k === c, text: [cap(CHORDS[k][1]), cap(CHORDS[k][2])] as Pair })) }; }
    case "dict": return notes.length >= 3 && notes.length <= 9 && within(55, 77) ? { ...q, seq: notes, mark: [m], sound: row(notes.map((n) => [n])), title: ["Escucha y repite la melodía", "Listen and play the melody back"], sub: [`Son ${notes.length} notas y empieza en la tecla marcada.`, `It has ${notes.length} notes and starts on the marked key.`] } : null;
    case "scale": { const s = STEPS[kind as keyof typeof STEPS]; return s && notes.length === 1 && within(48, 72) ? { ...q, note: m, mark: [m], seq: s[0].map((d) => m + d), title: [`Construye la escala ${s[1]} desde {n}`, `Build the ${s[2]} scale from {n}`], sub: [`Semitonos entre notas: ${s[0].slice(1).map((d, i) => d - s[0][i]).join(", ")}.`, `Half steps between notes: ${s[0].slice(1).map((d, i) => d - s[0][i]).join(", ")}.`] } : null; }
    case "chord": { const s = CHORDS[kind as keyof typeof CHORDS]; return s && notes.length === 1 && within(48, 72) ? { ...q, note: m, mark: [m], set: s[0].map((d) => m + d), title: [`Construye el acorde ${s[1]} de {n}`, `Build the {n} ${s[2]} chord`], sub: [`Desde la nota marcada, en semitonos: ${s[0].slice(1).join(", ")}.`, `From the marked note, in half steps: ${s[0].slice(1).join(", ")}.`] } : null; }
  }
}
const line = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function readDrill(d: RawDrill, problems: string[], as?: { type: ExerciseType; level: Level }): CustomDrill | null {
  const type = as?.type ?? (d?.type as ExerciseType), level = as?.level ?? ([1, 2, 3].includes(d?.level) ? (d.level as Level) : 1);
  if (!DRILL_TYPES.includes(type)) { problems.push(`"${line(d?.type, 30)}" is not a kind of exercise`); return null; }
  const questions: Question[] = [], seen = new Set<string>();
  for (const [i, x] of (Array.isArray(d?.items) ? d.items : []).slice(0, 20).entries()) {
    const q = questionOf(type, level, x), key = JSON.stringify([x?.notes, x?.beats, x?.kind]);
    if (!q) problems.push(`${type}, item ${i + 1}: ${key.slice(0, 120)} does not fit what this kind needs`); else if (seen.has(key)) problems.push(`${type}, item ${i + 1} is repeated`); else { seen.add(key); questions.push(q); }
  }
  return questions.length >= 4 ? { type, level, title: line(d.title, 90), why: line(d.why, 320), questions } : (problems.push(`${type}: at least 6 valid items are needed`), null);
}
export function readSession(answer: string): { session: CustomSession | null; problems: string[] } {
  let raw: RawSession; try { raw = jsonIn(answer) as RawSession; } catch { return { session: null, problems: ["The answer is not a valid JSON object"] }; }
  const problems: string[] = [], drills = (Array.isArray(raw.drills) ? raw.drills : []).slice(0, 6).map((d) => readDrill(d, problems)).filter((d) => d !== null), s = raw.study;
  if (!drills.length) return { session: null, problems: problems.length ? problems : ["There are no drills"] };
  return { problems, session: { title: line(raw.title, 90), diagnosis: line(raw.diagnosis, 500), drills, advice: line(raw.advice, 400), study: { idea: line(s?.idea, 500), focus: FOCUS.includes(s?.focus as never) ? (s.focus as never) : "", hands: s?.hands === "R" || s?.hands === "L" ? s.hands : "both", level: Math.max(1, Math.min(10, Math.round(Number(s?.level)) || 1)) } } };
}
export function readRound(answer: string, type: ExerciseType, level: Level): { session: CustomDrill | null; problems: string[] } {
  try { const problems: string[] = [], raw = jsonIn(answer) as RawDrill & { drills?: RawDrill[] }; return { session: readDrill(raw.items ? raw : raw.drills?.[0] ?? raw, problems, { type, level }), problems }; } catch { return { session: null, problems: ["The answer is not a valid JSON object"] }; }
}
/** Asks once more when something did not fit, and keeps the fuller of the two answers. */
export async function prepare<S>(ask: (retry?: { answer: string; problems: string[] }) => Promise<string>, read: (a: string) => { session: S | null; problems: string[] }, enough: (problems: number) => boolean = (n) => n <= 3): Promise<S> {
  const a = await ask(), one = read(a); if (one.session && enough(one.problems.length)) return one.session;
  try { const two = read(await ask({ answer: a.slice(0, 40000), problems: one.problems.slice(0, 14) })); if (two.session && (!one.session || two.problems.length <= one.problems.length)) return two.session; } catch (e) { if (!one.session) throw e; }
  if (!one.session) throw new Error("tutor-unusable"); return one.session;
}
