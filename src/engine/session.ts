/**
 * One practice session: joins the transport, the judge and the accompaniment.
 * No screen and no device in here, so the tests drive it with a clock of their
 * own exactly as the window does with the real one.
 */
import { soundsOf } from "./ornaments.ts";
import { stepsOf, type Hand, type ScoreModel, type ScoreNote } from "./model.ts";
import { Judge, WINDOW, type JudgeEvent, type PracticeRange, type PracticeResult } from "./practice.ts";
import { Player } from "./player.ts";
import { adaptSpeed } from "./coach.ts";
import { Recorder } from "./take.ts";
import type { AudioOut } from "./synth.ts";

export type Mode = "listen" | "wait" | "tempo";
export interface SessionOptions {
  mode: Mode; hands: Hand[]; speed: number; range: PracticeRange | null;
  /** The app plays the hand that is not being practised. */
  accompany: boolean;
  metronome: boolean; loop: boolean; countIn: boolean;
  /** The tempo follows how it is going. */
  adaptive: boolean;
  latencyMs: number; graceMs: number;
  /** This piano has been heard to have a pedal. */
  hasPedal: boolean;
}
export interface SessionHooks {
  onJudge?(e: JudgeEvent): void;
  onMissed?(n: ScoreNote[]): void;
  /** A whole pass ended: the last one, or each turn of a loop. */
  onPass?(r: PracticeResult, last: boolean, notes: number[]): void;
  onSpeed?(speed: number): void;
  onState?(): void;
}
export const DEFAULT_SESSION: SessionOptions = { mode: "wait", hands: ["R", "L"], speed: 1, range: null, accompany: true, metronome: false, loop: false, countIn: true, adaptive: true, latencyMs: 0, graceMs: 0, hasPedal: false };

