/**
 * Short examples written as text, turned into MusicXML for the same engraver
 * and the same judge as the pieces of the library.
 *
 *   "C4 D4:.5 E4:.5 F4+A4:2 r | G4/3' (C5 B4) !p A4:4"
 *   pitch+pitch : beats /finger ' staccato > accent ^ fermata ( ) slur !dynamic  r rest  ~ tied to the next  | bar line (only for reading)
 *   [Am7] chord symbol above
 *   {tr} {mordent} {turn} ornaments, {B4-D5} grace notes before it; !cresc !dim hairpin up to the next dynamic, !rit !accel !atempo
 */
import { withAccidentals } from "./accidentals.ts";
import { CHORD_BANK } from "./chords.ts";
import { spell } from "./theory.ts";
export interface Ev { midi: number[]; beats: number; finger?: number; staccato?: boolean; accent?: boolean; slurOn?: boolean; slurOff?: boolean; dyn?: string; names?: string[]; tie?: "start" | "stop" | "both"; /** One for each note of a chord. */ fingers?: number[]; /** Chord symbol written above, such as Am7 or C/E. */ harmony?: string;
  fermata?: boolean; orn?: Ornament; /** Small notes played just before. */ grace?: string[]; /** A hairpin opens here, or the one that was open closes. */ hair?: "cresc" | "dim"; hairEnd?: boolean; pace?: Pace }
