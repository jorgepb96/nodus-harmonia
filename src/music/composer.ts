/** From the model's answer to a score that can be played: read, checked, mended and measured. */
import { say } from "../../shared/i18n";
import { jsonIn, TONICS, type ComposeRequest, type RawPiece, type Retry } from "../../shared/ai/music.ts";
import type { Analysis } from "../engine/difficulty.ts";
import type { ScoreModel } from "../engine/model.ts";
import { parse, toMusicXml, written, type Ev } from "./notation.ts";

export interface Piece { title: string; description: string; xml: string; bars: number; raw: RawPiece }
const FIFTHS: Record<string, number> = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, "F#": 6, "C#": 7, F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6 };
export const fifthsOf = (tonic: string, mode: string) => { const f = (FIFTHS[tonic] ?? 0) - (mode === "minor" ? 3 : 0); return f < -7 ? f + 12 : f > 7 ? f - 12 : f; };
const DYNAMICS = new Set(["pp", "p", "mp", "mf", "f", "ff"]);
const total = (e: Ev[]) => e.reduce((s, x) => s + x.beats, 0), near = (a: number, b: number) => Math.abs(a - b) < 0.02;
/** Twenty-fourths of a quarter hold every length that is accepted, triplets included. */
const snap = (b: number) => Math.round(b * 24) / 24;
const LENGTHS = [96, 72, 48, 36, 24, 18, 16, 12, 8, 6];
/** Rests that fill a gap, longest first; null when no written length can. */
const filled = new Map<number, number[] | null>([[0, []]]);
function fill(n: number): number[] | null {
  if (!filled.has(n)) { filled.set(n, null); for (const l of LENGTHS) { const r = l <= n ? fill(n - l) : null; if (r) { filled.set(n, [l, ...r]); break; } } }
  return filled.get(n)!;
}
const text = (e: Ev, tie: boolean) => `${e.slurOn ? "(" : ""}${e.midi.length ? e.names!.join("+") : "r"}:${e.beats}${e.finger ? `/${e.finger}` : ""}${e.staccato ? "'" : ""}${e.accent ? ">" : ""}${e.slurOff ? ")" : ""}${tie ? "~" : ""}`;

