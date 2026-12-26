/** The playable model of a score: what sounds, when, in which hand and in which bar. */
export type Hand = "R" | "L";

export interface ScoreNote {
  /** Element id in the engraved score. Repeated passages share it. */
  id: string;
  /** Onset and length in quarter notes, as played (repeats unfolded). */
  q: number;
  dq: number;
  /** Onset and length in milliseconds at the written tempo. */
  ms: number;
  dms: number;
  midi: number;
  hand: Hand;
  /** Index into `measures`. */
  m: number;
  /** 1–127, from the written dynamics. */
  vel: number;
  /** 1 to 5: the printed finger, or the one worked out. */
  finger?: number;
  grace?: boolean;
  /** How it is to be touched, when the page says so: short, held in full, or joined to the next under a slur. */
  art?: "short" | "held" | "joined";
  /** An ornament written on it, and how many semitones away its neighbours are in the key. */
  orn?: { kind: "trill" | "mordent" | "upper" | "turn"; up: number; down: number };
  /** Keys that belong to it besides its own: those of its ornament and its grace notes. Playing them is never a mistake. */
  near?: number[];
}

export interface ScoreMeasure {
  id: string;
  /** Position on paper, from 0: the same number again when a repeat plays it twice. */
  written: number;
  label: string;
  q: number;
  ms: number;
  /** Beats per bar and the beat unit in force. */
  beats: number;
  unit: number;
}

export interface ScoreModel {
  notes: ScoreNote[];
  measures: ScoreMeasure[];
  /** Sustain pedal, in quarter notes. */
  pedal: { q: number; down: boolean }[];
  tempo: { q: number; ms: number; bpm: number }[];
  totalQ: number;
  totalMs: number;
  hands: Hand[];
  writtenMeasures: number;
  /** Sharps (positive) or flats (negative) in the first key signature. */
  key: number;
}

export interface TimemapEntry {
  tstamp: number;
  qstamp: number;
  tempo?: number;
  measureOn?: string;
  on?: string[];
  off?: string[];
}

const DYNAMICS: Record<string, number> = {
  pppp: 22, ppp: 28, pp: 38, p: 50, mp: 62, mf: 74, f: 88, ff: 102, fff: 114, ffff: 122,
  sf: 100, sfz: 104, fz: 100, fp: 84, sfp: 84, rf: 94, rfz: 96,
};
const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ACCID: Record<string, number> = { n: 0, s: 1, f: -1, ss: 2, x: 2, ff: -2, ns: 1, nf: -1, xs: 3, sx: 3, ts: 3, tf: -3 };
const base = (id: string) => id.replace(/-rend\d+$/, "");
const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name.replace(".", "\\.")}="([^"]*)"`).exec(tag);
  return m ? m[1] : undefined;
};

