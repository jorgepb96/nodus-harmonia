/** Writes the left hand of the easy versions, and the plainer tune of level 1. */
import { bars, beatsIn, parse, pitch, type Ev, type Example } from "../../src/music/notation.ts";
import type { Easy } from "./easy.ts";
const NOTE = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"], SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const name = (m: number, sharps: boolean) => `${(sharps ? SHARP : NOTE)[m % 12]}${Math.floor(m / 12) - 1}`;
export const lengthOf = (x: Easy) => (x.time[0] * 4) / x.time[1];
interface Chord { root: number; third: number; fifth: number; low: number; sharps: boolean }
function chord(s: string): Chord | null {
  if (s === "-") return null;
  const m = /^([A-G][#b]?)(m?)(7?)(?:\^([A-G][#b]?))?$/.exec(s); if (!m) throw new Error(`Chord: ${s}`);
  // The bass stays between G2 and F#3: the hand hardly leaves its place.
  const seat = (n: string) => { let p = pitch(`${n}3`); while (p > 54) p -= 12; while (p < 43) p += 12; return p; }, root = seat(m[1]);
  return { root, third: root + (m[2] ? 3 : 4), fifth: root + 7, low: m[4] ? seat(m[4]) : root, sharps: !m[1].includes("b") && !["D", "G", "C", "F"].includes(m[1] + m[2]) || ["D", "E", "A", "B"].includes(m[1]) && !m[2] };
}
/** Level 1: one held note, always of the chord and always the nearest one, inside the five keys from C3 to G3. */
function still(x: Easy): string {
  let last = 48;
  return x.chords.split(/\s+/).map((bar) => { const parts = bar.split("/"), each = lengthOf(x) / parts.length; return parts.map((s) => {
    const c = chord(s); if (!c) return `r:${each}`;
    const all = [c.root, c.third, c.fifth].flatMap((m) => [m - 12, m, m + 12]).filter((m) => m >= 48 && m <= 55).sort((a, b) => Math.abs(a - last) - Math.abs(b - last) || Number(b % 12 === c.root % 12) - Number(a % 12 === c.root % 12));
    last = all[0]; return `${name(last, c.sharps)}:${each}`;
  }).join(" "); }).join(" | ");
}
/** The left hand. Whatever would run into the tune gives way to a held note. */
export function left(x: Easy, level: 1 | 2, tune: Ev[][]): string {
  const len = lengthOf(x), n = (m: number, c: Chord) => name(m, c.sharps), six = x.time[1] === 8;
  return x.chords.split(/\s+/).map((bar, i) => {
    const parts = bar.split("/"), each = len / parts.length, low = Math.min(99, ...(tune[i] ?? []).flatMap((e) => e.midi));
    return parts.map((s) => {
      const c = chord(s); if (!c) return `r:${each}`;
      const free = low > c.fifth, style = level === 1 || !free ? "hold" : x.style, b = n(c.low, c), t = n(c.third, c), f = n(c.fifth, c);
      if (style === "hold") return `${b}:${each}`;
      if (style === "waltz") return six ? `${b}:1.5 ${t}+${f}:1.5` : `${b} ${t}+${f}:2`;
      if (style === "broken") return six ? (each === 1.5 ? `${b} ${f}:.5` : `${b}:1.5 ${f}:1.5`) : `${b} ${f} ${t} ${f}`;
      if (style === "march") return each === 4 ? `${b} ${t}+${f} ${b} ${t}+${f}` : `${b} ${t}+${f}`;
      return each > 1 ? `${b}:${each / 2} ${f}:${each / 2}` : `${b}`;
    }).join(" ");
  }).join(" | ");
}
/** Level 1: nothing shorter than half a beat; triplets and quick turns keep the note that falls on the beat. */
export function plain(e: Ev[]): string {
  const out: { t: string; b: number; f?: number }[] = []; let at = 0, end = 0;
  for (const x of e) {
    const half = Math.abs(at * 2 - Math.round(at * 2)) < 0.01, b = x.beats, fits = half && at >= end - 0.01;
    if (fits) { const keep = Math.max(0.5, Math.round(b * 2) / 2 >= b - 0.01 ? Math.round(b * 2) / 2 : Math.floor(b * 2) / 2); out.push({ t: x.midi.length ? x.names!.join("+") : "r", b: keep, f: x.finger }); end = at + keep; }
    at += b;
    if (at > end + 0.01) { const last = out[out.length - 1]; const add = Math.floor((at - end) * 2 + 0.01) / 2; if (last && add) { last.b += add; end += add; } }
  }
  return out.map((o) => `${o.t}${o.f ? `/${o.f}` : ""}:${o.b}`).join(" ");
}
const LENGTHS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
/** A length with no note of its own ends in a rest. */
const writable = (s: string) => s.split(/\s+/).map((w) => {
  const m = /^([^:|]+):([\d.]+)$/.exec(w); if (!m || LENGTHS.includes(Number(m[2])) || /\.(33|16)/.test(m[2])) return w;
  let left = Number(m[2]), out = "", first = true;
  while (left > 0.01) { const b = LENGTHS.find((l) => l <= left + 0.01)!; out += `${first ? m[1] : "r"}:${b} `; left -= b; first = false; }
  return out.trim();
}).join(" ");
export interface Made { id: string; work: string; own: "song" | "very" | "easy"; title: string; example: Example }
export function make(x: Easy): Made[] {
  const len = lengthOf(x), build = (level: 1 | 2): Made => {
    const quick = parse(x.r).some((e) => e.midi.length && e.beats < 0.45 || Math.abs((e.beats * 4) % 2 - 1) < 0.01), r = writable(level === 2 || x.song ? x.r : x.r1 ?? (quick ? bars(parse(x.r), len).map(plain).join(" | ") : x.r));
    const tune = bars(parse(r), len), l = x.l1 ?? (level === 1 && !x.song ? still(x) : left(x, level, tune));
    for (const [k, h] of [["r", r], ["l", l]] as const) {
      h.split("|").forEach((b, i) => { const n = beatsIn(parse(b)); if (Math.abs(n - len) > 0.02) throw new Error(`${x.slug} ${k}, bar ${i + 1}: ${n} beats of ${len}`); });
      if (h.split("|").length !== r.split("|").length) throw new Error(`${x.slug} ${k}: ${h.split("|").length} bars, the tune has ${r.split("|").length}`);
    }
    return { id: `nh-${x.slug}${x.song ? "" : `-${level}`}`, work: x.work, own: x.song ? "song" : level === 1 ? "very" : "easy", title: x.en, example: { r, l, key: x.key ?? 0, time: x.time, bpm: level === 1 && !x.song ? x.slow ?? Math.round(x.bpm * 0.85) : x.bpm, title: x.en } };
  };
  // A shorter tune for level 1 takes the last chords of level 2.
  return x.song ? [build(1)] : [x.r1 && x.r1.split("|").length !== x.r.split("|").length ? shorter(x) : build(1), build(2)];
  function shorter(y: Easy) { const all = y.chords.split(/\s+/), n = y.r1!.split("|").length; return make({ ...y, r: y.r1!, chords: all.slice(all.length - n).join(" "), bpm: y.slow ?? Math.round(y.bpm * 0.85), slow: undefined, r1: y.r1 })[0]; }
}