export class PracticeSession {
  readonly player: Player;
  judge: Judge | null = null;
  options: SessionOptions;
  /** A pass has begun and is not finished: paused or running. */
  active = false;
  private startedAt = 0;
  private spent = 0;
  /** The previous turn of a loop, still open for notes that arrive a hair late. */
  private closing: { judge: Judge; seconds: number; notes: number[] } | null = null;
  private rec = new Recorder();
  /** Notes played a hair before the loop comes round again. */
  private early: { midi: number; vel: number; before: number; up?: boolean }[] = [];
  private speedSum = 0;
  private speedN = 0;
  private block = { hit: 0, total: 0, wrong: 0, bars: 0, bar: -1 };
  private restNotes: ScoreNote[] = [];
  constructor(readonly model: ScoreModel, private out: AudioOut, options: Partial<SessionOptions> = {}, private hooks: SessionHooks = {}, player?: Player) {
    this.options = { ...DEFAULT_SESSION, ...options };
    this.options.hands = this.options.hands.filter((h) => model.hands.includes(h));
    if (!this.options.hands.length) this.options.hands = [...model.hands];
    this.player = player ?? new Player(out);
    this.player.load(model);
    this.player.onLoop = () => this.looped();
    this.player.onEnd = () => { this.hooks.onState?.(); };
    this.configure();
  }
  private get others(): Hand[] { return this.options.accompany ? this.model.hands.filter((h) => !this.options.hands.includes(h)) : []; }
  private configure() {
    const o = this.options;
    this.player.set({ speed: o.speed, range: o.range, loop: o.loop, metronome: o.metronome, countIn: o.countIn && o.mode === "tempo", hands: o.mode === "listen" ? this.model.hands : this.others });
    this.restNotes = this.model.notes.filter((n) => this.others.includes(n.hand));
  }
  get running() { return this.active && (this.options.mode === "wait" ? this.startedAt > 0 : this.player.playing); }
  /** Changing what is practised starts it afresh; tempo, metronome and loop change on the move. */
  set(o: Partial<SessionOptions>) {
    const was = this.running, fresh = (["mode", "hands", "range"] as const).some((k) => k in o && JSON.stringify(o[k]) !== JSON.stringify(this.options[k]));
    if (fresh) this.reset();
    this.options = { ...this.options, ...o };
    if (o.speed !== undefined && this.judge) this.judge.options.speed = o.speed;
    if (o.latencyMs !== undefined && this.judge) this.judge.options.latencyMs = o.latencyMs;
    if (o.graceMs !== undefined && this.judge) this.judge.options.graceMs = o.graceMs;
    if (o.hasPedal !== undefined && this.judge) this.judge.options.hasPedal = o.hasPedal;
    this.configure();
    if (fresh && was) this.start();
    this.hooks.onState?.();
  }
  private newJudge() {
    const o = this.options;
    return new Judge(this.model, { mode: o.mode === "wait" ? "wait" : "tempo", hands: o.hands, range: o.range ?? undefined, speed: o.speed, latencyMs: o.latencyMs, graceMs: o.graceMs, hasPedal: o.hasPedal });
  }
  start() {
    if (this.running) return;
    if (!this.active) {
      this.spent = 0; this.speedSum = this.speedN = 0; this.closing = null; this.early = []; this.rec = new Recorder();
      this.block = { hit: 0, total: 0, wrong: 0, bars: 0, bar: -1 };
      this.active = true;
      if (this.options.mode !== "listen") {
        this.judge = this.newJudge();
        this.player.seek(this.player.startMs);
      }
    }
    this.startedAt = this.out.now();
    if (this.startedAt <= 0) this.startedAt = 1e-6;
    this.endAt = 0;
    if (this.options.mode === "wait") {
      const first = this.judge!.current;
      // What the other hand plays before the first note of this one.
      if (this.judge!.stepIndex === 0 && first) this.follow(this.player.startMs, first.ms - 1);
    } else this.player.play();
    this.hooks.onState?.();
  }
  pause() {
    if (!this.running) return;
    this.spent += this.out.now() - this.startedAt; this.startedAt = 0;
    if (this.options.mode === "wait") this.out.silence(); else this.player.pause();
    this.hooks.onState?.();
  }
  toggle() { if (this.running) this.pause(); else this.start(); }
  /** Back to the beginning, without a result. */
  reset() {
    if (this.running) this.pause();
    this.active = false; this.startedAt = 0; this.judge = null; this.closing = null;
    this.player.pause(); this.player.seek(this.player.startMs); this.out.silence();
    this.hooks.onState?.();
  }
  private get seconds() { return this.spent + (this.startedAt ? this.out.now() - this.startedAt : 0); }
  /** Ends here, keeping what has been played. */
  finish() {
    const j = this.judge;
    if (!this.active) return null;
    if (this.options.mode === "listen" || !j) { this.reset(); return null; }
    if (j.done) j.advance(Infinity);
    const r = this.close(j, this.seconds, this.options.mode === "wait" && !j.done ? -1 : j.done ? Infinity : this.player.position);
    const notes = this.take();
    this.reset();
    this.hooks.onPass?.(r, true, notes);
    return r;
  }
  private take() { const n = this.rec.end(this.seconds * 1000); this.rec = new Recorder(); return n; }
  private close(j: Judge, seconds: number, upTo: number) {
    const r = j.result(seconds, upTo);
    if (this.speedN && this.options.mode === "tempo") r.speed = Math.round((100 * this.speedSum) / this.speedN) / 100;
    return r;
  }
  seek(ms: number) {
    if (this.options.mode === "listen") { this.player.seek(ms); this.hooks.onState?.(); }
  }
  /** Where the music is, at the written tempo. */
  get position() {
    if (this.options.mode === "wait" && this.active && this.judge) return this.judge.current?.ms ?? this.player.endMs;
    return this.player.position;
  }