/** Reads bars, staves, dynamics and pedal from the MEI that the engraver exports. */
export function readMei(mei: string) {
  const staffOf = new Map<string, number>();
  const grace = new Set<string>();
  /** Sounding MIDI number of each note. Asking the engraver for them takes a millisecond each: five seconds in a long piece. */
  const pitchOf = new Map<string, number>();
  let natural = 0, noteId: string | undefined;
  const measures: { id: string; label: string; beats: number; unit: number; dyn: [number, number, number][]; ped: [number, boolean][]; hair: { from: number; bars: number; to: number; up: boolean }[]; pace: [number, Pace][] }[] = [];
  const orn = new Map<string, NonNullable<ScoreNote["orn"]>["kind"]>(), holds = new Set<string>(), place = new Map<string, { step: number; key: number }>(); let keyNow = 0;
  const staves = new Set<number>(), art = new Map<string, "short" | "held">(), slurs: [string, string][] = []; let chordNotes: string[] | undefined, chordArt: "short" | "held" | undefined;
  const artOf = (s: string | undefined) => (s === undefined ? undefined : /stacc|spicc/.test(s) ? "short" as const : /ten/.test(s) ? "held" as const : undefined);
  let staff = 0, beats = 4, unit = 4, key: number | undefined, chordGrace = false, chordStaff: number | undefined;
  let cur: (typeof measures)[number] | undefined;
  const re = /<(\/?)([\w:]+)((?:\s[^<>]*?)?)(\/?)>([^<]*)/g;
  let inWords: { t: number; text: string } | undefined;
  let inDynam: { t: number; staff: number; text: string } | undefined;
  for (let m = re.exec(mei); m; m = re.exec(mei)) {
    const [, close, name, tag, empty, text] = m;
    if (close) {
      if (name === "note") noteId = undefined;
      if (name === "chord") { chordGrace = false; chordStaff = undefined; chordNotes = undefined; chordArt = undefined; }
      if (name === "dynam" && inDynam && cur) {
        const word = inDynam.text.trim().split(/\s+/)[0]?.toLowerCase();
        if (word in DYNAMICS) cur.dyn.push([inDynam.t, inDynam.staff, DYNAMICS[word]]);
        inDynam = undefined;
      }
      if ((name === "dir" || name === "tempo") && inWords && cur) { const kind = paceOf(inWords.text); if (kind) cur.pace.push([inWords.t, kind]); inWords = undefined; }
      if (inWords) inWords.text += text;
      if (inDynam) inDynam.text += text;
      continue;
    }
    if (inDynam) inDynam.text += text;
    if (inWords) inWords.text += text;
    switch (name) {
      case "meterSig": {
        const c = attr(tag, "count"), u = attr(tag, "unit");
        if (c && u) { beats = c.split("+").reduce((s, x) => s + (Number(x) || 0), 0) || 4; unit = Number(u) || 4; }
        else if (attr(tag, "sym") === "cut") { beats = 2; unit = 2; }
        else if (attr(tag, "sym") === "common") { beats = 4; unit = 4; }
        break;
      }
      case "keySig": {
        const sig = attr(tag, "sig");
        if (sig) { keyNow = sig === "0" ? 0 : Number.parseInt(sig, 10) * (sig.endsWith("f") ? -1 : 1); key ??= keyNow; }
        break;
      }
      case "staffDef": staves.add(Number(attr(tag, "n"))); break;
      case "measure":
        cur = { id: attr(tag, "xml:id")!, label: attr(tag, "n") ?? String(measures.length + 1), beats, unit, dyn: [], ped: [], hair: [], pace: [] };
        measures.push(cur);
        break;
      case "staff": staff = Number(attr(tag, "n")); break;
      case "chord": chordGrace = attr(tag, "grace") !== undefined; chordStaff = Number(attr(tag, "staff")) || undefined; chordNotes = empty ? undefined : []; chordArt = artOf(attr(tag, "artic")); break;
      case "note": {
        const id = attr(tag, "xml:id");
        if (!id) break;
        staffOf.set(id, Number(attr(tag, "staff")) || chordStaff || staff);
        if (chordGrace || attr(tag, "grace") !== undefined) grace.add(id);
        chordNotes?.push(id); { const a = artOf(attr(tag, "artic")) ?? chordArt; if (a) art.set(id, a); }
        const step = STEP[attr(tag, "pname") ?? ""], oct = Number(attr(tag, "oct.ges") ?? attr(tag, "oct"));
        noteId = undefined;
        if (step === undefined || !Number.isFinite(oct)) break;
        place.set(id, { step: "cdefgab".indexOf(attr(tag, "pname")!), key: keyNow });
        noteId = empty ? undefined : id; natural = 12 * (oct + 1) + step;
        pitchOf.set(id, natural + (ACCID[attr(tag, "accid.ges") ?? attr(tag, "accid") ?? "n"] ?? 0));
        break;
      }
      case "accid": {
        const a = attr(tag, "accid.ges") ?? attr(tag, "accid");
        if (noteId && a !== undefined) pitchOf.set(noteId, natural + (ACCID[a] ?? 0));
        break;
      }
      case "artic": { const a = artOf(attr(tag, "artic")); if (!a) break; if (noteId) art.set(noteId, a); else if (chordNotes) { chordArt = a; for (const id of chordNotes) art.set(id, a); } break; }
      case "slur": { const a = attr(tag, "startid")?.slice(1), b = attr(tag, "endid")?.slice(1); if (a && b) slurs.push([a, b]); break; }
      case "dynam":
        inDynam = { t: Number(attr(tag, "tstamp") ?? 1), staff: Number(attr(tag, "staff") ?? 1), text };
        break;
      case "dir": case "tempo": if (!empty) inWords = { t: Number(attr(tag, "tstamp") ?? 1), text }; break;
      case "trill": case "turn": case "mordent": { const at = attr(tag, "startid")?.slice(1); if (at) orn.set(at, name === "mordent" && attr(tag, "form") === "upper" ? "upper" : name); break; }
      case "fermata": { const at = attr(tag, "startid")?.slice(1); if (at) holds.add(at); break; }
      case "hairpin": { const to = /^(?:(\d+)m\+)?([\d.]+)$/.exec(attr(tag, "tstamp2") ?? ""); if (cur && to) cur.hair.push({ from: Number(attr(tag, "tstamp") ?? 1), bars: Number(to[1] ?? 0), to: Number(to[2]), up: attr(tag, "form") === "cres" }); break; }
      case "pedal": {
        const dir = attr(tag, "dir"), t = Number(attr(tag, "tstamp") ?? 1);
        if (cur) {
          if (dir === "down") cur.ped.push([t, true]);
          else if (dir === "up") cur.ped.push([t, false]);
          else if (dir === "bounce") cur.ped.push([t, false], [t + 0.05, true]);
        }
        break;
      }
    }
  }
  return { art, slurs, orn, holds, place, performed: /<persName[^>]*role="performance"/.test(mei), staffOf, grace, pitchOf: /\strans\.(semi|diat)="(?!0")/.test(mei) ? new Map<string, number>() : pitchOf, measures, staves: [...staves].filter(Boolean).sort((a, b) => a - b), key: key ?? 0 };
}

