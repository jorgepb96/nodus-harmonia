import { Player } from "../src/engine/player";
import { PracticeSession, type SessionHooks, type SessionOptions } from "../src/engine/session";
import type { AudioOut } from "../src/engine/synth";
import type { Hand, ScoreModel, ScoreNote } from "../src/engine/model";
import type { JudgeEvent, PracticeResult } from "../src/engine/practice";

/** Score from a compact text: "C4:1" is a quarter; "+" joins a chord; "-:1" is a rest; "|" is ignored. */
const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midiOf = (n: string) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n)!; return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
export function score(parts: Partial<Record<Hand, string>>, bpm = 120, beats = 4): ScoreModel {
  const notes: ScoreNote[] = [], per = 60000 / bpm;
  let end = 0, id = 0;
  for (const hand of ["R", "L"] as Hand[]) {
    let q = 0;
    for (const w of (parts[hand] ?? "").split(/\s+/).filter((x) => x && x !== "|")) {
      const [p, len] = w.split(":"), dq = Number(len ?? 1);
      if (p !== "-") for (const x of p.split("+")) notes.push({ id: `n${id++}`, q, dq, ms: q * per, dms: dq * per, midi: midiOf(x), hand, m: Math.floor(q / beats), vel: 74 });
      q += dq;
    }
    end = Math.max(end, q);
  }
  notes.sort((a, b) => a.q - b.q || a.midi - b.midi);
  const bars = Math.ceil(end / beats);
  return {
    notes, pedal: [], tempo: [{ q: 0, ms: 0, bpm }], totalQ: bars * beats, totalMs: bars * beats * per, key: 0, writtenMeasures: bars,
    hands: (["R", "L"] as Hand[]).filter((h) => parts[h]),
    measures: Array.from({ length: bars }, (_, i) => ({ id: `m${i}`, written: i, label: String(i + 1), q: i * beats, ms: i * beats * per, beats, unit: 4 })),
  };
}
export class Bench implements AudioOut {
  t = 0;
  sounds: { midi: number; vel: number; at: number; seconds: number }[] = [];
  clicks: { at: number; strong: boolean }[] = [];
  silences = 0;
  private timers = new Set<() => void>();
  now() { return this.t; }
  play(midi: number, vel: number, at: number, seconds: number) { this.sounds.push({ midi, vel, at, seconds }); }
  click(at: number, strong: boolean) { this.clicks.push({ at, strong }); }
  silence() { this.silences++; this.sounds = this.sounds.filter((s) => s.at <= this.t); }
  player() { return new Player(this, ((f: () => void) => { this.timers.add(f); return f; }) as never, ((f: () => void) => this.timers.delete(f)) as never); }
  tick() { for (const f of [...this.timers]) f(); }
}
export interface Rig { bench: Bench; session: PracticeSession; events: JudgeEvent[]; passes: PracticeResult[]; missed: ScoreNote[]; speeds: number[]; takes: number[][]; run(seconds: number, keys?: Key[]): void }
export interface Key { /** Lets the key go instead. */ up?: boolean; at: number; midi: number; vel?: number; age?: number }
export function rig(model: ScoreModel, options: Partial<SessionOptions> = {}, hooks: SessionHooks = {}): Rig {
  const bench = new Bench(), events: JudgeEvent[] = [], passes: PracticeResult[] = [], missed: ScoreNote[] = [], speeds: number[] = [], takes: number[][] = [];
  bench.t = 10;
  const session = new PracticeSession(model, bench, { adaptive: false, countIn: false, ...options }, {
    onJudge: (e) => { events.push(e); hooks.onJudge?.(e); }, onPass: (r, l, n) => { passes.push(r); takes.push(n); hooks.onPass?.(r, l, n); }, onMissed: (n) => missed.push(...n), onSpeed: (s) => speeds.push(s),
  }, bench.player());
  return {
    bench, session, events, passes, missed, speeds, takes,
    /** Advances the clock in 4 ms steps, pressing each key at its instant. */
    run(seconds, keys = []) {
      const from = bench.t, q = [...keys].sort((a, b) => a.at - b.at);
      for (let i = 1; from + i * 0.004 <= from + seconds + 1e-9; i++) {
        const t = from + i * 0.004;
        while (q.length && from + q[0].at <= t) { const k = q.shift()!; bench.t = from + k.at; if (k.up) session.noteOff(k.midi); else session.noteOn(k.midi, k.vel ?? 80, k.age ?? 0); }
        bench.t = t;
        if (i % 6 === 0) bench.tick();
        if (i % 4 === 0) session.frame();
      }
    },
  };
}
/** Where each expected note falls, in seconds from the start of the transport. */
export const START = 0.06;
export const perform = (model: ScoreModel, hands: Hand[], speed: number, f: (n: ScoreNote, i: number) => { off?: number; skip?: boolean; midi?: number; vel?: number } = () => ({})): Key[] =>
  model.notes.filter((n) => hands.includes(n.hand)).flatMap((n, i) => { const x = f(n, i); return x.skip ? [] : [{ at: START + n.ms / 1000 / speed + (x.off ?? 0) / 1000, midi: x.midi ?? n.midi, vel: x.vel ?? n.vel }]; });
export function random(seed: number) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** The same, letting each key go after a part of what is written. */
export const letGo = (model: ScoreModel, hands: Hand[], speed: number, part: (n: ScoreNote) => number): Key[] => [...perform(model, hands, speed), ...model.notes.filter((n) => hands.includes(n.hand)).map((n) => ({ up: true, at: START + (n.ms + n.dms * part(n)) / 1000 / speed, midi: n.midi }))];
