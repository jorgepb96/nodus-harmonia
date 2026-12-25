/**
 * Fits a score to a keyboard with fewer keys. What falls outside moves by whole octaves to where the
 * hand can play it, as an arranger would: a run goes up or down in one piece, and in a chord or an octave
 * only the note that is missing moves, or is left out when it is already there. The key, the rhythm and the
 * notes that do fit stay as they were written.
 */
import type { Hand, ScoreModel, ScoreNote } from "./model.ts";

/** Lowest and highest key of each size, on the pianos and keyboards that are sold today. */
export const PIANOS = { 49: [36, 84], 61: [36, 96], 73: [28, 100], 76: [28, 103], 88: [21, 108] } as const;
export type PianoKeys = keyof typeof PIANOS;
export const PIANO_SIZES = [88, 76, 73, 61, 49] as const satisfies readonly PianoKeys[];
/** The keys there are; the whole piano while the player has not said. */
export const keysOf = (piano: PianoKeys | 0): readonly [number, number] => PIANOS[piano || 88];
export const fitsIn = (v: { low: number; high: number }, piano: PianoKeys | 0) => v.low >= keysOf(piano)[0] && v.high <= keysOf(piano)[1];

/** The keys a score has to fit in for this player, or null to leave it as it is. */
export const rangeFor = (s: { piano: PianoKeys | 0; asWritten: readonly string[] }, id: string) => (s.piano && s.piano !== 88 && !s.asWritten.includes(id) ? PIANOS[s.piano] : null);

type Range = readonly [number, number];
/** The octave nearest to where it was. */
const fold = (midi: number, [low, high]: Range) => (midi < low ? Math.ceil((low - midi) / 12) : midi > high ? -Math.ceil((midi - high) / 12) : 0);
/** How many octaves each note moves, by its id. */
export function octaves(model: ScoreModel, range: Range): Map<string, number> {
  const out = new Map<string, number>(), seen = new Set<string>(), [low, high] = range, outside = (n: ScoreNote) => n.midi < low || n.midi > high;
  const notes = model.notes.filter((n) => !seen.has(n.id) && seen.add(n.id)), at = (n: ScoreNote) => n.midi + 12 * (out.get(n.id) ?? 0);
  const move = (g: ScoreNote[], k: number) => { if (k) for (const n of g) out.set(n.id, k); };
  // The whole group moves if all of it fits there and the hands do not cross. Meeting on the same keys is fine: what was doubled in octaves becomes one line.
  const together = (g: ScoreNote[], other: ScoreNote[]) => {
    const min = Math.min(...g.map((n) => n.midi)), max = Math.max(...g.map((n) => n.midi)), k = min < low ? fold(min, range) : fold(max, range);
    if (min + 12 * k < low || max + 12 * k > high) return false;
    const from = Math.min(...g.map((n) => n.q)), to = Math.max(...g.map((n) => n.q + n.dq)), near = other.filter((n) => n.q < to - 0.01 && n.q + n.dq > from + 0.01);
    const crossed = (d: number) => g.some((n) => near.some((x) => x.q < n.q + n.dq - 0.01 && x.q + x.dq > n.q + 0.01 && (g[0].hand === "L" ? n.midi + d > at(x) : n.midi + d < at(x))));
    if (crossed(12 * k) && !crossed(0)) return false;
    move(g, k); return true;
  };
  for (const hand of ["R", "L"] as Hand[]) {
    const mine = notes.filter((n) => n.hand === hand), other = notes.filter((n) => n.hand !== hand); if (!mine.some(outside)) continue;
    // A hand that spends much of the piece out there moves as a whole, and keeps its shape.
    if (mine.filter(outside).length > mine.length * 0.25 && together(mine, other)) continue;
    const bars = new Map<number, ScoreNote[]>(); for (const n of mine) { const b = bars.get(n.m); if (b) b.push(n); else bars.set(n.m, [n]); }
    const nearOf = new Map<number, ScoreNote[]>(); for (const n of other) { const b = nearOf.get(n.m); if (b) b.push(n); else nearOf.set(n.m, [n]); }
    for (const [m, bar] of bars) {
      if (!bar.some(outside)) continue;
      const strikes: ScoreNote[][] = []; for (const n of bar.sort((a, b) => a.q - b.q)) { const s = strikes.at(-1); if (s && n.q - s[0].q < 0.02) s.push(n); else strikes.push([n]); }
      const beside = [...(nearOf.get(m - 1) ?? []), ...(nearOf.get(m) ?? [])], unit = 4 / (model.measures[m]?.unit ?? 4), beat = (n: ScoreNote) => Math.floor((n.q - model.measures[m].q) / unit + 0.02);
      const runs: ScoreNote[][] = [];
      for (const s of strikes) {
        const r = runs.at(-1), p = r?.at(-1);
        if (s.length > 1) { for (const n of s) move([n], fold(n.midi, range)); runs.push([]); }
        else if (r && p && Math.abs(p.midi - s[0].midi) <= 9 && s[0].q - p.q - p.dq < 0.3) r.push(s[0]);
        else runs.push([s[0]]);
      }
      for (const r of runs) {
        if (!r.some(outside) || together(r, beside)) continue;
        const parts: ScoreNote[][] = []; for (const n of r) { const p = parts.at(-1); if (p && beat(p[0]) === beat(n)) p.push(n); else parts.push([n]); }
        for (const p of parts) if (p.some(outside) && !together(p, beside)) for (const n of p) move([n], fold(n.midi, range));
      }
    }
  }
  return out;
}