/** One hand of one bar. Tokens that make no sense are reported and left out. */
function readBar(s: string, where: string, problems: string[]): { ev: Ev[]; tied: boolean } {
  const ev: Ev[] = []; let tied = false, dyn = "", open = false;
  for (const w of String(s ?? "").replace(/[|,]/g, " ").replace(/♯/g, "#").replace(/♭/g, "b").split(/\s+/).filter(Boolean)) {
    if (w[0] === "!") { if (DYNAMICS.has(w.slice(1))) dyn = w; continue; }
    if (w === "(") { open = true; continue; }
    if (w === ")") { const l = ev.at(-1); if (l) l.slurOff = true; continue; }
    // Marks may come in any order; parentheses may close after them.
    const tie = w.includes("~"), end = w.includes(")"), x = (open ? "(" : "") + w.replace(/[~)]/g, "") + (end ? ")" : "");
    try {
      const [e] = parse(`${dyn} ${x}`); e.beats = snap(e.beats);
      if (!LENGTHS.includes(Math.round(e.beats * 24))) throw new Error("length");
      if (e.midi.some((m) => m < 21 || m > 108)) throw new Error("range");
      ev.push(e); tied = tie; dyn = ""; open = false;
    } catch { problems.push(`${where}: "${w}" is not a valid token`); }
  }
  return { ev, tied };
}
/** What is missing or left over at the end of a bar, once the model has had its chance to put it right. */
function fit(ev: Ev[], len: number): Ev[] {
  const out: Ev[] = [], size = Math.round(len * 24); let at = 0;
  for (const e of ev) { const n = Math.round(e.beats * 24), left = size - at; if (left <= 0) break; const now = n <= left ? n : LENGTHS.find((l) => l <= left); if (!now) break; out.push({ ...e, beats: now / 24 }); at += now; }
  let gap = fill(size - at); while (!gap && out.length) { at -= Math.round(out.pop()!.beats * 24); gap = fill(size - at); }
  for (const g of gap ?? []) out.push({ midi: [], names: [], beats: g / 24 });
  return out;
}
const reach = (level: number) => (level <= 3 ? 8 : 15);
/** Notes a hand cannot hold together are dropped, the ones furthest from the melody or the bass first. */
function playable(e: Ev, right: boolean, level: number): Ev {
  const l = e.midi.map((m, i) => ({ m, n: e.names![i] })).filter((x, i, a) => a.findIndex((y) => y.m === x.m) === i).sort((a, b) => a.m - b.m);
  while (l.length > 5 || (l.length > 1 && l[l.length - 1].m - l[0].m > Math.max(12, reach(level)))) { if (right) l.shift(); else l.pop(); }
  return { ...e, midi: l.map((x) => x.m), names: l.map((x) => x.n) };
}
/** Reads an answer. `problems` is what the model should be told; `piece` is there whenever the result is usable. */
export function readPiece(answer: string, r: ComposeRequest): { piece: Piece | null; problems: string[] } {
  let raw: RawPiece; try { raw = jsonIn(answer) as RawPiece; } catch { return { piece: null, problems: ["The answer is not a valid JSON object"] }; }
  const problems: string[] = [];
  if (!Array.isArray(raw.bars) || !raw.bars.length) return { piece: null, problems: ["There are no bars"] };
  const beats = Number(raw.beats), unit = Number(raw.unit);
  if (!Number.isInteger(beats) || beats < 1 || beats > 12 || ![2, 4, 8].includes(unit)) return { piece: null, problems: ["beats and unit are not a time signature"] };
  const len = (beats * 4) / unit, list = raw.bars.slice(0, 100), sides: string[][] = [[], []]; let wrong = 0, notes = 0;
  if (r.meter !== "auto" && r.meter !== `${beats}/${unit}`) problems.push(`The time signature must be ${r.meter}`);
  const tonic = TONICS.includes(raw.tonic as never) ? raw.tonic : "C", mode = raw.mode === "minor" ? "minor" : "major";
  if ((r.tonic !== "auto" && r.tonic !== tonic) || (r.mode !== "auto" && r.mode !== mode)) problems.push(`The key must be ${r.tonic === "auto" ? "" : r.tonic} ${r.mode === "auto" ? "" : r.mode}`.trim());
  for (const [k, side] of (["right", "left"] as const).entries()) {
    const silent = r.hands === (k ? "R" : "L"); let before: Ev | null = null;
    list.forEach((b, i) => {
      const where = `bar ${i + 1}, ${side}`; let { ev, tied } = readBar(b?.[side], where, problems);
      if (silent) { if (ev.some((e) => e.midi.length)) problems.push(`${where}: this hand must rest`); ev = []; tied = false; }
      else if (ev.length && !near(total(ev), len)) { wrong++; problems.push(`${where}: the lengths add up to ${Number(total(ev).toFixed(2))} and must be ${len}`); }
      for (const e of ev) if (e.midi.length && (e.midi.length > 5 || Math.max(...e.midi) - Math.min(...e.midi) > reach(r.level))) problems.push(`${where}: ${e.names!.join("+")} is too wide or too full for one hand at level ${r.level}`);
      ev = fit(ev, len).map((e) => playable(e, !k, r.level)); notes += ev.reduce((s, e) => s + e.midi.length, 0);
      // A tie only means something towards the same notes.
      const head = ev[0], joined = before !== null && head.midi.length > 0 && head.midi.join() === before.midi.join();
      if (before && !joined) sides[k][sides[k].length - 1] = sides[k].at(-1)!.replace(/~$/, "");
      const last = ev.at(-1)!; before = tied && last.midi.length ? last : null;
      ev.forEach((e, j) => { if (e.dyn) sides[k].push(`!${e.dyn}`); sides[k].push(text(e, j === ev.length - 1 && before !== null)); });
    });
    if (before) sides[k][sides[k].length - 1] = sides[k].at(-1)!.replace(/~$/, "");
  }
  if (notes < 8) return { piece: null, problems: [...problems, "There is almost no music in it"] };
  const seen = [...new Set(problems)], many = seen.length > 14 ? [...seen.slice(0, 14), `and ${seen.length - 14} more like these`] : seen;
  if (wrong > (list.length * (r.hands === "both" ? 2 : 1)) / 2) return { piece: null, problems: many }; // Mending that much would no longer be the model's music.
  const title = String(raw.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120), description = String(raw.description ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
  const xml = toMusicXml({ r: sides[0].join(" "), l: sides[1].join(" "), time: [beats, unit], key: fifthsOf(tonic, mode), bpm: Math.max(36, Math.min(208, Math.round(Number(raw.bpm)) || 84)), pedal: raw.pedal === true && r.level > 3, title: title || "…" });
  return { piece: { title: title || say(r.language, "Sin título", "Untitled"), description, xml, bars: list.length, raw: { ...raw, bars: list } }, problems: many };
}

export type Stage = "writing" | "checking" | "fixing" | "measuring";
export interface Composed { piece: Piece; analysis: Analysis; data: Uint8Array; tries: number }
/**
 * Asks, checks and measures. What is wrong goes back to the model, twice at most; the
 * usable result nearest to the level asked for is the one that stays.
 */
export async function compose(r: ComposeRequest, ask: (retry?: Retry) => Promise<string>, analyse: (d: Uint8Array) => Promise<Analysis>, onStage: (s: Stage) => void = () => {}): Promise<Composed> {
  let best: (Composed & { cost: number }) | null = null, retry: Retry | undefined;
  for (let n = 1; n <= 3; n++) {
    onStage(n === 1 ? "writing" : "fixing");
    let answer: string;
    try { answer = await ask(retry); } catch (e) { if (best) break; throw e; } // A good first draft is not lost to a failed retouch.
    onStage("checking");
    const { piece, problems } = readPiece(answer, r), tell = [...problems]; let far = 0;
    if (piece) {
      onStage("measuring");
      const data = new TextEncoder().encode(piece.xml), analysis = await analyse(data), gap = analysis.level - r.level; far = Math.abs(gap);
      if (far >= 2) tell.push(`The app measures its difficulty as ${analysis.level} of 10 and ${r.level} was asked for: make it ${gap > 0 ? "easier (slower, fewer notes per second, thinner left hand, smaller leaps)" : "harder (more movement, fuller left hand, wider range)"}`);
      if (analysis.seconds < r.seconds * 0.5 || analysis.seconds > r.seconds * 2) tell.push(`It lasts ${Math.round(analysis.seconds)} seconds and about ${r.seconds} were asked for`);
      const cost = problems.length + far * 2;
      if (analysis.notes && (!best || cost < best.cost)) best = { piece, analysis, data, tries: n, cost };
    }
    if (piece && !tell.length) break;
    if (n === 2 && best && best.cost < 5) break;
    retry = { answer: answer.slice(0, 60000), problems: tell };
  }
  if (!best) throw new Error("compose-unusable");
  return { piece: best.piece, analysis: best.analysis, data: best.data, tries: best.tries };
}
/** A few bars of an open score in the same notation, to ask for a study about them. */
export function passageOf(m: ScoreModel, bars: number[]): string {
  return bars.slice(0, 6).map((b) => {
    const at = m.measures.find((x) => x.written === b); if (!at) return "";
    const end = at.q + (at.beats * 4) / at.unit;
    return (["R", "L"] as const).map((h) => { const by = new Map<number, { n: string[]; d: number }>(); for (const n of m.notes) if (n.hand === h && !n.grace && n.q >= at.q - 0.01 && n.q < end - 0.01) { const k = Math.round(n.q * 100), x = by.get(k) ?? { n: [], d: n.dq }; x.n.push(written(n.midi, m.key >= 0)); by.set(k, x); } return `${h === "R" ? "right" : "left"}: ${[...by].sort((a, c) => a[0] - c[0]).map(([, x]) => `${x.n.join("+")}:${Number(x.d.toFixed(3))}`).join(" ") || "rest"}`; }).join(" | ");
  }).filter(Boolean).join("\n");
}
