/** Transport: keeps the place in the score and schedules sound a little ahead of it. */
import type { Hand, ScoreModel, ScoreNote } from "./model.ts";
import { msAt } from "./model.ts";
import { soundsOf, type Sound } from "./ornaments.ts";
import type { AudioOut } from "./synth.ts";

export interface PlayerOptions {
  speed: number;
  /** Hands the app plays. */
  hands: Hand[];
  metronome: boolean;
  loop: boolean;
  /** Played bars, inclusive. */
  range: { from: number; to: number } | null;
  countIn: boolean;
}
const AHEAD = 0.14, TICK = 25;

export class Player {
  model: ScoreModel | null = null;
  options: PlayerOptions = { speed: 1, hands: ["R", "L"], metronome: false, loop: false, range: null, countIn: false };
  playing = false;
  onEnd: (() => void) | null = null;
  onLoop: (() => void) | null = null;
  private pos = 0;
  /** Clock time at which `pos` is reached. */
  private anchor = 0;
  private next = 0;
  /** Every key press in order: a trill is many for a single note. */
  private sounds: Sound[] = [];
  private nextBeat = 0;
  private beats: { ms: number; strong: boolean }[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private counting: { until: number; beats: number; beatSec: number } | null = null;
  // Wrapped: a browser refuses to run its own timers as methods of another object.
  constructor(private out: AudioOut, private every: (f: () => void, ms: number) => ReturnType<typeof setInterval> = (f, ms) => setInterval(f, ms), private clear: (t: ReturnType<typeof setInterval>) => void = (t) => clearInterval(t)) {}

  load(model: ScoreModel) {
    this.pause(); this.model = model; this.pos = 0; this.beats = beatsOf(model); this.sounds = model.notes.flatMap(soundsOf).sort((a, b) => a.ms - b.ms); this.options = { ...this.options, range: null };
  }
  set(o: Partial<PlayerOptions>) {
    const at = this.position, was = this.playing;
    if (was && Object.keys(o).length === 1 && o.speed !== undefined && !this.countdown) {
      // Tempo alone: carries on from this very instant, without a gap.
      this.pos = at; this.anchor = this.out.now(); this.options = { ...this.options, speed: o.speed };
      return;
    }
    const cut = was && (("speed" in o && o.speed !== this.options.speed) || "hands" in o || "range" in o);
    if (cut) this.stopClock();
    this.options = { ...this.options, ...o };
    if (cut) { this.pos = this.clamp(at); this.startClock(false); }
    else if ("range" in o) this.pos = this.clamp(this.pos);
  }
  get startMs() { const r = this.options.range; return r && this.model ? this.model.measures[r.from]?.ms ?? 0 : 0; }
  get endMs() { const r = this.options.range; return !this.model ? 0 : r ? this.model.measures[r.to + 1]?.ms ?? this.model.totalMs : this.model.totalMs; }
  private clamp(ms: number) { return Math.max(this.startMs, Math.min(this.endMs, ms)); }
  /** Milliseconds at the written tempo. Negative side of the start while counting in. */
  get position() {
    if (!this.playing) return this.pos;
    const p = this.pos + (this.out.now() - this.anchor) * 1000 * this.options.speed;
    return Math.min(p, this.endMs);
  }
  /** Beats left of the count-in, 0 when the music is running. */
  get countdown() { return this.counting && this.out.now() < this.counting.until ? Math.ceil((this.counting.until - this.out.now()) / this.counting.beatSec - 0.001) : 0; }
  play() {
    if (!this.model || this.playing) return;
    if (this.pos >= this.endMs - 5 || this.pos < this.startMs) this.pos = this.startMs;
    this.startClock(this.options.countIn);
  }
  pause() { if (!this.playing) return; this.pos = Math.max(this.startMs, this.position); this.stopClock(); }
  seek(ms: number) { const was = this.playing; if (was) this.stopClock(); this.pos = this.clamp(ms); if (was) this.startClock(false); }
  private startClock(countIn: boolean) {
    const m = this.model!, now = this.out.now() + 0.06;
    this.anchor = now;
    if (countIn) {
      const bar = [...m.measures].reverse().find((b) => b.ms <= this.pos + 1) ?? m.measures[0], q = [...m.tempo].reverse().find((t) => t.ms <= this.pos + 1) ?? m.tempo[0];
      const beats = countBeats(bar?.beats ?? 4, bar?.unit ?? 4), beatSec = Math.max(0.2, Math.min(1.6, ((60 / q.bpm) * beats.quarters) / this.options.speed));
      for (let i = 0; i < beats.count; i++) this.out.click(now + i * beatSec, i === 0);
      this.anchor = now + beats.count * beatSec;
      this.counting = { until: this.anchor, beats: beats.count, beatSec };
    } else this.counting = null;
    this.index(); this.playing = true;
    this.timer = this.every(() => this.tick(), TICK); this.tick();
  }
  private index() {
    this.next = lower(this.sounds, this.pos - 1); this.nextBeat = this.beats.findIndex((b) => b.ms >= this.pos - 1);
    if (this.nextBeat < 0) this.nextBeat = this.beats.length;
  }
  private stopClock() { if (this.timer) this.clear(this.timer); this.timer = null; this.playing = false; this.counting = null; this.out.silence(); }
  private tick() {
    const m = this.model;
    if (!m || !this.playing) return;
    const { speed, hands, metronome } = this.options, now = this.out.now();
    const upTo = this.pos + (now + AHEAD - this.anchor) * 1000 * speed, end = this.endMs, at = (ms: number) => this.anchor + (ms - this.pos) / 1000 / speed;
    while (this.next < this.sounds.length && this.sounds[this.next].ms <= upTo && this.sounds[this.next].ms < end - 0.5) {
      const s = this.sounds[this.next++], n = s.note;
      if (hands.includes(n.hand)) this.out.play(s.midi, n.vel, at(s.ms), (s.last ? Math.max(70, this.lengthOf(n) - (s.ms - n.ms)) : s.dms * 0.97) / 1000 / speed, "accompaniment");
    }
    while (this.nextBeat < this.beats.length && this.beats[this.nextBeat].ms <= upTo && this.beats[this.nextBeat].ms < end - 0.5) {
      const b = this.beats[this.nextBeat++];
      if (metronome) this.out.click(at(b.ms), b.strong);
    }
    if (this.pos + (now - this.anchor) * 1000 * speed >= end) {
      if (this.options.loop) {
        // The clock carries on from the exact end, so a loop never drifts.
        this.anchor = at(end); this.pos = this.startMs; this.index(); this.onLoop?.(); this.tick();
      } else { this.pos = end; this.stopClock(); this.onEnd?.(); }
    }
  }
  /** With the pedal written in, a note rings until it is lifted. */
  private lengthOf(n: ScoreNote) {
    const p = this.model!.pedal;
    if (!p.length) return Math.max(70, n.dms * 0.97);
    const end = n.q + n.dq;
    let down = false;
    for (const e of p) {
      if (e.q <= end - 0.01) { down = e.down; continue; }
      if (!down) break;
      if (!e.down) { const perQ = n.dms / Math.max(n.dq, 0.05); return Math.min(12000, Math.max(n.dms, (e.q - n.q) * perQ)); }
    }
    return Math.max(70, n.dms * 0.97);
  }
}
function lower(n: Sound[], ms: number) { let a = 0, b = n.length; while (a < b) { const c = (a + b) >> 1; if (n[c].ms < ms) a = c + 1; else b = c; } return a; }
/** Compound bars (6/8, 9/8, 12/8) are felt in dotted beats. */
export function countBeats(beats: number, unit: number) {
  if (unit === 8 && beats % 3 === 0 && beats > 3) return { count: beats / 3, quarters: 1.5 };
  return { count: Math.max(1, beats), quarters: 4 / unit };
}
export function beatsOf(m: ScoreModel) {
  const out: { ms: number; strong: boolean }[] = [];
  m.measures.forEach((bar, i) => {
    const bent = m.tempo.some((t) => t.q > bar.q + 0.01 && t.q < (m.measures[i + 1]?.q ?? m.totalQ) - 0.01), end = m.measures[i + 1]?.q ?? m.totalQ, endMs = m.measures[i + 1]?.ms ?? m.totalMs, { quarters } = countBeats(bar.beats, bar.unit), len = end - bar.q;
    // An upbeat bar is counted backwards from the next one.
    const full = (bar.beats * 4) / bar.unit, shift = i === 0 && len < full - 0.05 ? (len % quarters) : 0;
    for (let q = shift; q < len - 0.05; q += quarters) out.push({ ms: bent ? msAt(m, bar.q + q) : bar.ms + ((endMs - bar.ms) * q) / Math.max(len, 0.001), strong: q < 0.01 && !(i === 0 && len < full - 0.05) });
  });
  return out;
}
