/** From what was read on the page to MusicXML. Timing rules follow homr (AGPL-3.0): the tokens say which notes start together, not when. */
import type { Token } from "./vocabulary.ts";
/** Parts of a whole note; divides exactly by every value the recogniser knows. */
const WHOLE = 5765760;
interface Value { ticks: number; type: string; dots: number; actual: number; normal: number; grace: boolean; full: boolean }
const TYPES: Record<number, string> = { 1: "whole", 2: "half", 4: "quarter", 8: "eighth", 16: "16th", 32: "32nd", 64: "64th", 128: "128th" };
export function valueOf(rhythm: string): Value {
  const m = /^(?:note|rest)_(\d+)(G?)(\.*)$/.exec(rhythm); if (!m) return { ticks: WHOLE, type: "whole", dots: 0, actual: 1, normal: 1, grace: false, full: true };
  const n = Number(m[1]), dots = m[3].length; if (m[2]) return { ticks: 0, type: TYPES[n] ?? "eighth", dots: 0, actual: 1, normal: 1, grace: true, full: false }; if (n === 0) return { ticks: WHOLE, type: "whole", dots: 0, actual: 1, normal: 1, grace: false, full: true };
  const base = 2 ** Math.floor(Math.log2(n)); let ticks = WHOLE / base, add = ticks / 2; for (let i = 0; i < dots; i++) { ticks += add; add /= 2; }
  const g = gcd(n, base); return { ticks: Math.round((ticks * base) / n), type: TYPES[base], dots, actual: n / g, normal: base / g, grace: false, full: false };
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
type Chord = Token[];
const timed = (t: Token) => /^(note|rest)_\d+G?\.*$/.test(t.rhythm), bar = (t: Token) => /barline|repeat/.test(t.rhythm), low = (t: Token) => t.position.startsWith("lower");
function chordsOf(tokens: Token[]): Chord[] {
  const out: Chord[] = []; let join = false; for (const t of tokens) { if (t.rhythm === "chord") join = true; else if (join && out.length) { out[out.length - 1].push(t); join = false; } else out.push([t]); }
  // A clef or a bar line joined to a chord of notes stands before or after it.
  return out.flatMap((c) => { const notes = c.filter(timed); if (!notes.length || notes.length === c.length) return [c]; const rest = c.filter((t) => !timed(t)), after = rest.filter(bar), before = rest.filter((t) => !bar(t)); return [...before.map((t) => [t]), notes, ...after.map((t) => [t])]; });
}
interface Placed { t: Token; v: Value; at: number }
interface Bar { notes: Placed[]; marks: { t: Token; at: number }[]; length: number; left: string[]; right: string; endings: { side: "left" | "right"; type: string }[]; newSystem: boolean; rests: number }
const blank = (): Bar => ({ notes: [], marks: [], length: 0, left: [], right: "", endings: [], newSystem: false, rests: 0 });

function barsOf(systems: Token[][]): Bar[] {
  const bars: Bar[] = []; let cur = blank(), now = 0, sounding: number[] = [], free = new Map<string, number>();
  const close = () => { cur.length = cur.notes.reduce((m, n) => Math.max(m, n.v.full ? 0 : n.at + n.v.ticks), 0); bars.push(cur); cur = blank(); now = 0; sounding = []; free = new Map(); };
  const last = () => (cur.notes.length || cur.rests ? cur : bars[bars.length - 1]);
  systems.forEach((tokens, si) => {
    if (si) { if (cur.notes.length) close(); cur.newSystem = true; }
    for (const c of chordsOf(tokens)) {
      const r = c[0].rhythm;
      if (timed(c[0])) {
        const all = c.map((t) => ({ t, v: valueOf(t.rhythm) })), real = all.filter((x) => x.v.ticks > 0);
        // A voice waits for its own last note, unless the other voice of its staff is the one that is free: the two get mixed up.
        const other = (p: string) => (p.endsWith("2") ? p.slice(0, -1) : `${p}2`), ready = (p: string) => { const a = free.get(p) ?? 0, b = free.get(other(p)); return a > now && b !== undefined && b <= now ? b : a; };
        now = Math.max(now, ...real.map((x) => ready(x.t.position))); sounding = sounding.filter((e) => e > now);
        // A short rest and then a longer note in the same staff, read as one chord: the note comes after the rest.
        const wait = new Map<boolean, number>(), placed = all.map((x) => { const rest = x.t.pitch === "_", late = rest ? 0 : wait.get(low(x.t)) ?? 0; if (rest && x.v.ticks) wait.set(low(x.t), x.v.ticks); return { ...x, at: now + (late && late < x.v.ticks ? late : 0) }; });
        cur.notes.push(...placed); if (!real.length) continue;
        for (const x of placed.filter((x) => x.v.ticks > 0).sort((a, b) => b.at + b.v.ticks - a.at - a.v.ticks)) free.set(x.t.position, x.at + x.v.ticks);
        sounding.push(...placed.filter((x) => x.v.ticks > 0).map((x) => x.at + x.v.ticks)); const next = Math.min(...sounding); now = next; sounding = sounding.filter((e) => e > next);
      } else if (/^rest_\d+m$/.test(r)) cur.rests = 1;
      else if (bar(c[0])) {
        const ends = r !== "repeatStart"; if (ends) { const b = last(); if (b) { if (/repeatEnd/.test(r)) b.right = "repeat"; else if (r === "bolddoublebarline" && !b.right) b.right = "final"; else if (r === "doublebarline" && !b.right) b.right = "double"; } }
        if (cur.notes.length || cur.rests) close(); if (/Start$/.test(r)) cur.left.push("repeat");
      } else if (r === "voltaStart") cur.endings.push({ side: "left", type: "start" });
      else if (r === "voltaStop" || r === "voltaDiscontinue") last()?.endings.push({ side: "right", type: r === "voltaStop" ? "stop" : "discontinue" });
      else for (const t of c) cur.marks.push({ t, at: now });
    }
  });
  if (cur.notes.length) close(); return bars;
}
/** The recogniser sees tuplets where there are none: in a bar that comes out short, they are read as plain notes. */
function plainTuplets(systems: Token[][]): Token[][] {
  const usual = median(barsOf(systems).filter((b) => b.notes.length && !b.notes.every((n) => n.v.full)).map((b) => b.length)); if (!usual) return systems;
  return systems.map((tokens) => {
    const parts: Token[][] = [[]]; for (const t of tokens) { parts[parts.length - 1].push(t); if (bar(t)) parts.push([]); }
    return parts.flatMap((p) => { const l = barsOf([p])[0]; if (!l || l.length >= usual || !p.some((t) => timed(t) && valueOf(t.rhythm).actual !== 1)) return p; const flat = p.map((t) => { const m = /^(note|rest)_(\d+)(\.*)$/.exec(t.rhythm); if (!m) return t; const n = Number(m[2]), k = n % 3 === 0 ? (n / 3) * 2 : n % 5 === 0 ? (n / 5) * 4 : n % 7 === 0 ? (n / 7) * 4 : n; return { ...t, rhythm: `${m[1]}_${k}${m[3]}` }; }), next = barsOf([flat])[0]; return next && Math.abs(next.length - usual) < Math.abs(l.length - usual) ? flat : p; });
  });
}
/** Three equal notes that would only fit the bar as a triplet whose 3 is not printed. */
function hiddenTriplets(systems: Token[][]): Token[][] {
  const usual = median(barsOf(systems).map((b) => b.length).filter(Boolean)); if (!usual) return systems; let made = 0;
  const out = systems.map((tokens) => {
    const parts: Token[][] = [[]]; for (const t of tokens) { parts[parts.length - 1].push(t); if (bar(t)) parts.push([]); }
    return parts.flatMap((p) => {
      const l = barsOf([p])[0]; if (!l || l.length <= usual) return p; let best = p, off = l.length - usual;
      for (const pos of ["upper", "lower", "upper2", "lower2"]) for (const v of ["8", "16"]) { const idx = p.flatMap((t, i) => (t.position === pos && t.rhythm === `note_${v}` ? [i] : [])); if (idx.length < 3) continue; const q = p.map((t, i) => (idx.includes(i) ? { ...t, rhythm: `note_${Number(v) * 1.5}` } : t)), b = barsOf([q])[0], d = Math.abs(b.length - usual); if (d < off) { best = q; off = d; } }
      if (best !== p && off === 0) { made++; return best; } return p;
    });
  });
  return made >= 2 ? out : systems;
}
const median = (l: number[]) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 0);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const ALTER: Record<string, number> = { "#": 1, "##": 2, b: -1, bb: -2 }, SIGN: Record<string, string> = { "0": "natural", "1": "sharp", "2": "double-sharp", "-1": "flat", "-2": "flat-flat" }, KINDS = ["whole", "half", "quarter", "eighth", "16th", "32nd", "64th", "128th"];
export interface Read { xml: string; bars: number; notes: number; /** Bars, from 1, whose notes do not add up. */ doubtful: number[]; grand: boolean }
/** `systems` holds the tokens of each system of the piece, one page after another. */
export function toMusicXml(systems: Token[][], title: string, author = ""): Read {
  const bars = barsOf(hiddenTriplets(plainTuplets(systems.filter((s) => s.some(timed))))), grand = bars.some((b) => b.notes.some((n) => low(n.t))), usual = median(bars.filter((b) => b.notes.some((n) => !n.v.full)).map((b) => b.length)) || WHOLE;
  let unit = WHOLE / 4; for (const b of bars) for (const n of b.notes) { if (n.v.ticks) unit = gcd(unit, n.v.ticks); if (n.at) unit = gcd(unit, n.at); } const D = (x: number) => Math.round(x / unit);
  const doubtful: number[] = [], state = { clef: ["", ""], octave: [0, 0], shift: [0, 0], key: 0, time: "", beats: 0 }, ties = new Map<string, Placed>(), tieStart = new Set<Placed>(), tieStop = new Set<Placed>();
  // A slur between two neighbouring notes of the same pitch is a tie.
  { const prev = new Map<string, Placed[]>(); for (const b of bars) { const by = new Map<string, Placed[]>(); for (const n of b.notes) { const k = `${n.t.position}@${n.at}`; if (!n.v.grace && n.t.pitch !== "_") (by.get(k) ?? by.set(k, []).get(k)!).push(n); } for (const group of by.values()) { const pos = group[0].t.position, before = prev.get(pos); if (before) for (const n of group) { const o = before.find((x) => x.t.pitch === n.t.pitch && x.t.lift === n.t.lift); if (o && o.t.slur.includes("slurStart") && n.t.slur.includes("slurStop")) { tieStart.add(o); tieStop.add(n); } } prev.set(pos, group); } } void ties; }
  let volta = 1, voltaAt = -9, count = 0; const slurs = [0, 0], body = bars.map((b, i) => {
    let head = "", inline: { at: number; xml: string }[] = []; const attrs: { key?: number; time?: string; clefs: Map<number, string> } = { clefs: new Map() }, active = new Map<string, number>();
    const nominal = (den: number) => { const run = bars.slice(i).findIndex((x, j) => j > 0 && x.marks.some((m) => m.t.rhythm.startsWith("timeSignature"))), l = median(bars.slice(i, run < 0 ? undefined : i + run).filter((x) => x.length).map((x) => x.length)) || usual; for (const d of [den, den * 2, den * 4]) { const n = (l * d) / WHOLE; if (Number.isInteger(n) && d <= 16) return [n, d]; } return [Math.max(1, Math.round((l * den) / WHOLE)), den]; };
    const later: { at: number; clef: string; staff: number }[] = [];
    for (const m of b.marks) {
      const r = m.t.rhythm, staff = low(m.t) ? 1 : 0;
      if (r.startsWith("clef")) { const c = r.slice(5); if (c === state.clef[staff]) continue; state.clef[staff] = c; if (m.at === 0) attrs.clefs.set(staff, c); else later.push({ at: m.at, clef: c, staff }); }
      else if (r.startsWith("keySignature")) { const k = Number(r.split("_")[1]); if (k !== state.key || !i) { state.key = k; attrs.key = k; } }
      else if (r.startsWith("timeSignature")) { const [n, d] = nominal(Number(r.split("/")[1])), k = `${n}/${d}`; if (k !== state.time) { state.time = k; state.beats = (n * WHOLE) / d; attrs.time = k; } }
      else if (r.startsWith("dynamic_") && !r.endsWith("empty")) { const d = r.slice(8); inline.push({ at: m.at, xml: `<direction placement="below"><direction-type><dynamics><${d}/></dynamics></direction-type><staff>${staff + 1}</staff></direction>` }); }
      else if (r.startsWith("octaveShift")) { const up = r.endsWith("8va") ? 1 : r.endsWith("8vb") ? -1 : 0; if (up === 0 && !state.shift[staff]) continue; if (up && state.shift[staff]) continue; inline.push({ at: m.at, xml: `<direction placement="${(up || state.shift[staff]) > 0 ? "above" : "below"}"><direction-type><octave-shift type="${up ? (up > 0 ? "down" : "up") : "stop"}" size="8"/></direction-type><staff>${staff + 1}</staff></direction>` }); later.push({ at: m.at, clef: `shift${up}`, staff }); }
    }
    if (!state.time) { const [n, d] = nominal(4); state.time = `${n}/${d}`; state.beats = (n * WHOLE) / d; attrs.time = state.time; }
    if (!i) { attrs.key ??= state.key; if (!attrs.clefs.has(0) && !state.clef[0]) attrs.clefs.set(0, (state.clef[0] = "G2")); if (grand && !state.clef[1]) attrs.clefs.set(1, (state.clef[1] = "F4")); }
    const clef = (n: number, c: string) => { const [k, o] = c.split("_"); state.octave[n] = o === "8vb" ? -1 : o === "8va" ? 1 : 0; return `<clef number="${n + 1}"><sign>${k[0]}</sign><line>${k[1]}</line>${o ? `<clef-octave-change>${state.octave[n]}</clef-octave-change>` : ""}</clef>`; };
    if (!i || attrs.key !== undefined || attrs.time || attrs.clefs.size) head = `<attributes>${!i ? `<divisions>${D(WHOLE / 4)}</divisions>` : ""}${attrs.key !== undefined ? `<key><fifths>${attrs.key}</fifths></key>` : ""}${attrs.time ? `<time><beats>${attrs.time.split("/")[0]}</beats><beat-type>${attrs.time.split("/")[1]}</beat-type></time>` : ""}${!i && grand ? "<staves>2</staves>" : ""}${[...attrs.clefs].sort((x, y) => x[0] - y[0]).map(([n, c]) => clef(n, c)).join("")}</attributes>`;
    const full = b.length || state.beats, pickup = i === 0 || Boolean(bars[i - 1]?.right), off = b.notes.some((n) => !n.v.full) && b.length !== state.beats; if (off && !(pickup && b.length < state.beats) && !(b.right && b.length < state.beats) && !(i === bars.length - 1 && b.length < state.beats)) doubtful.push(i + 1);
    // Voices: two of each staff at most fit without crossing; what overlaps moves to the next one.
    const voices = new Map<number, Placed[][]>(), groups = new Map<string, Placed[]>(); for (const n of b.notes) { const k = `${low(n.t) ? 1 : 0}|${n.t.position}|${n.at}|${n.v.ticks}|${n.v.grace ? groups.size : ""}|${n.t.pitch === "_" || n.t.pitch === "." ? "r" : "n"}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(n); }
    for (const g of [...groups.values()].sort((x, y) => x[0].at - y[0].at || Number(y[0].v.grace) - Number(x[0].v.grace))) { const staff = low(g[0].t) ? 1 : 0; let v = staff * 4 + (g[0].t.position.endsWith("2") ? 2 : 1); const end = (l?: Placed[][]) => { const z = l?.[l.length - 1]?.[0]; return z ? z.at + (z.v.full ? full : z.v.ticks) : 0; }; const rest = g[0].t.pitch === "_"; if (end(voices.get(v)) > g[0].at) { const from = staff * 4 + 1; let k = from; while (k < from + 4 && end(voices.get(k)) > g[0].at) k++; if (k === from + 4 || rest) continue; v = k; } (voices.get(v) ?? voices.set(v, []).get(v)!).push(rest ? [g[0]] : g); }
    let out = "", at = 0; const go = (to: number) => { const d = D(to) - D(at); if (d > 0) out += `<forward><duration>${d}</duration></forward>`; else if (d < 0) out += `<backup><duration>${-d}</duration></backup>`; at = to; };
    for (const [v, list] of [...voices].sort((x, y) => x[0] - y[0])) {
      const staff = v > 4 ? 1 : 0, beams = beamsOf(list), tuplets = tupletsOf(list); go(0);
      list.forEach((g, gi) => {
        go(g[0].at); for (const x of inline.filter((x) => x.at <= g[0].at)) out += x.xml; inline = inline.filter((x) => x.at > g[0].at);
        for (const l of later.filter((l) => l.staff === staff && l.at <= g[0].at)) { if (l.clef.startsWith("shift")) state.shift[staff] = Number(l.clef.slice(5)); else out += `<attributes>${clef(staff, l.clef)}</attributes>`; later.splice(later.indexOf(l), 1); }
        const val = g[0].v, dur = val.full ? full : val.ticks;
        g.forEach((n, k) => {
          const rest = n.t.pitch === "_" || n.t.pitch === "."; let pitch = "<rest/>", sign = "";
          if (!rest) { const step = n.t.pitch[0], oct = Number(n.t.pitch[1]) + state.octave[staff] + state.shift[staff], alter = ALTER[n.t.lift] ?? 0, key = `${staff}${step}${oct}`, was = active.get(key) ?? (state.key > 0 ? ("FCGDAEB".indexOf(step) < state.key ? 1 : 0) : "BEADGCF".indexOf(step) < -state.key ? -1 : 0); count++; pitch = `<pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${oct}</octave></pitch>`; if (alter !== was && !tieStop.has(n)) sign = `<accidental>${SIGN[alter]}</accidental>`; active.set(key, alter); }
          else if (val.full) pitch = '<rest measure="yes"/>';
          const marks = k ? [] : n.t.articulation.split("_"), slur = n.t.slur, arts = marks.flatMap((a) => ({ accent: ["accent"], accentStrong: ["strong-accent"], staccato: ["staccato"], staccatissimo: ["staccatissimo"], tenuto: ["tenuto"] })[a] ?? []), orn = marks.flatMap((a) => ({ trill: ["trill-mark"], turn: ["turn"], mordent: ["mordent"] })[a] ?? []); let notation = "";
          if (tieStop.has(n)) notation += '<tied type="stop"/>'; if (tieStart.has(n)) notation += '<tied type="start"/>'; if (!k && tuplets[gi]) notation += tuplets[gi];
          if (!rest && slur.includes("slurStop") && !tieStop.has(n) && slurs[staff] > 0) { notation += `<slur type="stop" number="${staff + 1}"/>`; slurs[staff] = 0; } if (!rest && slur.includes("slurStart") && !tieStart.has(n) && !slurs[staff]) { notation += `<slur type="start" number="${staff + 1}"/>`; slurs[staff] = 1; }
          if (orn.length) notation += `<ornaments>${orn.map((a) => `<${a}/>`).join("")}</ornaments>`; if (arts.length) notation += `<articulations>${arts.map((a) => `<${a}/>`).join("")}</articulations>`; if (marks.includes("fermata")) notation += "<fermata/>"; if (n.t.articulation.includes("arpeggiate")) notation += "<arpeggiate/>";
          out += `<note>${val.grace ? "<grace/>" : ""}${k ? "<chord/>" : ""}${pitch}${val.grace ? "" : `<duration>${D(dur)}</duration>`}${tieStop.has(n) ? '<tie type="stop"/>' : ""}${tieStart.has(n) ? '<tie type="start"/>' : ""}<voice>${v}</voice>${val.full ? "" : `<type>${val.type}</type>${"<dot/>".repeat(val.dots)}`}${sign}${val.actual !== 1 ? `<time-modification><actual-notes>${val.actual}</actual-notes><normal-notes>${val.normal}</normal-notes></time-modification>` : ""}<staff>${staff + 1}</staff>${k ? "" : beams[gi] ?? ""}${notation ? `<notations>${notation}</notations>` : ""}</note>`;
        });
        if (!val.grace) at = g[0].at + dur;
      });
    }
    if (!voices.size) { out += `<note><rest measure="yes"/><duration>${D(state.beats)}</duration><voice>1</voice><staff>1</staff></note>`; at = state.beats; }
    for (const x of inline) out += x.xml; for (const l of later) { if (l.clef.startsWith("shift")) state.shift[l.staff] = Number(l.clef.slice(5)); else out += `<attributes>${clef(l.staff, l.clef)}</attributes>`; }
    const start = b.endings.some((e) => e.side === "left"), stop = b.endings.find((e) => e.side === "right"); if (start) volta = voltaAt === i - 1 ? volta + 1 : 1; if (stop) voltaAt = i;
    const left = b.left.length || start ? `<barline location="left">${b.left.length ? "<bar-style>heavy-light</bar-style>" : ""}${start ? `<ending number="${volta}" type="start"/>` : ""}${b.left.length ? '<repeat direction="forward"/>' : ""}</barline>` : "";
    const right = b.right || stop ? `<barline location="right">${b.right ? `<bar-style>${b.right === "double" ? "light-light" : "light-heavy"}</bar-style>` : ""}${stop ? `<ending number="${volta}" type="${stop.type}"/>` : ""}${b.right === "repeat" ? '<repeat direction="backward"/>' : ""}</barline>` : "";
    return `<measure number="${i + 1}"${i === 0 && b.length < state.beats ? ' implicit="yes"' : ""}>${b.newSystem ? '<print new-system="yes"/>' : ""}${head}${left}${out}${right}</measure>`;
  });
  return { bars: bars.length, notes: count, doubtful, grand, xml: `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><identification>${author ? `<creator type="composer">${esc(author)}</creator>` : ""}<encoding><software>Nodus Harmonia, homr</software></encoding></identification><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${body.join("")}</part></score-partwise>` };
}
/** Beams as printed: the first level comes from the page, the others from the note values. */
function beamsOf(list: Placed[][]): (string | undefined)[] {
  const out: (string | undefined)[] = [], levels = (g: Placed[]) => Math.max(0, KINDS.indexOf(g[0].v.type) - 2); let run: number[] = [];
  const end = () => { if (run.length > 1) run.forEach((i, k) => { let x = ""; for (let l = 1; l <= levels(list[i]); l++) { const a = k > 0 && levels(list[run[k - 1]]) >= l, b = k < run.length - 1 && levels(list[run[k + 1]]) >= l; x += `<beam number="${l}">${a && b ? "continue" : a ? "end" : b ? "begin" : k ? "backward hook" : "forward hook"}</beam>`; } out[i] = x; }); run = []; };
  list.forEach((g, i) => { const s = g.map((n) => /beam(Start|Continue|Stop)/.exec(n.t.slur)?.[1]).find(Boolean); if (!s || !levels(g) || g[0].t.pitch === "_" || g[0].v.grace) { if (g[0].t.pitch !== "_") end(); return; } if (s === "Start") end(); run.push(i); if (s === "Stop") end(); }); end(); return out;
}
function tupletsOf(list: Placed[][]): (string | undefined)[] {
  const out: (string | undefined)[] = []; let from = -1, sum = 0; list.forEach((g, i) => { const v = g[0].v; if (v.actual === 1 || v.grace) { from = -1; sum = 0; return; } if (from < 0) { from = i; sum = 0; } sum += v.ticks; const parts = WHOLE / gcd(WHOLE, sum); if ((parts & (parts - 1)) === 0 && i > from) { out[from] = (out[from] ?? "") + '<tuplet type="start"/>'; out[i] = (out[i] ?? "") + '<tuplet type="stop"/>'; from = -1; } }); return out;
}
