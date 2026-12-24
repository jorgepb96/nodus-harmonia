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
  const measures: { id: string; label: string; beats: number; unit: number; dyn: [number, number, number][]; ped: [number, boolean][] }[] = [];
  const staves = new Set<number>();
  let staff = 0, beats = 4, unit = 4, key: number | undefined, chordGrace = false, chordStaff: number | undefined;
  let cur: (typeof measures)[number] | undefined;
  const re = /<(\/?)([\w:]+)((?:\s[^<>]*?)?)(\/?)>([^<]*)/g;
  let inDynam: { t: number; staff: number; text: string } | undefined;
  for (let m = re.exec(mei); m; m = re.exec(mei)) {
    const [, close, name, tag, empty, text] = m;
    if (close) {
      if (name === "note") noteId = undefined;
      if (name === "chord") { chordGrace = false; chordStaff = undefined; }
      if (name === "dynam" && inDynam && cur) {
        const word = inDynam.text.trim().split(/\s+/)[0]?.toLowerCase();
        if (word in DYNAMICS) cur.dyn.push([inDynam.t, inDynam.staff, DYNAMICS[word]]);
        inDynam = undefined;
      }
      if (inDynam) inDynam.text += text;
      continue;
    }
    if (inDynam) inDynam.text += text;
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
        if (key === undefined && sig) key = sig === "0" ? 0 : Number.parseInt(sig, 10) * (sig.endsWith("f") ? -1 : 1);
        break;
      }
      case "staffDef": staves.add(Number(attr(tag, "n"))); break;
      case "measure":
        cur = { id: attr(tag, "xml:id")!, label: attr(tag, "n") ?? String(measures.length + 1), beats, unit, dyn: [], ped: [] };
        measures.push(cur);
        break;
      case "staff": staff = Number(attr(tag, "n")); break;
      case "chord": chordGrace = attr(tag, "grace") !== undefined; chordStaff = Number(attr(tag, "staff")) || undefined; break;
      case "note": {
        const id = attr(tag, "xml:id");
        if (!id) break;
        staffOf.set(id, Number(attr(tag, "staff")) || chordStaff || staff);
        if (chordGrace || attr(tag, "grace") !== undefined) grace.add(id);
        const step = STEP[attr(tag, "pname") ?? ""], oct = Number(attr(tag, "oct.ges") ?? attr(tag, "oct"));
        noteId = undefined;
        if (step === undefined || !Number.isFinite(oct)) break;
        noteId = empty ? undefined : id; natural = 12 * (oct + 1) + step;
        pitchOf.set(id, natural + (ACCID[attr(tag, "accid.ges") ?? attr(tag, "accid") ?? "n"] ?? 0));
        break;
      }
      case "accid": {
        const a = attr(tag, "accid.ges") ?? attr(tag, "accid");
        if (noteId && a !== undefined) pitchOf.set(noteId, natural + (ACCID[a] ?? 0));
        break;
      }
      case "dynam":
        inDynam = { t: Number(attr(tag, "tstamp") ?? 1), staff: Number(attr(tag, "staff") ?? 1), text };
        break;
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
  return { staffOf, grace, pitchOf: /\strans\.(semi|diat)="(?!0")/.test(mei) ? new Map<string, number>() : pitchOf, measures, staves: [...staves].filter(Boolean).sort((a, b) => a - b), key: key ?? 0 };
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
      notes.push(n); open.set(id, n);
    }
  }
  for (const n of open.values()) { n.dq = Math.max(0.25, lastQ - n.q); n.dms = Math.max(120, lastMs - n.ms); }
  dyn.sort((a, b) => a.q - b.q);
  pedal.sort((a, b) => a.q - b.q || Number(a.down) - Number(b.down));
  let k = 0, v = 74;
  for (const n of notes) {
    while (k < dyn.length && dyn[k].q <= n.q + 1e-6) v = dyn[k++].v;
    n.vel = Math.min(124, v + (n.hand === "R" ? 4 : -4));
  }
  const playable = dedupe(notes.filter((n) => n.dq > 0 || n.grace));
  trueMeter(measures, total(notes, timemap));
  return {
    notes: playable, measures, pedal, tempo: tempo.length ? tempo : [{ q: 0, ms: 0, bpm: 120 }],
    totalQ: lastQ, totalMs: lastMs,
    hands: (["R", "L"] as Hand[]).filter((h) => playable.some((n) => n.hand === h)),
    writtenMeasures: info.measures.length, key: info.key,
  };
}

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