type Pace = "slower" | "faster" | "back";
const paceOf = (s: string): Pace | null => (/^\s*(rit|rall|ritard)/i.test(s) ? "slower" : /^\s*accel/i.test(s) ? "faster" : /^\s*a tempo/i.test(s) ? "back" : null);
const SCALE = [0, 2, 4, 5, 7, 9, 11], signed = (step: number, key: number) => SCALE[step] + ("3041526".indexOf(String(step)) < key ? 1 : "6251403".indexOf(String(step)) < -key ? -1 : 0);
/** Semitones to the notes above and below in the key. An altered note still has them one or two away. */
function neighbours(p: { step: number; key: number }, midi: number) {
  const pc = midi % 12, gap = (to: number) => { const d = (((to - pc) % 12) + 12) % 12; return Math.max(1, Math.min(2, d > 6 ? 1 : d)); };
  return { up: gap(signed((p.step + 1) % 7, p.key)), down: gap(2 * pc - signed((p.step + 6) % 7, p.key)) };
}

/** Joins the engraver's time map with its MEI. `pitch` asks the engraver for the sounding MIDI number of a note, for the few that the MEI does not settle. */
export function buildModel(timemap: TimemapEntry[], mei: string, pitch: (id: string) => number): ScoreModel {
  const info = readMei(mei);
  const written = new Map(info.measures.map((m, i) => [m.id, i]));
  const upper = Math.ceil(info.staves.length / 2);
  const right = new Set(info.staves.slice(0, info.staves.length < 2 ? 1 : upper));
  const handOf = (staff: number): Hand => (info.staves.length < 2 || right.has(staff) ? "R" : "L");
  const notes: ScoreNote[] = [], measures: ScoreMeasure[] = [], tempo: ScoreModel["tempo"] = [], pedal: ScoreModel["pedal"] = [];
  const open = new Map<string, ScoreNote>(), pitches = new Map<string, number>();
  const dyn: { q: number; staff: number; v: number }[] = [];
  let lastQ = 0, lastMs = 0;
  for (const e of timemap) {
    lastQ = Math.max(lastQ, e.qstamp); lastMs = Math.max(lastMs, e.tstamp);
    if (e.tempo) tempo.push({ q: e.qstamp, ms: e.tstamp, bpm: e.tempo });
    if (e.measureOn) {
      const id = base(e.measureOn), w = written.get(id) ?? measures.length, src = info.measures[w];
      measures.push({ id, written: w, label: src?.label ?? String(w + 1), q: e.qstamp, ms: e.tstamp, beats: src?.beats ?? 4, unit: src?.unit ?? 4 });
      if (src) {
        const at = (t: number) => e.qstamp + Math.max(0, t - 1) * (4 / src.unit);
        for (const [t, staff, v] of src.dyn) dyn.push({ q: at(t), staff, v });
        for (const [t, down] of src.ped) pedal.push({ q: at(t), down });
      }
    }
    for (const id of e.off ?? []) {
      const n = open.get(id);
      if (n) { n.dq = e.qstamp - n.q; n.dms = e.tstamp - n.ms; open.delete(id); }
    }
    for (const id of e.on ?? []) {
      const b = base(id);
      let p = pitches.get(b);
      if (p === undefined) { p = info.pitchOf.get(b) ?? pitch(b); pitches.set(b, p); }
      if (!Number.isFinite(p) || p < 21 || p > 108) continue;
      const n: ScoreNote = { id: b, q: e.qstamp, dq: 0, ms: e.tstamp, dms: 0, midi: p, hand: handOf(info.staffOf.get(b) ?? 1), m: Math.max(0, measures.length - 1), vel: 74 };
      if (info.grace.has(b)) n.grace = true;
      const touch = info.art.get(b); if (touch) n.art = touch;
      const kind = info.orn.get(b), at = info.place.get(b); if (kind && at) n.orn = { kind, ...neighbours(at, p) };
      notes.push(n); open.set(id, n);
    }
  }
  for (const n of open.values()) { n.dq = Math.max(0.25, lastQ - n.q); n.dms = Math.max(120, lastMs - n.ms); }
  dyn.sort((a, b) => a.q - b.q);
  hairpins(info.measures, measures, dyn);
  pedal.sort((a, b) => a.q - b.q || Number(a.down) - Number(b.down));
  let k = 0, v = 74;
  for (const n of notes) {
    while (k < dyn.length && dyn[k].q <= n.q + 1e-6) v = dyn[k++].v;
    n.vel = Math.min(124, v + (n.hand === "R" ? 4 : -4));
  }
  joined(notes, info.slurs);
  adorned(notes);
  const playable = dedupe(notes.filter((n) => n.dq > 0 || n.grace));
  trueMeter(measures, total(notes, timemap));
  if (info.performed) lastMs = perform(playable, measures, tempo, lastQ, info) ?? lastMs;
  return {
    notes: playable, measures, pedal, tempo: tempo.length ? tempo : [{ q: 0, ms: 0, bpm: 120 }],
    totalQ: lastQ, totalMs: lastMs,
    hands: (["R", "L"] as Hand[]).filter((h) => playable.some((n) => n.hand === h)),
    writtenMeasures: info.measures.length, key: info.key,
  };
}

