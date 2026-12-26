/** Plays an accompaniment round and round, scheduling a little ahead. */
import type { AudioOut } from "./synth.ts";

export interface JamSet { beats: number; bar: number; sounds: { beat: number; midi: number; vel: number; beats: number; part: "bass" | "chord" }[] }
export type JamPart = "all" | "bass" | "pulse";
const AHEAD = 0.16;
export class JamPlayer {
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Clock time of beat `base`, counted from the start and never from zero again. */
  private anchor = 0; private base = 0; private next = 0; private bpm = 90; private turns = 0;
  part: JamPart = "all"; click = false;
  private set: JamSet = { beats: 4, bar: 4, sounds: [] };
  constructor(private out: AudioOut, private onEnd: () => void = () => {}, private every: (f: () => void, ms: number) => ReturnType<typeof setInterval> = (f, ms) => setInterval(f, ms), private clear: (t: ReturnType<typeof setInterval>) => void = (t) => clearInterval(t)) {}
  get playing() { return this.timer !== null; }
  /** Beats since the first one; negative while counting in. */
  get beat() { return this.playing ? this.base + ((this.out.now() - this.anchor) * this.bpm) / 60 : 0; }
  /** Clock time of the first beat. */
  get zero() { return this.anchor - (this.base * 60) / this.bpm; }
  start(set: JamSet, bpm: number, o: { countIn?: boolean; turns?: number } = {}) {
    this.stop(); this.set = set; this.bpm = bpm; this.turns = o.turns ?? 0; this.base = o.countIn ? -set.bar : 0; this.next = this.base; this.anchor = this.out.now() + 0.08; this.timer = this.every(() => this.tick(), 25); this.tick();
  }
  /** Other chords or another tempo from the next beat on, without losing the place. */
  change(set: JamSet, bpm: number) {
    if (!this.playing) return; const now = this.next; this.anchor += ((now - this.base) * 60) / this.bpm; this.base = now; this.bpm = bpm; this.set = set;
  }
  stop() { if (!this.timer) return; this.clear(this.timer); this.timer = null; this.out.silence(); }
  private tick() {
    const { beats, bar, sounds } = this.set, sec = 60 / this.bpm;
    // Beat by beat: what has been handed over cannot be taken back.
    for (; this.anchor + (this.next - this.base) * sec < this.out.now() + AHEAD; this.next++) {
      const b = this.next; if (this.turns && b >= beats * this.turns) { if (this.out.now() > this.anchor + (b - this.base) * sec) { this.stop(); this.onEnd(); } return; }
      const at = this.anchor + (b - this.base) * sec, place = ((b % beats) + beats) % beats;
      if (b < 0 || this.click || this.part === "pulse") this.out.click(at, ((b % bar) + bar) % bar === 0);
      if (b >= 0 && this.part !== "pulse") for (const s of sounds) if (s.beat >= place - 1e-6 && s.beat < place + 1 - 1e-6 && (this.part === "all" || s.part === "bass")) this.out.play(s.midi, s.vel, at + (s.beat - place) * sec, s.beats * sec, "accompaniment");
    }
  }
}