const attr = (tag: string, name: string) => new RegExp(`\\s${name.replace(".", "\\.")}="([^"]*)"`).exec(tag)?.[1];
const SIGN: Record<string, number> = { n: 0, s: 1, f: -1, ss: 2, x: 2, ff: -2, ns: 1, nf: -1, xs: 3, sx: 3, ts: 3, tf: -3 }, NAME: Record<number, string> = { 0: "n", 1: "s", [-1]: "f", 2: "x", [-2]: "ff", 3: "ts", [-3]: "tf" };
const inKey = (step: string, k: number) => (k > 0 && "fcgdaeb".indexOf(step) < k ? 1 : k < 0 && "beadgcf".indexOf(step) < -k ? -1 : 0);
interface Written { id: string; text: string; from: number; to: number; staff: number; chord: number; layers: Set<number>; bar: number; key: number }
/** The score with every note inside `range`, or null when it already was. */
export function fitScore(mei: string, model: ScoreModel, range: Range): string | null {
  if (!model.notes.some((n) => n.midi < range[0] || n.midi > range[1])) return null;
  const moved = octaves(model, range), tiedTo = new Map<string, string>(); for (const m of mei.matchAll(/<tie\b[^>]*>/g)) { const a = attr(m[0], "startid")?.slice(1), b = attr(m[0], "endid")?.slice(1); if (a && b) tiedTo.set(b, a); }
  const head = (id: string) => { for (let k = 0; k < 500; k++) { const p = tiedTo.get(id); if (!p) break; id = p; } return id; }, when = new Map<string, number>(); for (const n of model.notes) if (!when.has(n.id)) when.set(n.id, n.q);
  // A tied note goes wherever the one that was struck goes.
  const by = (id: string) => { return moved.get(head(id)) ?? 0; };
  // Where every note is written.
  const all: Written[] = [], tags: { from: number; to: number; text: string; at: string; layers: Set<number> }[] = []; let bar = 0, staff = 0, chord = 0, inside = 0, chordStaff = 0, key = 0, layers = new Set<number>();
  for (const m of mei.matchAll(/<(\/?)(measure|staff|layer|chord|keySig|note)\b([^>]*?)(\/?)>/g)) {
    const [whole, close, name, tag, empty] = m;
    if (name === "keySig" && !close) { const s = attr(tag, "sig"); if (s) key = s === "0" ? 0 : Number.parseInt(s, 10) * (s.endsWith("f") ? -1 : 1); }
    else if (name === "measure" && !close) bar++;
    else if (name === "staff" && !close) { staff = Number(attr(tag, "n")); layers = new Set(); }
    else if (name === "layer" && !close) layers.add(layers.size);
    else if (name === "chord") { if (close || empty) inside = 0; else { inside = ++chord; chordStaff = Number(attr(tag, "staff")) || 0; tags.push({ from: m.index, to: m.index + whole.length, text: whole, at: `${bar}/${chordStaff || staff}`, layers }); } }
    else if (name === "note" && !close) { const from = m.index, to = empty ? from + whole.length : mei.indexOf("</note>", from) + 7; all.push({ id: attr(tag, "xml:id") ?? "", text: mei.slice(from, to), from, to, staff: Number(attr(tag, "staff")) || (inside && chordStaff) || staff, chord: inside, layers, bar, key }); }
  }
  const shift = (t: string, k: number) => t.replace(/(<note\b[^>]*>)/, (tag) => tag.replace(/\soct(\.ges)?="(-?\d+)"/g, (_, g: string | undefined, o: string) => ` oct${g ?? ""}="${Number(o) + k}"`));
  const alter = (t: string) => { const a = /<accid\b[^>]*>/.exec(t)?.[0] ?? "", n = /<note\b[^>]*>/.exec(t)![0]; return SIGN[attr(a, "accid.ges") ?? attr(a, "accid") ?? attr(n, "accid.ges") ?? attr(n, "accid") ?? "n"] ?? 0; };
  const line = (t: string) => { const n = /<note\b[^>]*>/.exec(t)![0]; return `${attr(n, "pname")}${attr(n, "oct")}`; }, sound = (t: string) => { const n = /<note\b[^>]*>/.exec(t)![0]; return `${attr(n, "pname")}${attr(n, "oct.ges") ?? attr(n, "oct")}/${alter(t)}`; };
  // Where two voices strike the same key only one of them is played, but both are written: the other goes along with it.
  const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, went = new Map<string, number>(), known = (n: Written) => when.has(n.id) || when.has(head(n.id));
  for (const n of all) if (known(n) && by(n.id)) went.set(`${n.bar}/${sound(n.text)}`, by(n.id));
  for (const n of all) if (!known(n)) { const t = /<note\b[^>]*>/.exec(n.text)![0], midi = 12 * (Number(attr(t, "oct.ges") ?? attr(t, "oct")) + 1) + STEP[attr(t, "pname") ?? ""] + alter(n.text); if (midi < range[0] || midi > range[1]) moved.set(n.id, went.get(`${n.bar}/${sound(n.text)}`) ?? fold(midi, range)); }
  const touched = new Set<string>(), gone = new Map<string, string>(), chords = new Map<number, Written[]>();
  for (const n of all) { const k = by(n.id); if (k) { n.text = shift(n.text, k); touched.add(`${n.bar}/${n.staff}`); } if (n.chord) { const c = chords.get(n.chord); if (c) c.push(n); else chords.set(n.chord, [n]); } }
  // The same key twice in a chord is one key.
  for (const c of chords.values()) if (c.some((n) => by(n.id))) { const kept = new Map<string, Written>(); for (const n of [...c].sort((a, b) => Math.abs(by(a.id)) - Math.abs(by(b.id)))) { const s = sound(n.text), other = kept.get(s); if (other) { gone.set(n.id, other.id); n.text = ""; } else kept.set(s, n); } }
  // A sign belongs to its line: what moved to another may need its own, and so may what comes after it there.
  const groups = new Map<string, Written[]>(); for (const n of all) if (n.text && touched.has(`${n.bar}/${n.staff}`)) { const k = `${n.bar}/${n.staff}`, g = groups.get(k); if (g) g.push(n); else groups.set(k, [n]); }
  for (const g of groups.values()) {
    const now = new Map<string, number>(), order = g.map((n, i) => ({ n, i, q: when.get(n.id) })).filter((x) => x.q !== undefined && !tiedTo.has(x.n.id)).sort((a, b) => a.q! - b.q! || a.i - b.i);
    for (const { n } of order) {
      const l = line(n.text), a = alter(n.text), drawn = /<accid\b[^>]*\saccid="/.test(n.text), tag = /<note\b[^>]*>/.exec(n.text)![0];
      if (!drawn && a !== (now.get(l) ?? inKey(l[0], n.key))) {
        const sign = `<accid accid="${NAME[a]}" />`, open = tag.replace(/\s*\/?>$/, "").replace(/\saccid\.ges="[^"]*"/, "");
        n.text = tag.endsWith("/>") ? `${open}>${sign}</note>` : `${open}>${sign}${n.text.slice(tag.length).replace(/<accid\b[^>]*\/>/, "")}`;
      }
      now.set(l, a);
    }
    // Stems turn to the side that suits where the notes are now, when the staff has only one voice.
    if (g[0].layers.size === 1) for (const n of g) n.text = n.text.replace(/(<note\b[^>]*?)\sstem\.dir="\w+"/, "$1");
  }
  for (const c of tags) if (touched.has(c.at) && c.layers.size === 1) c.text = c.text.replace(/\sstem\.dir="\w+"/, "");
  let out = "", p = 0; for (const n of [...all, ...tags].sort((a, b) => a.from - b.from)) { out += mei.slice(p, n.from) + n.text; p = n.to; } out += mei.slice(p);
  // What pointed to a note that was left out points to the one that stays in its place. A tie that no longer joins the same key goes.
  const ties = new Set<string>(), place = new Map(all.filter((n) => n.text).map((n) => [n.id, sound(n.text).split("/")[0]])), was = new Map(all.map((n) => [n.id, by(n.id)]));
  return out.replace(/<fing\b[^>]*\sstartid="#([^"]+)"[^>]*>[\s\S]*?<\/fing>/g, (x, id: string) => (gone.has(id) ? "" : x)).replace(/<(\w+)\b[^>]*\s(?:startid|endid|plist)="#[^>]*>/g, (x, name: string) => {
    const y = x.replace(/#([\w-]+)/g, (r, id: string) => (gone.has(id) ? `#${gone.get(id)}` : r)); if (name !== "tie") return y;
    const k = `${attr(y, "startid")} ${attr(y, "endid")}`; const a = attr(y, "startid")?.slice(1) ?? "", b = attr(y, "endid")?.slice(1) ?? ""; if (ties.has(k) || (place.has(a) && place.has(b) && place.get(a) !== place.get(b) && was.get(a) !== was.get(b))) return ""; ties.add(k); return y;
  });
}
