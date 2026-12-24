/**
 * Turns a MIDI file into a score. A MIDI file only knows when keys go down, so
 * the page is an approximation: onsets go to the nearest sixteenth or triplet
 * eighth, and each hand is written as chords in one voice.
 */
import { withAccidentals } from "./accidentals.ts";
import { spell } from "./theory.ts";
interface Raw { tick: number; end: number; midi: number; vel: number; track: number; channel: number }
export interface MidiSong { division: number; notes: Raw[]; tempo: { tick: number; bpm: number }[]; meter: { tick: number; beats: number; unit: number }[]; key: number; title: string }
export function readMidi(b: Uint8Array): MidiSong {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (p: number) => String.fromCharCode(...b.subarray(p, p + 4));
  if (b.length < 14 || tag(0) !== "MThd") throw new Error("midi");
  const tracks = v.getUint16(10), division = v.getUint16(12); let p = 8 + v.getUint32(4);
  if (division & 0x8000 || !division) throw new Error("midi");
  const song: MidiSong = { division, notes: [], tempo: [], meter: [], key: 0, title: "" };
  for (let t = 0; t < tracks && p + 8 <= b.length; t++) {
    const len = v.getUint32(p + 4), end = Math.min(b.length, p + 8 + len);
    if (tag(p) !== "MTrk") { p = end; continue; }
    p += 8; let tick = 0, status = 0; const open = new Map<number, Raw[]>();
    const vlq = () => { let x = 0; for (let i = 0; i < 4; i++) { const c = b[p++]; x = (x << 7) | (c & 0x7f); if (!(c & 0x80)) break; } return x; };
    while (p < end) {
      tick += vlq(); if (b[p] & 0x80) status = b[p++];
      if (status === 0xff) {
        const type = b[p++], n = vlq(), d = b.subarray(p, p + n); p += n;
        if (type === 0x51 && n === 3) song.tempo.push({ tick, bpm: 6e7 / ((d[0] << 16) | (d[1] << 8) | d[2]) });
        else if (type === 0x58 && n >= 2) song.meter.push({ tick, beats: d[0] || 4, unit: 2 ** d[1] });
        else if (type === 0x59 && n >= 1 && !song.key) song.key = (d[0] << 24) >> 24;
        else if (type === 0x03 && !song.title) song.title = new TextDecoder().decode(d).replace(/[\u0000-\u001f]/g, "").trim();
        else if (type === 0x2f) break;
        status = 0;
      } else if (status === 0xf0 || status === 0xf7) { p += vlq(); status = 0; }
      else {
        const kind = status & 0xf0, ch = status & 15, a = b[p++], c = kind === 0xc0 || kind === 0xd0 ? 0 : b[p++];
        if (!kind) throw new Error("midi");
        if (ch === 9) continue; // Percussion has no place on a piano.
        const k = ch * 128 + a;
        if (kind === 0x90 && c > 0) { const n = { tick, end: -1, midi: a, vel: c, track: t, channel: ch }; song.notes.push(n); open.set(k, [...(open.get(k) ?? []), n]); }
        else if (kind === 0x80 || kind === 0x90) { const n = open.get(k)?.shift(); if (n) n.end = tick; }
      }
    }
    for (const l of open.values()) for (const n of l) n.end = Math.max(n.tick + 1, tick);
    p = end;
  }
  song.notes = song.notes.filter((n) => n.midi >= 21 && n.midi <= 108).sort((x, y) => x.tick - y.tick || x.midi - y.midi);
  if (!song.notes.length) throw new Error("midi-empty");
  return song;
}
const G = 12; // Slots per quarter note: sixteenths are 3, triplet eighths 4.
const TYPE: Record<number, [string, number, boolean]> = { 48: ["whole", 0, false], 36: ["half", 1, false], 24: ["half", 0, false], 18: ["quarter", 1, false], 12: ["quarter", 0, false], 9: ["eighth", 1, false], 6: ["eighth", 0, false], 3: ["16th", 0, false], 8: ["quarter", 0, true], 4: ["eighth", 0, true], 2: ["16th", 0, true], 1: ["32nd", 0, true] };
const SIZES = Object.keys(TYPE).map(Number).sort((a, b) => b - a);
interface Slot { at: number; len: number; midi: number[]; vel: number }
function hands(s: MidiSong): [Raw[], Raw[]] {
  const by = new Map<number, Raw[]>(); for (const n of s.notes) { const k = n.track * 16 + n.channel; by.set(k, [...(by.get(k) ?? []), n]); }
  const parts = [...by.values()].filter((x) => x.length > 3), mean = (x: Raw[]) => x.reduce((q, n) => q + n.midi, 0) / x.length;
  if (parts.length === 2 && Math.abs(mean(parts[0]) - mean(parts[1])) > 4) { const [a, b] = parts.sort((x, y) => mean(y) - mean(x)), rest = s.notes.filter((n) => !a.includes(n) && !b.includes(n)); return [[...a, ...rest.filter((n) => n.midi >= 60)], [...b, ...rest.filter((n) => n.midi < 60)]]; }
  // One track for everything: the split follows the music, within what each hand can reach.
  const R: Raw[] = [], L: Raw[] = []; let cut = 60, i = 0;
  while (i < s.notes.length) {
    let j = i; while (j < s.notes.length && s.notes[j].tick - s.notes[i].tick < s.division / 12) j++;
    const c = s.notes.slice(i, j).sort((x, y) => x.midi - y.midi), lo = c[0].midi, hi = c[c.length - 1].midi;
    if (hi - lo > 12) { let gap = 0, at = cut; for (let k = 1; k < c.length; k++) { const g = c[k].midi - c[k - 1].midi - Math.abs((c[k].midi + c[k - 1].midi) / 2 - cut) * 0.3; if (g > gap) { gap = g; at = (c[k].midi + c[k - 1].midi) / 2; } } cut = Math.max(50, Math.min(70, cut * 0.5 + at * 0.5)); for (const n of c) (n.midi > at ? R : L).push(n); }
    else for (const n of c) ((lo + hi) / 2 >= cut - 1 ? R : L).push(n);
    i = j;
  }
  return [R, L];
}
/** Each beat takes the grid that fits it better. */
function quantise(notes: Raw[], div: number): Slot[] {
  const beats = new Map<number, Raw[]>(); for (const n of notes) { const k = Math.floor(n.tick / div + 0.06); beats.set(k, [...(beats.get(k) ?? []), n]); }
  const err = (l: Raw[], step: number) => l.reduce((s, n) => { const x = (n.tick / div) * G; return s + Math.abs(x - Math.round(x / step) * step); }, 0), slots = new Map<number, Slot>();
  for (const l of beats.values()) {
    const step = err(l, 4) < err(l, 3) * 0.55 - 0.01 ? 4 : 3;
    for (const n of l) { const at = Math.max(0, Math.round(((n.tick / div) * G) / step) * step), len = Math.max(step, Math.round((((n.end - n.tick) / div) * G) / step) * step), s = slots.get(at); if (s) { if (!s.midi.includes(n.midi)) s.midi.push(n.midi); s.len = Math.max(s.len, len); s.vel = Math.max(s.vel, n.vel); } else slots.set(at, { at, len, midi: [n.midi], vel: n.vel }); }
  }
  const out = [...slots.values()].sort((a, b) => a.at - b.at);
  out.forEach((s, i) => { const gap = out[i + 1] ? out[i + 1].at - s.at : s.len; s.len = s.len > gap || s.len >= gap * 0.7 ? gap : s.len; s.midi.sort((a, b) => a - b); });
  return out;
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function midiToMusicXml(b: Uint8Array, name = ""): { xml: string; title: string } {
  const s = readMidi(b), [r, l] = hands(s), first = s.meter[0] ?? { beats: 4, unit: 4, tick: 0 }, title = s.title || name, sides = [quantise(r, s.division), quantise(l, s.division)];
  const meters = (s.meter.length ? s.meter : [first]).map((m) => ({ at: Math.round((m.tick / s.division) * G), ...m })), end = Math.max(...sides.flat().map((x) => x.at + x.len), G);
  const measures: { at: number; len: number; beats: number; unit: number; fresh: boolean }[] = [];
  for (let at = 0, k = 0; at < end && measures.length < 3000; ) { while (k + 1 < meters.length && meters[k + 1].at <= at) k++; const m = at < meters[0].at ? first : meters[k], len = (m.beats * 4 * G) / m.unit, p = measures.at(-1); measures.push({ at, len, beats: m.beats, unit: m.unit, fresh: !p || p.beats !== m.beats || p.unit !== m.unit }); at += len; }
  const piece = (x: Slot | null, len: number, staff: number, tie: [boolean, boolean]) => {
    let left = len, xml = ""; const parts: number[] = []; while (left > 0) { const z = SIZES.find((q) => q <= left) ?? 1; parts.push(z); left -= z; }
    parts.forEach((z, i) => {
      const [type, dots, tr] = TYPE[z], tail = `<duration>${z}</duration>`, end = `<voice>${staff === 1 ? 1 : 5}</voice><type>${type}</type>${"<dot/>".repeat(dots)}${tr ? "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>" : ""}<staff>${staff}</staff>`;
      if (!x) { xml += `<note><rest/>${tail}${end}</note>`; return; }
      const stop = i > 0 || tie[0], start = i < parts.length - 1 || tie[1];
      x.midi.forEach((m, c) => { const sp = spell(m, s.key ? s.key > 0 : undefined); xml += `<note>${c ? "<chord/>" : ""}<pitch><step>${"CDEFGAB"[sp.step % 7]}</step>${sp.acc ? `<alter>${sp.acc}</alter>` : ""}<octave>${Math.floor(sp.step / 7)}</octave></pitch>${tail}${stop ? '<tie type="stop"/>' : ""}${start ? '<tie type="start"/>' : ""}${end}${stop || start ? `<notations>${stop ? '<tied type="stop"/>' : ""}${start ? '<tied type="start"/>' : ""}</notations>` : ""}</note>`; });
    });
    return xml;
  };
  const staff = (side: Slot[], m: { at: number; len: number }, n: number) => {
    let at = m.at, xml = "";
    for (const x of side) { const a = Math.max(x.at, m.at), z = Math.min(x.at + x.len, m.at + m.len); if (z <= a) continue; if (a > at) xml += piece(null, a - at, n, [false, false]); xml += piece(x, z - a, n, [x.at < m.at, x.at + x.len > m.at + m.len]); at = z; }
    return xml + (at < m.at + m.len ? (at === m.at ? `<note><rest measure="yes"/><duration>${m.len}</duration><voice>${n === 1 ? 1 : 5}</voice><staff>${n}</staff></note>` : piece(null, m.at + m.len - at, n, [false, false])) : "");
  };
  let last = 0; const body = measures.map((m, i) => {
    const tempo = s.tempo.filter((x) => { const a = (x.tick / s.division) * G; return a >= m.at - (i ? 0 : 1) && a < m.at + m.len; })[0], bpm = Math.round(tempo?.bpm ?? (i ? last : 120)), changed = bpm !== last; last = bpm;
    return `<measure number="${i + 1}">${i === 0 || m.fresh ? `<attributes>${i === 0 ? `<divisions>${G}</divisions><key><fifths>${Math.max(-7, Math.min(7, s.key))}</fifths></key>` : ""}<time><beats>${m.beats}</beats><beat-type>${m.unit}</beat-type></time>${i === 0 ? '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>' : ""}</attributes>` : ""}${changed ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${bpm}</per-minute></metronome></direction-type><sound tempo="${bpm}"/></direction>` : ""}${staff(sides[0], m, 1)}<backup><duration>${m.len}</duration></backup>${staff(sides[1], m, 2)}</measure>`;
  }).join("");
  return { title, xml: withAccidentals(`<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`) };
}
