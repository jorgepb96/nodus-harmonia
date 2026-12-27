/** From the model's answer to a score that can be played: read, checked, mended and measured. */
import { say } from "../../shared/i18n";
import { IMPOSSIBLE, jsonIn, keyReach, LONG, partLevel, ROLES, SIGNS_FROM, TONICS, type ComposeRequest, type Plan, type PlanPart, type RawBar, type RawPart, type RawPiece, type Retry, type Step } from "../../shared/ai/music.ts";
import type { Analysis } from "../engine/difficulty.ts";
import type { ScoreModel } from "../engine/model.ts";
import { BEYOND, beyond, gesture, HANDFUL, isGesture } from "./extreme.ts";
import { parse, pitch, writeBars, written, type Bar, type Ev, type Signs } from "./notation.ts";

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
/** A note as it was read, and whether it wants to be tied to the next one. */
type Read = Ev & { held?: boolean };
/** One hand of one bar. Tokens that make no sense are reported and left out. */
function readBar(s: string, where: string, problems: string[], level: number, key: number): Read[] {
  const ev: Read[] = []; let marks = "", open = false;
  for (const w of String(s ?? "").replace(/\b(run|chrom|arp|trem|cluster)\(([^()]*)\)/g, (_, k: string, x: string) => `${k}(${x.replace(/\s+/g, "").replace(",", "@")})`).replace(/\{([^{}]*)\}/g, (_, x: string) => `{${x.trim().replace(/[\s,]+/g, "-")}}`).replace(/[|,]/g, " ").replace(/♯/g, "#").replace(/♭/g, "b").split(/\s+/).filter(Boolean)) {
    if (w[0] === "!") { if (DYNAMICS.has(w.slice(1)) || /^!(cresc|dim|rit|accel|atempo)$/.test(w)) marks += ` ${w}`; continue; }
    if (level >= IMPOSSIBLE && isGesture(w)) { try { const g: Read[] = gesture(w, key); if (marks) Object.assign(g[0], parse(`${marks} C4`)[0], { midi: g[0].midi, names: g[0].names, beats: g[0].beats }); ev.push(...g); marks = ""; open = false; } catch { problems.push(`${where}: "${w}" is not a valid gesture`); } continue; }
    if (w === "(") { open = true; continue; }
    if (w === ")") { const l = ev.at(-1); if (l) l.slurOff = true; continue; }
    // Marks may come in any order; parentheses may close after them.
    const tie = w.includes("~"), end = w.includes(")"), x = (open ? "(" : "") + w.replace(/[~)]/g, "") + (end ? ")" : "");
    try {
      const [e] = parse(`${marks} ${x}`) as Read[]; e.beats = snap(e.beats);
      if (!LENGTHS.includes(Math.round(e.beats * 24)) && !(level >= IMPOSSIBLE && Math.round(e.beats * 24) === 3)) throw new Error("length");
      if (e.midi.some((m) => m < 21 || m > 108)) throw new Error("range");
      e.grace = e.grace?.filter((g) => { const m = pitch(g); return m >= 21 && m <= 108 && e.midi.some((n) => Math.abs(n - m) <= 12); }); if (!e.grace?.length || !e.midi.length) delete e.grace;
      if (e.midi.length !== 1) delete e.orn;
      ev.push({ ...e, held: tie }); marks = ""; open = false;
    } catch { problems.push(`${where}: "${w}" is not a valid token`); }
  }
  return ev;
}
/** A number of thirty-seconds as lengths that can be written. */
const split = (n: number) => { const out: number[] = []; for (const l of [32, 24, 16, 12, 8, 6, 4, 3, 2, 1]) while (n >= l) { out.push(l); n -= l; } return out; };
/** What is missing or left over at the end of a bar, once the model has had its chance to put it right. */
function fit(ev: Ev[], len: number, fine = false): Ev[] {
  if (fine) { const grains = Math.round(len * 8), out: Ev[] = []; let at = 0; if (ev.some((e) => Math.abs(e.beats * 8 - Math.round(e.beats * 8)) > 0.01)) return fit(ev, len); for (const e of ev) { const n = Math.min(Math.round(e.beats * 8), grains - at); if (n <= 0) break; for (const [i, l] of split(n).entries()) out.push(i ? { midi: e.midi, names: e.names, beats: l / 8 } : { ...e, beats: l / 8 }); at += n; } for (const l of split(grains - at)) out.push({ midi: [], names: [], beats: l / 8 }); return out; }
  const out: Ev[] = [], size = Math.round(len * 24); let at = 0;
  for (const e of ev) { const n = Math.round(e.beats * 24), left = size - at; if (left <= 0) break; const now = n <= left ? n : LENGTHS.find((l) => l <= left); if (!now) break; out.push({ ...e, beats: now / 24 }); at += now; }
  let gap = fill(size - at); while (!gap && out.length) { at -= Math.round(out.pop()!.beats * 24); gap = fill(size - at); }
  for (const g of gap ?? []) out.push({ midi: [], names: [], beats: g / 24 });
  return out;
}
const reach = (level: number) => (level <= 3 ? 8 : level >= IMPOSSIBLE ? 87 : 15), full = (level: number) => (level >= IMPOSSIBLE ? HANDFUL : 5);
/** Notes a hand cannot hold together are dropped, the ones furthest from the melody or the bass first. */
function playable(e: Ev, right: boolean, level: number): Ev {
  const l = e.midi.map((m, i) => ({ m, n: e.names![i] })).filter((x, i, a) => a.findIndex((y) => y.m === x.m) === i).sort((a, b) => a.m - b.m);
  while (l.length > full(level) || (l.length > 1 && l[l.length - 1].m - l[0].m > Math.max(12, reach(level)))) { if (right) l.shift(); else l.pop(); }
  return { ...e, midi: l.map((x) => x.m), names: l.map((x) => x.n) };
}
/** What is still too hard to read at a level goes away; the model is told, and the notes stay. */
function suited(e: Read, level: number, where: string, problems: string[]): Read {
  const S = SIGNS_FROM, out = { ...e }, no = (what: string) => problems.push(`${where}: ${what} not allowed at level ${level}`);
  if (out.orn && level < S[out.orn]) { delete out.orn; no("ornaments of that kind are"); }
  if (out.grace && level < S.grace) { delete out.grace; no("grace notes are"); }
  if (out.hair && level < S.hairpin) { delete out.hair; no("hairpins are"); }
  if (out.pace && level < S.pace) { delete out.pace; no("changes of pace are"); }
  return out;
}
/** Ties and hairpins look beyond their bar: they are settled once the whole hand is known. */
function join(hand: Read[][]) {
  const all = hand.flat(), dynamics = ["pp", "p", "mp", "mf", "f", "ff"]; let open: { bar: number; up: boolean } | null = null, last = "mf"; const barOf = new Map(hand.flatMap((b, i) => b.map((e) => [e, i] as const)));
  all.forEach((e, i) => {
    const next = all[i + 1], ties = Boolean(e.held && next && e.midi.length && next.midi.join() === e.midi.join());
    if (ties) { e.tie = e.tie === "stop" ? "both" : "start"; next.tie = "stop"; next.midi = [...e.midi]; next.names = [...e.names!]; delete next.grace; delete next.orn; }
    delete e.held;
    // A hairpin closes at the next dynamic, at another hairpin or, forgotten, two bars later.
    if (open && (e.dyn || e.hair || barOf.get(e)! - open.bar >= 2)) { e.hairEnd = true; const from = dynamics.indexOf(last); if (!e.dyn && !e.hair) e.dyn = dynamics[Math.max(0, Math.min(5, from + (open.up ? 1 : -1)))]; open = null; }
    if (e.dyn) last = e.dyn; if (e.hair) { if (i === all.length - 1) delete e.hair; else open = { bar: barOf.get(e)!, up: e.hair === "cresc" }; }
  });
  if (open) { const e = all.at(-1)!; if (e.hair) delete e.hair; else e.hairEnd = true; }
}
interface Marked { key?: { tonic: string; mode: string }; time?: [number, number]; bpm?: number; from: boolean; to: boolean; ending?: 1 | 2 }
function readSigns(s: string | undefined, where: string, problems: string[]): Marked {
  const out: Marked = { from: false, to: false };
  for (const w of String(s ?? "").split(/[\s,;]+/).filter(Boolean)) {
    const k = /^key=([A-G][#b]?)(m|minor|major)?$/.exec(w), t = /^time=(\d+)\/(2|4|8)$/.exec(w), b = /^tempo=(\d+)$/.exec(w);
    if (w === "|:") out.from = true; else if (w === ":|") out.to = true; else if (w === "1." || w === "2.") out.ending = w === "1." ? 1 : 2;
    else if (k && k[1] in FIFTHS) out.key = { tonic: k[1], mode: k[2] === "m" || k[2] === "minor" ? "minor" : "major" };
    else if (t && Number(t[1]) >= 1 && Number(t[1]) <= 12) out.time = [Number(t[1]), Number(t[2])]; else if (b) out.bpm = Math.max(36, Math.min(208, Number(b[1])));
    else problems.push(`${where}: "${w}" is not a valid sign`);
  }
  return out;
}
/** Repeats that open and close, and endings that go in pairs. What does not match is taken out. */
function repeats(list: Marked[], level: number, problems: string[]): Signs[] {
  const out: Signs[] = list.map(() => ({})); let start = 0;
  list.forEach((s, i) => {
    if (s.from) start = i; if (!s.to) return;
    const one = list.findIndex((x, k) => k >= start && k <= i && x.ending === 1), two = list[i + 1]?.ending === 2 && one > start && level >= SIGNS_FROM.ending;
    if (i - start < 1) { problems.push(`bar ${i + 1}: a repeat needs at least two bars`); start = i + 1; return; }
    out[start].from = true; out[i].to = true;
    if (two) { const long = i - one; out[one].ending = 1; out[i].last = 1; let end = i + 1; while (end < i + 1 + long && list[end + 1] && !list[end + 1].from) end++; out[i + 1].ending = 2; out[end].last = 2; }
    else if (one >= 0) problems.push(`bar ${one + 1}: a first ending must end with ":|" and a second one must follow it`);
    start = i + 1;
  });
  return out;
}
/** From checked data to a page. Used for a whole piece and for each part of a long one. */
function build(raw: RawPiece, r: ComposeRequest): { piece: Piece | null; problems: string[] } {
  const problems: string[] = [];
  if (!Array.isArray(raw.bars) || !raw.bars.length) return { piece: null, problems: ["There are no bars"] };
  const beats = Number(raw.beats), unit = Number(raw.unit);
  if (!Number.isInteger(beats) || beats < 1 || beats > 12 || ![2, 4, 8].includes(unit)) return { piece: null, problems: ["beats and unit are not a time signature"] };
  const list = raw.bars.slice(0, 260), hands: Read[][][] = [[], []], level = r.level; let wrong = 0, notes = 0;
  if (r.meter !== "auto" && r.meter !== `${beats}/${unit}`) problems.push(`The time signature must be ${r.meter}`);
  const tonic = TONICS.includes(raw.tonic as never) ? raw.tonic : "C", mode = raw.mode === "minor" ? "minor" : "major", home = fifthsOf(tonic, mode);
  if ((r.tonic !== "auto" && r.tonic !== tonic) || (r.mode !== "auto" && r.mode !== mode)) problems.push(`The key must be ${r.tonic === "auto" ? "" : r.tonic} ${r.mode === "auto" ? "" : r.mode}`.trim());
  const marks = list.map((b, i) => readSigns(b?.signs, `bar ${i + 1}`, problems)), signs = repeats(marks, level, problems); let time: [number, number] = [beats, unit], key = home, pace = Math.max(36, Math.min(208, Math.round(Number(raw.bpm)) || 84)); const bpm = pace, times: [number, number][] = [], keys: number[] = [];
  marks.forEach((s, i) => {
    if (s.time) { if (level < SIGNS_FROM.meter && s.time.join() !== time.join()) problems.push(`bar ${i + 1}: changes of time signature are not allowed at level ${level}`); time = s.time; } times.push(time);
    if (s.key) { const f = fifthsOf(s.key.tonic, s.key.mode); if (Math.abs(f - home) > keyReach(level)) problems.push(`bar ${i + 1}: that key is too far away for level ${level}`); else if (f !== key) { signs[i].key = f; key = f; } }
    if (s.bpm && s.bpm !== pace) { if (level < SIGNS_FROM.tempo) problems.push(`bar ${i + 1}: changes of tempo are not allowed at level ${level}`); else { signs[i].bpm = s.bpm; pace = s.bpm; } }
    keys.push(key);
  });
  for (const [k, side] of (["right", "left"] as const).entries()) {
    const silent = r.hands === (k ? "R" : "L");
    list.forEach((b, i) => {
      const where = `bar ${i + 1}, ${side}`, len = (times[i][0] * 4) / times[i][1]; let ev = readBar(b?.[side], where, problems, level, keys[i]);
      if (silent) { if (ev.some((e) => e.midi.length)) problems.push(`${where}: this hand must rest`); ev = []; }
      else if (ev.length && !near(total(ev), len)) { wrong++; problems.push(`${where}: the lengths add up to ${Number(total(ev).toFixed(2))} and must be ${len}`); }
      for (const e of ev) if (e.midi.length && (e.midi.length > full(level) || Math.max(...e.midi) - Math.min(...e.midi) > reach(level))) problems.push(`${where}: ${e.names!.join("+")} is too wide or too full for one hand at level ${level}`);
      const done = fit(ev, len, level >= IMPOSSIBLE).map((e) => playable(suited(e, level, where, problems), !k, level)); notes += done.reduce((s, e) => s + e.midi.length, 0); hands[k].push(done);
    });
    join(hands[k]);
  }
  if (notes < 8) return { piece: null, problems: [...problems, "There is almost no music in it"] };
  problems.push(...monotony(list));
  const seen = [...new Set(problems)], many = seen.length > 14 ? [...seen.slice(0, 14), `and ${seen.length - 14} more like these`] : seen;
  if (wrong > (list.length * (r.hands === "both" ? 2 : 1)) / 2) return { piece: null, problems: many }; // Mending that much would no longer be the model's music.
  const title = String(raw.title ?? "").replace(/\s+/g, " ").trim().slice(0, 120), description = String(raw.description ?? "").replace(/\s+/g, " ").trim().slice(0, 500);
  const bars: Bar[] = list.map((_, i) => ({ r: hands[0][i], l: hands[1][i], beats: times[i][0], unit: times[i][1], len: (times[i][0] * 4) / times[i][1], signs: signs[i] }));
  const xml = writeBars(bars, { key: home, bpm, title: title || "…", hands: "both", pedal: raw.pedal === true && level > 3, performed: true });
  return { piece: { title: title || say(r.language, "Sin título", "Untitled"), description, xml, bars: list.length, raw: { ...raw, bars: list } }, problems: many };
}
/** Pitches and lengths of a bar, without its marks: what is heard as the same. */
const bare = (s: string) => String(s ?? "").replace(/![a-z]+|\{[^{}]*\}|[()'>^~]|\/\d/g, " ").trim().replace(/\s+/g, " "), rests = (s: string) => !/[A-G]/.test(bare(s));
/** The usual failure of a long text: the same bar over and over. */
function monotony(list: RawBar[]): string[] {
  const heard = list.map((b, i) => ({ i, k: `${bare(b?.right)}|${bare(b?.left)}` })).filter(({ i }) => !(rests(list[i]?.right) && rests(list[i]?.left))), same = new Map<string, number[]>(); for (const { i, k } of heard) same.set(k, [...(same.get(k) ?? []), i + 1]);
  const worst = [...same.values()].sort((a, b) => b.length - a.length)[0] ?? []; const silent = list.length - heard.length, out: string[] = [];
  if (heard.length >= 6 && worst.length > Math.max(3, heard.length * 0.34)) out.push(`bars ${worst.join(", ")} are the same bar: give the idea somewhere to go`);
  if (silent > Math.max(1, list.length / 6)) out.push(`${silent} bars are silent in both hands`);
  return out;
}
/** Reads an answer. `problems` is what the model should be told; `piece` is there whenever the result is usable. */
export function readPiece(answer: string, r: ComposeRequest): { piece: Piece | null; problems: string[] } {
  let raw: RawPiece; try { raw = jsonIn(answer) as RawPiece; } catch { return { piece: null, problems: ["The answer is not a valid JSON object"] }; }
  return build(raw, r);
}

/* Long pieces: a plan, and then each part. */
const clean = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n), whole = (x: unknown, a: number, b: number, or: number) => (Number.isFinite(Number(x)) ? Math.max(a, Math.min(b, Math.round(Number(x)))) : or);
export const secondsOf = (parts: PlanPart[]) => parts.reduce((s, p) => s + (p.bars * ((p.beats * 4) / p.unit) * 60 * (p.repeat ? 2 : 1)) / p.bpm, 0);
/** A plan within what the level and the request allow. Its length is set right here: counting is not left to the model. */
export function readPlan(answer: string, r: ComposeRequest): { plan: Plan | null; problems: string[] } {
  let raw: Plan; try { raw = jsonIn(answer) as Plan; } catch { return { plan: null, problems: ["The answer is not a valid JSON object"] }; }
  const list = Array.isArray(raw.parts) ? raw.parts.slice(0, 12) : []; if (list.length < 3) return { plan: null, problems: ["The plan needs at least three parts"] };
  const problems: string[] = [], level = r.level, first = list[0], [mb, mu] = r.meter === "auto" ? [Number(first.beats), Number(first.unit)] : r.meter.split("/").map(Number), [beats, unit] = Number.isInteger(mb) && mb >= 1 && mb <= 12 && [2, 4, 8].includes(mu) ? [mb, mu] : [4, 4];
  const theme = list.find((p) => p.role === "theme") ?? first, tonic = r.tonic !== "auto" ? r.tonic : TONICS.includes(theme.tonic as never) ? theme.tonic : "C", mode = r.mode !== "auto" ? r.mode : theme.mode === "minor" ? "minor" : "major", home = fifthsOf(tonic, mode), pace = whole(theme.bpm, 40, 200, 84);
  const parts: PlanPart[] = list.map((p, i) => {
    const returns = Number.isInteger(p.returns) && p.returns >= 1 && p.returns <= i ? p.returns : 0, time = [Number(p.beats), Number(p.unit)], own = level >= SIGNS_FROM.meter && r.meter === "auto" && Number.isInteger(time[0]) && time[0] >= 1 && time[0] <= 12 && [2, 4, 8].includes(time[1]);
    let t = TONICS.includes(p.tonic as never) ? p.tonic : tonic, m = p.mode === "minor" ? "minor" : "major"; const far = Math.abs(fifthsOf(t, m) - home) > keyReach(level) || (level < SIGNS_FROM.key && (t !== tonic || m !== mode));
    if (far || (i === list.length - 1 && t !== tonic)) { if (far) problems.push(`part ${i + 1}: ${t} ${m} is too far from ${tonic} ${mode} for level ${level}`); t = tonic; m = mode; }
    return { name: clean(p.name, 60) || `${i + 1}`, role: ROLES.includes(p.role) ? p.role : "theme", bars: whole(p.bars, 4, 32, 8), returns, exact: Boolean(p.exact) && returns > 0, repeat: Boolean(p.repeat), tonic: t, mode: m, beats: own ? time[0] : beats, unit: own ? time[1] : unit, bpm: level < SIGNS_FROM.tempo ? pace : whole(p.bpm, Math.max(36, Math.round(pace * 0.6)), Math.min(208, Math.round(pace * 1.6)), pace), character: clean(p.character, 500) };
  });
  // What comes back exactly is a copy, so it takes everything from its model.
  const copy = () => parts.forEach((p) => { if (!p.exact) return; const s = parts[p.returns - 1]; Object.assign(p, { bars: s.bars, tonic: s.tonic, mode: s.mode, beats: s.beats, unit: s.unit, bpm: s.bpm }); }); copy();
  for (let k = 0; k < 6; k++) { const ratio = r.seconds / secondsOf(parts); if (Math.abs(ratio - 1) < 0.08) break; for (const p of parts) if (!p.exact) p.bars = Math.max(4, Math.min(32, Math.round((p.bars * ratio) / 2) * 2)); copy(); }
  if (secondsOf(parts) < r.seconds * 0.7) problems.push(`The plan lasts ${Math.round(secondsOf(parts))} seconds and about ${r.seconds} were asked for: it needs more parts`);
  if (secondsOf(parts) > r.seconds * 1.35) problems.push(`The plan lasts ${Math.round(secondsOf(parts))} seconds and about ${r.seconds} were asked for: it needs fewer parts or repeats`);
  if (!parts.some((p) => p.returns)) problems.push("No theme comes back: the listener needs to recognise something");
  if (parts.filter((p) => !p.returns).length < 2) problems.push("Everything is the same theme: it needs a contrast");
  const motif = (Array.isArray(raw.motif) ? raw.motif : []).slice(0, 4).map((b) => ({ right: clean(b?.right, 600), left: clean(b?.left, 600) })); if (!motif.some((b) => !rests(b.right) || !rests(b.left))) problems.push("The motif is empty");
  return { plan: { title: clean(raw.title, 120), description: clean(raw.description, 500), pedal: raw.pedal === true, motif, parts }, problems };
}
/** The steps of the melody, whatever the key: how one recognises a theme. */
const contour = (list: RawBar[]) => { const out: number[] = []; for (const b of list) { const side = rests(b.right) ? b.left : b.right; for (const w of bare(side).split(" ")) { const m = /^([A-G](?:##|#|bb|b)?\d(?:\+[A-G](?:##|#|bb|b)?\d)*):/.exec(w); if (m) out.push(Math.max(...m[1].split("+").map(pitch))); } } return out.slice(1).map((x, i) => Math.max(-12, Math.min(12, x - out[i]))); };
/** From 0 to 1, how much of the shorter melody is found in order in the other. Steps a semitone apart count as the same: major against minor. */
export function alike(a: RawBar[], b: RawBar[]): number {
  const x = contour(a).slice(0, 60), y = contour(b).slice(0, 90); if (!x.length || !y.length) return 0; let row = Array<number>(y.length + 1).fill(0);
  for (const p of x) { const next = [0]; y.forEach((q, j) => next.push(Math.abs(p - q) <= 1 && Math.sign(p) === Math.sign(q) ? row[j] + 1 : Math.max(row[j + 1], next[j]))); row = next; }
  return row[y.length] / Math.min(x.length, y.length);
}
export interface Written { bars: RawBar[]; second: RawBar[] }
const rawOf = (plan: Plan, p: PlanPart, bars: RawBar[]): RawPiece => ({ title: plan.title, description: "", tonic: p.tonic, mode: p.mode, beats: p.beats, unit: p.unit, bpm: p.bpm, pedal: plan.pedal, bars });
/** A part has its own key, whatever the request says of the whole. */
const alone = (r: ComposeRequest): ComposeRequest => ({ ...r, meter: "auto", tonic: "auto", mode: "auto" });
export function readPart(answer: string, r: ComposeRequest, plan: Plan, index: number, done: Written[]): { part: Written | null; piece: Piece | null; problems: string[] } {
  const p = plan.parts[index]; let raw: RawPart; try { raw = jsonIn(answer) as RawPart; } catch { return { part: null, piece: null, problems: ["The answer is not a valid JSON object"] }; }
  const strip = (l: unknown) => (Array.isArray(l) ? (l as RawBar[]) : []).map((b) => ({ right: String(b?.right ?? "").slice(0, 2000), left: String(b?.left ?? "").slice(0, 2000) })), all = strip(raw.bars), bars = all.slice(0, Math.min(40, p.bars + 4)), second = p.repeat && r.level >= SIGNS_FROM.ending ? strip(raw.second_ending).slice(0, 2) : [], problems: string[] = [];
  if (all.length !== p.bars) problems.push(`There are ${all.length} bars and there must be exactly ${p.bars}`);
  const { piece, problems: found } = build(rawOf(plan, p, bars), alone(r)); problems.push(...found); if (!piece) return { part: null, piece: null, problems };
  if (second.length) { const x = build(rawOf(plan, p, [...bars.slice(0, 4), ...second]), alone(r)).problems.filter((y) => /^bar [56],/.test(y)); problems.push(...x.map((y) => `second_ending: ${y}`)); }
  if (p.returns) { const s = done[p.returns - 1]?.bars; if (s && alike(s.slice(0, 8), bars) < 0.45) problems.push(`The theme of part ${p.returns} cannot be recognised: keep the outline of its melody`); }
  else for (const [k, x] of done.entries()) { const old = new Set(x.bars.filter((b) => !rests(b.right)).map((b) => bare(b.right))), again = bars.filter((b) => old.has(bare(b.right))).length; if (index > 0 && again > bars.length * 0.4) { problems.push(`${again} bars have the melody of part ${k + 1}: this part must bring something new`); break; } }
  return { part: { bars, second: second.length < bars.length ? second : [] }, piece, problems };
}
/** Joins the parts, with the signs that the plan calls for where they meet. */
export function assemble(plan: Plan, done: Written[], r: ComposeRequest): RawPiece {
  const bars: RawBar[] = [], first = plan.parts[0]; let now = first;
  plan.parts.forEach((p, i) => {
    const { bars: own, second } = done[i], list = [...own, ...(p.repeat ? second : [])].map((b) => ({ right: b.right, left: b.left, signs: "" })), add = (k: number, s: string) => { list[k].signs = `${list[k].signs} ${s}`.trim(); };
    if (i) { if (p.tonic !== now.tonic || p.mode !== now.mode) add(0, `key=${p.tonic}${p.mode === "minor" ? "m" : ""}`); if (p.beats !== now.beats || p.unit !== now.unit) add(0, `time=${p.beats}/${p.unit}`); if (p.bpm !== now.bpm) add(0, `tempo=${p.bpm}`); else if (slows(done[i - 1]) && r.level >= SIGNS_FROM.pace) { const side = rests(list[0].right) ? "left" : "right"; list[0][side] = `!atempo ${list[0][side].replace(/!atempo/g, "")}`; } }
    if (p.repeat && own.length > 1) { add(0, "|:"); if (second.length) { add(own.length - second.length, "1."); add(own.length, "2."); } add(own.length - 1, ":|"); }
    bars.push(...list); now = p;
  });
  return { title: plan.title, description: plan.description, tonic: first.tonic, mode: first.mode, beats: first.beats, unit: first.unit, bpm: first.bpm, pedal: plan.pedal, bars };
}
/** Whether the pace was left hanging: a slowing down that nobody took back. */
const slows = (w: Written) => { const s = [...w.bars, ...w.second].map((b) => `${b.right} ${b.left}`).join(" "), a = Math.max(s.lastIndexOf("!rit"), s.lastIndexOf("!accel")); return a >= 0 && a > s.lastIndexOf("!atempo"); };

export type Stage = "planning" | "writing" | "checking" | "fixing" | "measuring";
export interface At { n: number; of: number; name: string; /** How many are finished: several are written at once. */ done?: number }
export interface Composed { piece: Piece; analysis: Analysis; data: Uint8Array; tries: number }
/** What is already written of a long piece. It survives a failure, so trying again goes on from there. */
export interface Draft { plan?: Plan; done: (Written | undefined)[] }
type Ask = (retry?: Retry, step?: Step) => Promise<string>; type Measure = (d: Uint8Array) => Promise<Analysis>;
const missed = (got: number, want: number, peak = 0) => want >= IMPOSSIBLE ? `It is not impossible yet: its busiest second has ${peak} keys and at least ${BEYOND} are needed. Use thick gestures in both staves at once (run and trem with chords of three to six notes) and a faster tempo in the wild bars` : `The app measures its difficulty as ${got} of 10 and ${want} was asked for: make it ${got > want ? "easier (slower, fewer notes per second, thinner left hand, smaller leaps)" : "harder (more movement, fuller left hand, wider range)"}`;
const bytes = (p: Piece) => new TextEncoder().encode(p.xml);
/**
 * Asks, checks and measures. What is wrong goes back to the model, twice at most; the
 * usable result nearest to what was asked for is the one that stays.
 */
async function refine<T>(ask: (retry?: Retry) => Promise<string>, read: (answer: string) => Promise<{ value: T | null; tell: string[]; cost: number }>, onTry: (n: number) => void): Promise<{ value: T; tries: number }> {
  let best: { value: T; cost: number; tries: number } | null = null, retry: Retry | undefined;
  for (let n = 1; n <= 3; n++) {
    onTry(n); let answer: string;
    try { answer = await ask(retry); } catch (e) { if (best) break; throw e; } // A good first draft is not lost to a failed retouch.
    const { value, tell, cost } = await read(answer);
    if (value && (!best || cost < best.cost)) best = { value, cost, tries: n };
    if (value && !tell.length) break;
    if (n === 2 && best && best.cost < 5) break;
    retry = { answer: answer.slice(0, 60000), problems: tell.slice(0, 20).map((x) => x.slice(0, 380)) };
  }
  if (!best) throw new Error("compose-unusable");
  return best;
}
export async function compose(r: ComposeRequest, ask: Ask, analyse: Measure, onStage: (s: Stage, at?: At) => void = () => {}, draft: Draft = { done: [] }, together = 4): Promise<Composed> {
  const measured = async (d: Uint8Array) => { const a = await analyse(d); return { ...a, level: beyond(a, r.level) }; };
  if (r.seconds >= LONG) return composeLong(r, ask, measured, onStage, draft, together);
  const { value, tries } = await refine<Omit<Composed, "tries">>((retry) => ask(retry), async (answer) => {
    onStage("checking"); const { piece, problems } = readPiece(answer, r), tell = [...problems]; if (!piece) return { value: null, tell, cost: Infinity };
    onStage("measuring"); const data = bytes(piece), analysis = await measured(data), far = Math.abs(analysis.level - r.level);
    if (far >= (r.level >= IMPOSSIBLE ? 1 : 2)) tell.push(missed(analysis.level, r.level, analysis.peak));
    if (analysis.seconds < r.seconds * 0.5 || analysis.seconds > r.seconds * 2) tell.push(`It lasts ${Math.round(analysis.seconds)} seconds and about ${r.seconds} were asked for`);
    return { value: analysis.notes ? { piece, analysis, data } : null, tell, cost: problems.length + far * 2 };
  }, (n) => onStage(n === 1 ? "writing" : "fixing"));
  return { ...value, tries };
}
async function composeLong(r: ComposeRequest, ask: Ask, analyse: Measure, onStage: (s: Stage, at?: At) => void, draft: Draft, together: number): Promise<Composed> {
  let tries = 0;
  if (!draft.plan) {
    onStage("planning"); const p = await refine<Plan>((retry) => ask(retry, { kind: "plan" }), async (answer) => { const { plan, problems } = readPlan(answer, r); return { value: plan, tell: problems, cost: problems.length }; }, () => {});
    draft.plan = p.value; draft.done = []; tries += p.tries;
  }
  const plan = draft.plan, target = partLevel(r), blank: Written = { bars: [], second: [] }, ready = () => plan.parts.map((_, k) => draft.done[k] ?? blank);
  const write = async (i: number) => {
    const p = plan.parts[i], at = { n: i + 1, of: plan.parts.length, name: p.name }; if (p.exact) { draft.done[i] = draft.done[p.returns - 1]; return; }
    const { value, tries: n } = await refine<Written>((retry) => ask(retry, { kind: "part", plan, index: i, done: ready().slice(0, i).map((d) => d.bars) }), async (answer) => {
      onStage("checking", at); const { part, piece, problems } = readPart(answer, r, plan, i, ready().slice(0, i)), tell = [...problems]; if (!part || !piece) return { value: null, tell, cost: Infinity };
      // An introduction may well be simpler than the rest.
      const got = await analyse(bytes(piece)).catch(() => null), level = got?.level, calm = target >= IMPOSSIBLE ? ["introduction", "contrast", "bridge"] : ["introduction"], far = level === undefined || (calm.includes(p.role) && level < target) ? 0 : Math.abs(level - target); if (far >= (target >= IMPOSSIBLE ? 1 : 2)) tell.push(missed(level!, target, got?.peak));
      return { value: part, tell, cost: problems.length + far * 2 };
    }, (k) => onStage(k === 1 ? "writing" : "fixing", at));
    draft.done[i] = value; tries += n;
  };
  // A part waits only for the music it comes from: the one it brings back, or the main theme. The rest are written at the same time.
  const source = plan.parts.map((p, i) => (p.returns ? p.returns - 1 : plan.parts.findIndex((x, k) => k < i && x.role === "theme"))), running = new Map<number, Promise<void>>(); let failed: { error: unknown } | null = null;
  for (;;) {
    if (!failed) for (const i of plan.parts.keys()) if (running.size < together && !draft.done[i] && !running.has(i) && (source[i] < 0 || draft.done[source[i]])) running.set(i, write(i).catch((error: unknown) => { failed ??= { error }; }).finally(() => running.delete(i)));
    if (!running.size) break;
    await Promise.race(running.values());
  }
  // What the others were writing is kept, for the next try.
  if (failed) throw (failed as { error: unknown }).error;
  onStage("measuring"); const { piece } = build(assemble(plan, ready(), r), alone(r)); if (!piece) throw new Error("compose-unusable");
  const data = bytes(piece); return { piece, data, analysis: await analyse(data), tries };
}
/** A few bars of an open score in the same notation, to ask for a study about them. */
export function passageOf(m: ScoreModel, bars: number[]): string {
  return bars.slice(0, 6).map((b) => {
    const at = m.measures.find((x) => x.written === b); if (!at) return "";
    const end = at.q + (at.beats * 4) / at.unit;
    return (["R", "L"] as const).map((h) => { const by = new Map<number, { n: string[]; d: number }>(); for (const n of m.notes) if (n.hand === h && !n.grace && n.q >= at.q - 0.01 && n.q < end - 0.01) { const k = Math.round(n.q * 100), x = by.get(k) ?? { n: [], d: n.dq }; x.n.push(written(n.midi, m.key >= 0)); by.set(k, x); } return `${h === "R" ? "right" : "left"}: ${[...by].sort((a, c) => a[0] - c[0]).map(([, x]) => `${x.n.join("+")}:${Number(x.d.toFixed(3))}`).join(" ") || "rest"}`; }).join(" | ");
  }).filter(Boolean).join("\n");
}