type Written = ReturnType<typeof readMei>;
/** Between two dynamics, a hairpin goes from one to the other; with none at its end, it moves by one degree. */
function hairpins(written: Written["measures"], played: ScoreMeasure[], dyn: { q: number; staff: number; v: number }[]) {
  const steps: typeof dyn = [], at = (m: ScoreMeasure, t: number) => m.q + Math.max(0, t - 1) * (4 / (written[m.written]?.unit ?? m.unit)), level = (q: number) => dyn.reduce((v, d) => (d.q <= q + 1e-6 ? d.v : v), 74);
  played.forEach((m, i) => { for (const h of written[m.written]?.hair ?? []) {
    const end = played[i + h.bars], a = at(m, h.from), b = end ? at(end, h.to) : a; if (b - a < 0.5) continue;
    const from = level(a), next = dyn.find((d) => d.q > a + 0.1 && d.q <= b + 1.01), to = next && (h.up ? next.v > from : next.v < from) ? next.v : from + (h.up ? 13 : -13);
    for (let q = a + 0.5; q <= b + 1e-6; q += 0.5) if (!next || q < next.q - 1e-6) steps.push({ q, staff: 0, v: from + ((to - from) * (q - a)) / (b - a) });
  } });
  dyn.push(...steps); dyn.sort((x, y) => x.q - y.q);
}
/** Under a slur each note reaches the next; the last one may be let go. */
function joined(notes: ScoreNote[], slurs: [string, string][]) {
  if (!slurs.length) return;
  const at = new Map<string, ScoreNote[]>(); for (const n of notes) { const l = at.get(n.id); if (l) l.push(n); else at.set(n.id, [n]); }
  for (const [a, b] of slurs) for (const from of at.get(a) ?? []) {
    const to = at.get(b)?.find((n) => n.q > from.q && n.q - from.q < 40); if (!to) continue;
    for (let i = notes.indexOf(from); i < notes.length && notes[i].q < to.q - 1e-6; i++) if (notes[i].hand === from.hand && !notes[i].art && !notes[i].grace) notes[i].art = "joined";
  }
}
/** The keys that go with a note: its ornament and the small notes before it. */
function adorned(notes: ScoreNote[]) {
  const waiting: Record<Hand, { q: number; keys: number[] }> = { R: { q: 0, keys: [] }, L: { q: 0, keys: [] } };
  for (const n of notes) {
    const w = waiting[n.hand]; if (n.grace) { if (n.q - w.q > 1) w.keys = []; w.keys.push(n.midi); w.q = n.q; continue; }
    const keys = [...(n.q - w.q < 1 ? w.keys : []), ...(n.orn ? [n.midi + n.orn.up, n.midi - n.orn.down] : [])]; w.keys = [];
    if (keys.length) n.near = [...keys, n.midi];
  }
}
/** Holds and gradual changes of pace, which the engraver draws but does not play. Rewrites every time in place and returns the length. */
function perform(notes: ScoreNote[], measures: ScoreMeasure[], tempo: ScoreModel["tempo"], end: number, info: Written): number | null {
  const marks = measures.flatMap((m) => (info.measures[m.written]?.pace ?? []).map(([t, kind]) => ({ q: m.q + Math.max(0, t - 1) * (4 / m.unit), kind }))).sort((a, b) => a.q - b.q);
  const zones = marks.flatMap((k, i) => { if (k.kind === "back") return []; const bar = measures.findIndex((m, j) => k.q < (measures[j + 1]?.q ?? end) - 1e-6), limit = measures[bar + 4]?.q ?? end, marked = tempo.find((t) => t.q > k.q + 0.01 && t.bpm !== tempo.filter((x) => x.q <= k.q).at(-1)?.bpm)?.q ?? end; return [{ from: k.q, to: Math.min(limit, marked, marks[i + 1]?.q ?? end), gain: k.kind === "slower" ? -0.32 : 0.25 }]; });
  const holds = notes.filter((n) => info.holds.has(n.id) && !n.grace).map((n) => ({ from: n.q, to: n.q + n.dq })); if (!zones.length && !holds.length) return null;
  const edges = new Set<number>([0, end, ...tempo.map((t) => t.q), ...holds.flatMap((h) => [h.from, h.to])]); for (const z of zones) for (let q = z.from; q < z.to; q += 0.5) edges.add(q); for (const z of zones) edges.add(z.to);
  const map: ScoreModel["tempo"] = []; let ms = 0, before = 0;
  for (const q of [...edges].filter((x) => x >= 0 && x <= end).sort((a, b) => a - b)) {
    if (map.length && q - before < 1e-4) continue; if (map.length) ms += ((q - before) * 60000) / map.at(-1)!.bpm;
    const base = tempo.filter((t) => t.q <= q + 1e-6).at(-1)?.bpm ?? tempo[0]?.bpm ?? 120, z = zones.find((x) => q >= x.from - 1e-6 && q < x.to - 1e-6), held = holds.some((h) => q >= h.from - 1e-6 && q < h.to - 1e-6);
    map.push({ q, ms, bpm: base * (z ? 1 + (z.gain * (q - z.from + 0.5)) / (z.to - z.from) : 1) * (held ? 0.6 : 1) }); before = q;
  }
  for (const n of notes) { const a = place(map, n.q); n.dms = place(map, n.q + n.dq) - a; n.ms = a; } for (const m of measures) m.ms = place(map, m.q);
  tempo.splice(0, tempo.length, ...map); return place(map, end);
}
const place = (t: ScoreModel["tempo"], q: number) => { let a = 0, b = t.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (t[c].q <= q + 1e-6) a = c; else b = c - 1; } return t[a].ms + ((q - t[a].q) * 60000) / t[a].bpm; };