  /** A key goes down, `age` milliseconds ago. */
  noteOn(midi: number, vel: number, age = 0): JudgeEvent | null {
    const j = this.judge;
    if (!this.running || !j || this.options.mode === "listen") return null;
    this.rec.on(this.seconds * 1000 - age, midi, vel);
    if (this.options.mode === "wait") {
      const before = j.stepIndex, e = j.noteOn(midi, vel, this.out.now() * 1000 - age);
      this.hooks.onJudge?.(e);
      if (j.stepIndex > before) {
        const from = j.steps[j.stepIndex - 1].ms;
        this.follow(j.steps[before].ms - 1, (j.current?.ms ?? this.player.endMs) - 1, from);
        if (j.done) this.endOfWait();
      }
      return e;
    }
    const { speed } = this.options, ms = this.player.position - age * speed, lag = this.options.latencyMs * speed;
    if (this.closing) {
      // The turn before is still open for this instant.
      const late = this.closing.judge.tryOn(midi, vel, this.player.endMs + (ms - this.player.startMs));
      if (late) { this.hooks.onJudge?.(late); return late; }
    }
    let e = j.tryOn(midi, vel, ms);
    if (!e && this.options.loop && (this.player.endMs - (ms - lag)) / speed < WINDOW && j.steps[0]?.notes.some((n) => n.midi === midi) && j.steps[0].ms - this.player.startMs < WINDOW * speed) {
      this.early.push({ midi, vel, before: this.player.endMs - ms }); this.rec.drop();
      return { midi, state: "good" };
    }
    e ??= j.noteOn(midi, vel, ms);
    this.hooks.onJudge?.(e);
    if (e.state === "wrong") this.block.wrong++;
    return e;
  }
  noteOff(midi: number, age = 0) { if (this.running && this.options.mode === "tempo") { const ms = this.player.position - age * this.options.speed; this.closing?.judge.noteOff(midi, this.player.endMs + (ms - this.player.startMs)); this.judge?.noteOff(midi, ms); } for (const e of this.early) if (e.midi === midi) e.up = true; this.rec.off(this.seconds * 1000 - age, midi); }
  pedal(down: boolean, age = 0) { if (this.running) this.rec.pedal(this.seconds * 1000 - age, down); if (this.running) this.judge?.pedal(down, this.player.position - age * this.options.speed); }
  /** Passes over what cannot be found, in guided practice. */
  skip() {
    const j = this.judge;
    if (!this.running || !j || this.options.mode !== "wait" || !j.current) return;
    const at = j.current; j.skip();
    this.follow(at.ms - 1, (j.current?.ms ?? this.player.endMs) - 1);
    if (j.done) this.endOfWait(); else this.hooks.onState?.();
  }
  private endOfWait() {
    const j = this.judge!, r = j.result(this.seconds);
    if (this.options.loop) {
      this.hooks.onPass?.(r, false, this.take());
      this.judge = this.newJudge(); this.spent = 0; this.startedAt = this.out.now() || 1e-6;
      this.hooks.onState?.();
    } else {
      const notes = this.take(); this.active = false; this.startedAt = 0;
      this.hooks.onPass?.(r, true, notes); this.hooks.onState?.();
    }
  }
  /** Guided practice: the other hand sounds between one step and the next, at the player's own pace. */
  private follow(from: number, to: number, zero = from + 1) {
    const pace = this.judge?.pace || this.options.speed, now = this.out.now();
    for (const n of this.restNotes) {
      if (n.ms < from) continue;
      if (n.ms >= to) break;
      for (const s of soundsOf(n)) this.out.play(s.midi, n.vel, now + Math.max(0, s.ms - zero) / 1000 / pace, Math.max(0.08, s.dms / 1000 / pace), "accompaniment");
    }
  }
  private looped() {
    if (this.options.mode !== "tempo" || !this.judge) return;
    this.settle();
    this.closing = { judge: this.judge, seconds: this.seconds, notes: this.take() };
    this.judge = this.newJudge(); this.spent = 0; this.startedAt = this.out.now();
    for (const e of this.early) { const r = this.judge.tryOn(e.midi, e.vel, this.player.startMs - e.before); if (r) this.hooks.onJudge?.(r); this.rec.on(0, e.midi, e.vel); if (e.up) this.rec.off(100, e.midi); }
    this.early = [];
    this.block = { hit: 0, total: 0, wrong: 0, bars: 0, bar: -1 };
    this.hooks.onState?.();
  }
  /** The turn that has just gone round: nothing more can arrive for it. */
  private settle() {
    const c = this.closing;
    if (!c) return;
    this.closing = null;
    c.judge.advance(Infinity);
    const r = this.close(c.judge, c.seconds, Infinity);
    this.speedSum = this.speedN = 0;
    this.hooks.onPass?.(r, false, c.notes);
  }
  /** Called many times a second: marks what went by, moves the tempo, ends the pass. */
  frame() {
    const o = this.options, j = this.judge;
    if (!this.active || o.mode === "wait") return;
    if (o.mode === "listen") {
      if (!this.player.playing && this.startedAt) { this.active = false; this.startedAt = 0; this.player.seek(this.player.startMs); this.hooks.onState?.(); }
      return;
    }
    if (!j || !this.startedAt) return;
    const pos = this.player.position;
    if (this.closing && (pos - this.player.startMs) / o.speed > WINDOW + o.latencyMs + o.graceMs + 20) this.settle();
    // Past the end the clock stops, but the last notes still have their margin.
    const tail = this.player.playing ? 0 : this.tail();
    const missed = j.advance(pos + tail * o.speed);
    if (missed.length) { this.hooks.onMissed?.(missed); }
    this.speedSum += o.speed; this.speedN++;
    this.adapt(j, pos);
    if (!this.player.playing && tail > WINDOW + o.latencyMs + o.graceMs + 20) {
      j.advance(Infinity);
      const r = this.close(j, this.seconds, Infinity);
      const notes = this.take(); this.active = false; this.startedAt = 0; this.endAt = 0;
      this.hooks.onPass?.(r, true, notes); this.hooks.onState?.();
    }
  }
  private endAt = 0;
  private tail() { const now = this.out.now(); if (!this.endAt) this.endAt = now; return (now - this.endAt) * 1000; }
  /** Every few bars the tempo moves one small step, with the player. */
  private adapt(j: Judge, pos: number) {
    if (!this.options.adaptive) return;
    const m = this.model.measures;
    let bar = Math.max(0, this.block.bar);
    while (bar + 1 < m.length && m[bar + 1].ms <= pos) bar++;
    if (bar === this.block.bar) return;
    if (this.block.bar < 0) { this.block.bar = bar; return; }
    this.block.bars++; this.block.bar = bar;
    if (this.block.bars < 2) return;
    const upTo = m[bar].ms, from = m[Math.max(0, bar - this.block.bars)].ms;
    let hit = 0, total = 0, off = 0;
    for (const n of j.expected) if (n.ms >= from && n.ms < upTo - WINDOW * this.options.speed) { const s = j.states.get(n)!; total++; if (["good", "early", "late"].includes(s)) hit++; if (s === "early" || s === "late") off++; }
    if (total < 6) return;
    const next = adaptSpeed(this.options.speed, { hit, total, wrong: this.block.wrong, off }, this.target);
    this.block = { hit: 0, total: 0, wrong: 0, bars: 0, bar };
    if (next !== this.options.speed) {
      this.options.speed = next; j.options.speed = next; this.player.set({ speed: next }); this.hooks.onSpeed?.(next);
    }
  }
  /** The tempo aimed at: the written one, or what the player asked for when faster. */
  target = 1;
  /** The notes to press now, for the keyboard and the page. */
  get next(): ScoreNote[] {
    const j = this.judge;
    if (!j || !this.active) {
      const first = stepsOf(this.model.notes.filter((n) => this.options.hands.includes(n.hand) && !n.grace && n.ms >= this.player.startMs - 1))[0];
      return this.options.mode === "listen" ? [] : first?.notes ?? [];
    }
    if (this.options.mode === "wait") return j.waiting;
    const pos = this.player.position, out: ScoreNote[] = [];
    let at: number | null = null;
    for (const n of j.expected) {
      if (n.ms < pos - 60) continue;
      if (at === null) at = n.ms;
      if (n.ms > at + 25) break;
      if (j.states.get(n) === "pending") out.push(n);
    }
    return out;
  }
  /** What may be played at this moment and what comes just after, for a microphone. */
  get hearing(): { now: number[]; soon: number[] } {
    const j = this.judge, o = this.options; if (!j || !this.running || o.mode === "listen") return { now: [], soon: [] };
    if (o.mode === "wait") return { now: j.waiting.map((n) => n.midi), soon: j.steps[j.stepIndex + 1]?.notes.map((n) => n.midi) ?? [] };
    const pos = this.player.position, now: number[] = [], soon: number[] = [];
    for (const n of j.expected) { const d = (n.ms - pos) / o.speed; if (d < -WINDOW - o.graceMs || d < -j.margin(n).window - o.graceMs) continue; if (d > 600) break; if (j.states.get(n) !== "pending") soon.push(n.midi); else (d < WINDOW * 0.6 ? now : soon).push(n.midi); }
    return { now, soon };
  }
  dispose() { this.reset(); this.hooks = {}; }
}
