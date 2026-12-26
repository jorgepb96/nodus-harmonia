/** What the player played, note by note, to hear it again later. Only keys and pedal: never sound from a microphone. */
import type { AudioOut } from "./synth.ts";

type Note = [t: number, midi: number, vel: number, ms: number];
const SILENCE = 1500, MOST = 20000;
export class Recorder {
  private notes: Note[] = [];
  private open = new Map<number, Note>();
  private held = new Set<Note>();
  private down = false;
  on(t: number, midi: number, vel: number) { this.off(t, midi); if (this.notes.length >= MOST) return; const n: Note = [t, midi, vel, -1]; this.notes.push(n); this.open.set(midi, n); }
  /** The last note belongs to the pass that comes next. */
  drop() { const n = this.notes.pop(); if (n) this.open.delete(n[1]); }
  off(t: number, midi: number) { const n = this.open.get(midi); if (!n) return; this.open.delete(midi); if (this.down) this.held.add(n); else n[3] = t - n[0]; }
  pedal(t: number, down: boolean) { this.down = down; if (down) return; for (const n of this.held) n[3] = t - n[0]; this.held.clear(); }
  /** Start, key, force and length of each note in one flat list; a long silence, such as looking for a note, is cut short. */
  end(t: number, silence = SILENCE): number[] {
    this.pedal(t, false); for (const m of [...this.open.keys()]) this.off(t, m);
    const all = [...this.notes].sort((a, b) => a[0] - b[0]), out: number[] = []; let cut = all[0]?.[0] ?? 0, until = cut;
    for (const [at, midi, vel, ms] of all) { if (at - until > silence) cut += at - until - silence; const len = Math.max(40, ms); until = Math.max(until, at + len); out.push(Math.round(at - cut), midi, Math.round(vel), Math.round(len)); }
    return out;
  }
}
export const lengthOf = (notes: number[]) => { let end = 0; for (let i = 0; i < notes.length; i += 4) end = Math.max(end, notes[i] + notes[i + 3]); return end; };

/** Plays one of those lists, scheduling a little ahead. */
export class TakePlayer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private i = 0;
  private from = 0;
  private notes: number[] = [];
  constructor(private out: AudioOut, private onEnd: () => void, private every: (f: () => void, ms: number) => ReturnType<typeof setInterval> = (f, ms) => setInterval(f, ms), private clear: (t: ReturnType<typeof setInterval>) => void = (t) => clearInterval(t)) {}
  get playing() { return this.timer !== null; }
  play(notes: number[]) { this.stop(); this.notes = notes; this.i = 0; this.from = this.out.now() + 0.08; this.timer = this.every(() => this.tick(), 25); this.tick(); }
  stop() { if (!this.timer) return; this.clear(this.timer); this.timer = null; this.out.silence(); }
  private tick() {
    const now = this.out.now(), n = this.notes;
    for (; this.i < n.length && this.from + n[this.i] / 1000 < now + 0.15; this.i += 4) this.out.play(n[this.i + 1], n[this.i + 2], Math.max(now, this.from + n[this.i] / 1000), n[this.i + 3] / 1000, "performance");
    if (this.i >= n.length && now > this.from + lengthOf(n) / 1000 && this.timer) { this.clear(this.timer); this.timer = null; this.onEnd(); }
  }
}