/** Two voices on the same key at the same instant are one key press on a piano. */
function dedupe(notes: ScoreNote[]): ScoreNote[] {
  const seen = new Map<string, ScoreNote>(), out: ScoreNote[] = [];
  for (const n of notes) {
    const k = `${n.q.toFixed(4)}:${n.midi}`, prev = seen.get(k);
    if (prev) { if (n.dq > prev.dq) { prev.dq = n.dq; prev.dms = n.dms; } continue; }
    seen.set(k, n); out.push(n);
  }
  return out.sort((a, b) => a.q - b.q || a.midi - b.midi);
}

/** Milliseconds at the written tempo for a position in quarter notes. */
export function msAt(model: ScoreModel, q: number): number {
  const t = model.tempo;
  let i = 0;
  while (i + 1 < t.length && t[i + 1].q <= q) i++;
  return t[i].ms + ((q - t[i].q) * 60000) / t[i].bpm;
}

/** Some files give one time signature and then write bars of another length. When neighbours agree, the bars are right: the metronome follows them. */
function trueMeter(l: ScoreMeasure[], end: number) {
  const len = l.map((x, i) => Math.round(((l[i + 1]?.q ?? end) - x.q) * 1000) / 1000), same = (i: number, j: number) => len[j] !== undefined && Math.abs(len[i] - len[j]) < 0.01;
  l.forEach((x, i) => {
    const n = len[i]; if (Math.abs(n - (x.beats * 4) / x.unit) < 0.01 || n < 1 || n > 8 || !(same(i, i - 1) || same(i, i + 1))) return;
    if (Number.isInteger(n)) { x.beats = n; x.unit = 4; } else if (Number.isInteger(n * 2)) { x.beats = n * 2; x.unit = 8; }
  });
}
const total = (notes: ScoreNote[], map: TimemapEntry[]) => Math.max(map[map.length - 1]?.qstamp ?? 0, ...notes.slice(-40).map((n) => n.q + n.dq));

/** Notes that are struck together, in order: the steps that guided practice waits for. */
export interface Step { q: number; ms: number; m: number; notes: ScoreNote[] }
export function stepsOf(notes: ScoreNote[]): Step[] {
  const out: Step[] = [];
  for (const n of notes) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.q - n.q) < 0.02) last.notes.push(n);
    else out.push({ q: n.q, ms: n.ms, m: n.m, notes: [n] });
  }
  return out;
}