export type Ornament = "trill" | "mordent" | "turn"; export type Pace = "rit" | "accel" | "atempo";
const ORNAMENTS: Record<string, Ornament> = { tr: "trill", trill: "trill", mordent: "mordent", mor: "mordent", turn: "turn" };
export type ClefName = "G" | "F" | "C1" | "C3" | "C4";
const clefXml = (c: ClefName) => `<sign>${c[0]}</sign><line>${c === "G" ? 2 : c === "F" ? 4 : c[1]}</line>`;
export interface Example { r?: string; l?: string; key?: number; time?: [number, number]; bpm?: number; /** A second voice in the same hand. */ r2?: string; l2?: string; clef?: ClefName; /** The clef of the left hand. */ clefL?: ClefName; pedal?: boolean; title?: string }
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const pitch = (n: string) => { const m = /^([A-G])(##|#|bb|b|n)?(-?\d)$/.exec(n); if (!m) throw new Error(`Note: ${n}`); return 12 * (Number(m[3]) + 1) + PC[m[1]] + ({ "#": 1, "##": 2, b: -1, bb: -2 }[m[2]] ?? 0); };
/** ".33" is a third of a beat. */
const snap = (b: number) => (Math.abs(b * 24 - Math.round(b * 24)) < 0.17 ? Math.round(b * 24) / 24 : b);
export function parse(s: string): Ev[] {
  const out: Ev[] = []; let dyn: string | undefined, hair: Ev["hair"], pace: Pace | undefined, slur = false, held = false, wide = false;
  for (let w of s.split(/\s+/)) {
    if (!w || w === "|") continue;
    if (w === "!cresc" || w === "!dim") { hair = w.slice(1) as Ev["hair"]; continue; }
    if (w === "!rit" || w === "!accel" || w === "!atempo") { pace = w.slice(1) as Pace; continue; }
    if (w[0] === "!") { dyn = w.slice(1); continue; }
    const more = w.endsWith("~"); if (more) w = w.slice(0, -1);
    if (w[0] === "(") { slur = true; w = w.slice(1); }
    const slurOff = w.endsWith(")"); if (slurOff) w = w.slice(0, -1);
    const m = /^([^:/'>^{[]+)((?::[\d.]+|\/\d|'|>|\^|\{[^{}]+\}|\[[^[\]]+\])*)$/.exec(w); if (!m) throw new Error(`Token: ${w}`);
    const names = m[1] === "r" ? [] : m[1].split("+"), tail = m[2].replace(/\[[^[\]]+\]/, ""), harmony = /\[([^[\]]+)\]/.exec(m[2])?.[1], beats = /:([\d.]+)/.exec(tail), finger = /\/(\d)/.exec(tail);
    let orn: Ornament | undefined, grace: string[] | undefined;
    for (const [, x] of m[2].matchAll(/\{([^{}]+)\}/g)) if (ORNAMENTS[x]) orn = ORNAMENTS[x]; else { grace = x.split("-").filter(Boolean); grace.forEach(pitch); }
    const before = out[out.length - 1];
    if (held && before && names.join() === before.names!.join()) { before.beats += beats ? snap(Number(beats[1])) : 1; before.slurOff ||= slurOff; held = more; continue; }
    held = more;
    out.push({ midi: names.map(pitch), names, beats: beats ? snap(Number(beats[1])) : 1, finger: finger ? Number(finger[1]) : undefined, staccato: m[2].includes("'"), accent: m[2].includes(">"), slurOn: slur, slurOff, dyn, ...(harmony ? { harmony } : {}), ...(m[2].includes("^") ? { fermata: true } : {}), ...(orn ? { orn } : {}), ...(grace?.length ? { grace } : {}), ...(hair ? { hair } : {}), ...(wide && (dyn || hair) ? { hairEnd: true } : {}), ...(pace ? { pace } : {}) });
    if (dyn || hair) wide = Boolean(hair);
    dyn = undefined; hair = undefined; pace = undefined; slur = false;
  }
  return out;
}
export const beatsIn = (e: Ev[]) => e.reduce((s, x) => s + x.beats, 0);
const TYPES: [number, string, number][] = [[4, "whole", 0], [3, "half", 1], [2, "half", 0], [1.5, "quarter", 1], [1, "quarter", 0], [0.75, "eighth", 1], [0.5, "eighth", 0], [0.25, "16th", 0], [0.125, "32nd", 0]];
const DIV = 24;
/** Splits at the bar lines, tying what crosses one. */
export function bars(e: Ev[], len: number): Ev[][] {
  const out: Ev[][] = [[]]; let at = 0;
  for (const x of e) {
    let left = x.beats, first = true;
    while (left > 1e-6) {
      const free = len - at, now = Math.min(left, free), more = left - now > 1e-6;
      out[out.length - 1].push({ ...x, beats: now, tie: more ? (first ? "start" : "both") : first ? undefined : "stop", slurOn: first && x.slurOn, slurOff: !more && x.slurOff, dyn: first ? x.dyn : undefined, hair: first ? x.hair : undefined, hairEnd: first && x.hairEnd, pace: first ? x.pace : undefined, orn: first ? x.orn : undefined, grace: first ? x.grace : undefined, fermata: !more && x.fermata, finger: first ? x.finger : undefined, fingers: first ? x.fingers : undefined, harmony: first ? x.harmony : undefined });
      left -= now; at += now; first = false;
      if (len - at < 1e-6) { out.push([]); at = 0; }
    }
  }
  if (!out[out.length - 1].length) out.pop();
  return out;
}
const triplet = (b: number) => Math.abs(b * 3 - Math.round(b * 3)) < 0.02 && Math.abs(b * 4 - Math.round(b * 4)) > 0.02;
function harmonyXml(s: string) {
  const m = /^([A-G])(##|bb|#|b)?([^/]*)(?:\/([A-G])(##|bb|#|b)?)?$/.exec(s); if (!m || !(m[3] in CHORD_BANK)) throw new Error(`Chord: ${s}`); const alter = (a: string | undefined, k: string) => (a ? `<${k}-alter>${a.length * (a[0] === "#" ? 1 : -1)}</${k}-alter>` : "");
  return `<harmony placement="above"><root><root-step>${m[1]}</root-step>${alter(m[2], "root")}</root><kind text="${m[3].replace("69", "6/9")}">${CHORD_BANK[m[3] as keyof typeof CHORD_BANK].xml}</kind>${m[4] ? `<bass><bass-step>${m[4]}</bass-step>${alter(m[5], "bass")}</bass>` : ""}</harmony>`;
}
const PACES: Record<Pace, string> = { rit: "rit.", accel: "accel.", atempo: "a tempo" }, ORN_XML: Record<Ornament, string> = { trill: "trill-mark", mordent: "mordent", turn: "turn" };
const wedge = (type: string, staff: number) => `<direction placement="below"><direction-type><wedge type="${type}" number="${staff}"/></direction-type><staff>${staff}</staff></direction>`;
const pitchXml = (n: string) => { const m = /^([A-G])(##|#|bb|b|n)?(-?\d)$/.exec(n)!, alter = { "#": 1, "##": 2, b: -1, bb: -2 }[m[2]] ?? 0; return `<pitch><step>${m[1]}</step>${alter ? `<alter>${alter}</alter>` : ""}<octave>${m[3]}</octave></pitch>`; };
function notesXml(b: Ev[], staff: number, voice: number, unit: number) {
  let at = 0, xml = "";
  // Quavers are beamed inside their beat.
  const beam = b.map((x) => { const n = triplet(x.beats) ? x.beats * 1.5 : x.beats, pos = at; at += x.beats; return { short: n < 1 && x.midi.length > 0, beat: Math.floor((pos + 1e-6) / (unit === 8 ? 1.5 : 1)) }; });
  // A group of triplets ends on the next beat, whatever the lengths inside it.
  const groups: { start: boolean; stop: boolean }[] = []; let sum = 0;
  b.forEach((x, i) => { if (!triplet(x.beats)) { sum = 0; return; } const start = sum === 0; sum += x.beats; const stop = Math.abs(sum - Math.round(sum)) < 0.02 || !b[i + 1] || !triplet(b[i + 1].beats); groups[i] = { start, stop }; if (stop) sum = 0; });
  b.forEach((x, i) => {
    const tr = triplet(x.beats), nominal = tr ? x.beats * 1.5 : x.beats, ty = TYPES.find((q) => Math.abs(q[0] - nominal) < 0.02);
    if (!ty) throw new Error(`Length ${x.beats}`);
    if (x.harmony) xml += harmonyXml(x.harmony);
    if (x.pace) xml += `<direction placement="above"><direction-type><words font-style="italic">${PACES[x.pace]}</words></direction-type><staff>${staff}</staff></direction>`;
    if (x.hairEnd) xml += wedge("stop", staff);
    if (x.dyn) xml += `<direction placement="below"><direction-type><dynamics><${x.dyn}/></dynamics></direction-type><staff>${staff}</staff></direction>`;
    if (x.hair) xml += wedge(x.hair === "cresc" ? "crescendo" : "diminuendo", staff);
    if (x.midi.length) for (const g of x.grace ?? []) xml += `<note><grace slash="yes"/>${pitchXml(g)}<voice>${voice}</voice><type>eighth</type><staff>${staff}</staff></note>`;
    const same = (j: number) => beam[j]?.short && beam[i].short && beam[j].beat === beam[i].beat, prev = same(i - 1), next = same(i + 1);
    const common = (chord: boolean, j: number) => {
      const marks = [!chord && x.slurOn ? '<slur type="start" number="1"/>' : "", !chord && x.slurOff ? '<slur type="stop" number="1"/>' : "", x.tie === "start" || x.tie === "both" ? '<tied type="start"/>' : "", x.tie === "stop" || x.tie === "both" ? '<tied type="stop"/>' : "",
        !chord && (x.staccato || x.accent) ? `<articulations>${x.staccato ? "<staccato/>" : ""}${x.accent ? "<accent/>" : ""}</articulations>` : "", !chord && x.orn && x.midi.length ? `<ornaments><${ORN_XML[x.orn]}/></ornaments>` : "", !chord && x.fermata ? '<fermata type="upright"/>' : "", j >= 0 && x.fingers?.[j] ? `<technical><fingering placement="${staff === 2 ? "below" : "above"}">${x.fingers[j]}</fingering></technical>` : j === 0 && x.finger ? `<technical><fingering placement="above">${x.finger}</fingering></technical>` : "", !chord && groups[i]?.start ? '<tuplet type="start" bracket="yes"/>' : "", !chord && groups[i]?.stop ? '<tuplet type="stop"/>' : ""].join("");
      return `<duration>${Math.round(x.beats * DIV)}</duration>${x.tie === "stop" || x.tie === "both" ? '<tie type="stop"/>' : ""}${x.tie === "start" || x.tie === "both" ? '<tie type="start"/>' : ""}<voice>${voice}</voice><type>${ty[1]}</type>${ty[2] ? "<dot/>" : ""}${tr ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>" : ""}<staff>${staff}</staff>${!chord && (prev || next) ? `<beam number="1">${prev && next ? "continue" : prev ? "end" : "begin"}</beam>` : ""}${marks ? `<notations>${marks}</notations>` : ""}`;
    };
    if (!x.midi.length) xml += `<note><rest/>${common(false, 1)}</note>`;
    x.names!.forEach((n, j) => { xml += `<note>${j ? "<chord/>" : ""}${pitchXml(n)}${common(j > 0, j)}</note>`; });
  });
  return xml;
}
export function toMusicXml(x: Example): string {
  const [beats, unit] = x.time ?? [4, 4], len = (beats * 4) / unit, R = x.r ? bars(parse(x.r), len) : [], L = x.l ? bars(parse(x.l), len) : [], two = Boolean(x.r && x.l), n = Math.max(R.length, L.length);
  const single = x.clef ?? (x.r ? "G" : "F"), clef = (s: ClefName, k: number) => `<clef${two ? ` number="${k}"` : ""}>${clefXml(s)}</clef>`;
  const R2 = x.r2 ? bars(parse(x.r2), len) : [], L2 = x.l2 ? bars(parse(x.l2), len) : [], back = `<backup><duration>${len * DIV}</duration></backup>`, second = (v: Ev[][], i: number, staff: number) => (v[i] ? back + notesXml(v[i], staff, staff === 2 ? 6 : 2, unit) : "");
  const rest = (staff: number) => `<note><rest measure="yes"/><duration>${len * DIV}</duration><voice>${staff === 2 ? 5 : 1}</voice><staff>${staff}</staff></note>`;
  let body = "";
  for (let i = 0; i < n; i++) {
    const up = two || x.r ? (R[i] ? notesXml(R[i], 1, 1, unit) : rest(1)) : notesXml(L[i], 1, 1, unit);
    body += `<measure number="${i + 1}">${i === 0 ? `<attributes><divisions>${DIV}</divisions><key><fifths>${x.key ?? 0}</fifths></key><time><beats>${beats}</beats><beat-type>${unit}</beat-type></time>${two ? "<staves>2</staves>" + clef(x.clef ?? "G", 1) + clef(x.clefL ?? "F", 2) : clef(single, 1)}</attributes><direction><sound tempo="${x.bpm ?? 80}"/></direction>` : ""}${x.pedal ? '<direction placement="below"><direction-type><pedal type="start" line="no" sign="yes"/></direction-type><staff>1</staff></direction>' : ""}${up}${second(x.r ? R2 : L2, i, 1)}${two ? `${back}${L[i] ? notesXml(L[i], 2, 5, unit) : rest(2)}${second(L2, i, 2)}` : ""}${x.pedal ? '<direction placement="below"><direction-type><pedal type="stop" line="no" sign="yes"/></direction-type><staff>1</staff></direction>' : ""}${i === n - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : ""}</measure>`;
  }
  return withAccidentals(`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`);
}
/** Bars that already have their notes, each with its own length and time signature. */
export interface Bar { r: Ev[]; l: Ev[]; beats: number; unit: number; len: number; signs?: Signs }
/** What changes or is repeated at a bar: a new key (sharps or flats), a new tempo, the dots of a repeat and its two endings. */
export interface Signs { key?: number; bpm?: number; from?: boolean; to?: boolean; /** The ending that starts here, and the one that finishes. */ ending?: 1 | 2; last?: 1 | 2 }
/** Marks the scores whose holds and changes of pace the app plays; in the library they keep the length they were measured with. */
export const PERFORMED = "performance";
export function writeBars(list: Bar[], o: { key: number; bpm: number; title: string; hands: "both" | "R" | "L"; pedal?: boolean; performed?: boolean }): string {
  const two = o.hands === "both", safe = o.title.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!); let time = "", body = "";
  const clef = (g: boolean, k: number) => `<clef${two ? ` number="${k}"` : ""}><sign>${g ? "G" : "F"}</sign><line>${g ? 2 : 4}</line></clef>`;
  const hand = (e: Ev[], staff: number, b: Bar) => (e.some((x) => x.midi.length) ? notesXml(e, staff, staff === 2 ? 5 : 1, b.unit) : `<note><rest measure="yes"/><duration>${b.len * DIV}</duration><voice>${staff === 2 ? 5 : 1}</voice><staff>${staff}</staff></note>`);
  const metronome = (n: number) => `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${n}</per-minute></metronome></direction-type><sound tempo="${n}"/></direction>`, pedal = (type: string) => (o.pedal ? `<direction placement="below"><direction-type><pedal type="${type}" line="no" sign="yes"/></direction-type><staff>${two ? 2 : 1}</staff></direction>` : "");
  list.forEach((b, i) => {
    const s = b.signs ?? {}, end = i === list.length - 1;
    const now = `<time><beats>${b.beats}</beats><beat-type>${b.unit}</beat-type></time>`, short = Math.abs(b.len - (b.beats * 4) / b.unit) > 0.01;
    const attributes = i === 0 ? `<attributes><divisions>${DIV}</divisions><key><fifths>${o.key}</fifths></key>${now}${two ? "<staves>2</staves>" + clef(true, 1) + clef(false, 2) : clef(o.hands === "R", 1)}</attributes>${metronome(o.bpm)}` : `${now !== time || s.key !== undefined ? `<attributes>${s.key === undefined ? "" : `<key><fifths>${s.key}</fifths></key>`}${now !== time ? now : ""}</attributes>` : ""}${s.bpm ? metronome(s.bpm) : ""}`;
    const open = `${s.ending ? `<ending number="${s.ending}" type="start"/>` : ""}${s.from ? '<repeat direction="forward"/>' : ""}`;
    time = now; const up = hand(o.hands === "L" ? b.l : b.r, 1, b), down = two ? `<backup><duration>${b.len * DIV}</duration></backup>${hand(b.l, 2, b)}` : "";
    const shut = `${end || s.to ? "<bar-style>light-heavy</bar-style>" : ""}${s.last ? `<ending number="${s.last}" type="stop"/>` : ""}${s.to ? '<repeat direction="backward"/>' : ""}`;
    body += `<measure number="${i + 1}"${short ? ' implicit="yes"' : ""}>${open ? `<barline location="left">${open}</barline>` : ""}${attributes}${pedal("start")}${up}${down}${pedal("stop")}${shut ? `<barline location="right">${shut}</barline>` : ""}</measure>`;
  });
  return withAccidentals(`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${safe}</work-title></work>${o.performed ? `<identification><creator type="${PERFORMED}">Nodus Harmonia</creator></identification>` : ""}<part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`);
}
const SHARPS = [5, 0, 7, 2, 9, 4, 11], stepIn = (m: number, key: number, d: 1 | -1) => { const n = Math.abs(key), alt = key < 0 ? [...SHARPS].reverse().slice(0, n) : SHARPS.slice(0, n), scale = new Set([0, 2, 4, 5, 7, 9, 11].map((p) => (alt.includes(p) ? (p + (key < 0 ? 11 : 1)) % 12 : p))); let x = m + d; while (!scale.has(((x % 12) + 12) % 12)) x += d; return x; };
/** The same example as sound. */
export function toSound(x: Example) {
  const out: { midi: number[]; at: number; len: number; vel?: number }[] = [], V: Record<string, number> = { pp: 34, p: 48, mp: 62, mf: 76, f: 94, ff: 114 }, beat = 60 / (x.bpm ?? 84), inner = x.r2 ?? x.l2;
  for (const s of [x.r, x.r2, x.l, x.l2]) {
    if (!s) continue; const list = parse(s); let at = 0, vel = (s === x.l || s === x.l2) && x.r ? 58 : inner === s ? 60 : 78, grow = 0;
    for (const [i, e] of list.entries()) {
      if (e.dyn) { vel = V[e.dyn] ?? vel; grow = 0; }
      // A hairpin moves evenly to the next dynamic, or a step and a half when none is written.
      if (e.hair) { let j = i + 1; while (j < list.length && !list[j].dyn) j++; const to = list[j]?.dyn ? V[list[j].dyn!] ?? vel : vel + (e.hair === "cresc" ? 30 : -30); grow = (to - vel) / Math.max(1, j - i); }
      const len = e.staccato ? Math.min(0.3, e.beats / 2) : x.pedal ? e.beats + 0.6 : e.beats, v = Math.round(Math.max(24, Math.min(124, e.accent ? vel + 18 : vel)));
      if (e.midi.length) {
        for (const [g, n] of (e.grace ?? []).entries()) out.push({ midi: [pitch(n)], at: Math.max(0, at - (e.grace!.length - g) * (0.09 / beat)), len: 0.09 / beat, vel: v });
        if (e.orn) { const m = e.midi.at(-1)!, up = stepIn(m, x.key ?? 0, 1), down = stepIn(m, x.key ?? 0, -1), q = 0.095 / beat, run = e.orn === "trill" ? Array.from({ length: Math.max(3, 2 * Math.floor(e.beats / q / 2) - 1) }, (_, k) => (k % 2 ? up : m)) : e.orn === "turn" ? [up, m, down, m] : [m, down, m]; run.forEach((n, k) => out.push({ midi: k ? [n] : [...e.midi.slice(0, -1), n], at: at + k * q, len: k === run.length - 1 ? Math.max(q, len - k * q) : q, vel: v })); }
        else out.push({ midi: e.midi, at, len: e.fermata ? len * 1.6 : len, vel: v });
      }
      at += e.beats; vel += grow;
    }
  }
  return out;
}
const LETTER = "CDEFGAB";
/** Text name of a key, spelled for the staff. */
export const written = (midi: number, sharps?: boolean) => { const s = spell(midi, sharps); return `${LETTER[s.step % 7]}${s.acc > 0 ? "#" : s.acc < 0 ? "b" : ""}${Math.floor(s.step / 7)}`; };
