import { stretch } from "./stretch";
/** Sampled piano for the computer's own sound, with one volume per kind of sound. */
/** Apple’s tablets and phones open AAC and not Ogg: their edition carries the same recordings that way. */
const SOUNDS = import.meta.env?.VITE_SOUNDS ?? "ogg";
export type Bus = "performance" | "accompaniment" | "metronome" | "voice";
export interface AudioOut {
  /** Seconds on the clock that everything is scheduled against. */
  now(): number;
  play(midi: number, vel: number, at: number, seconds: number, bus: Bus): void;
  click(at: number, strong: boolean): void;
  silence(): void;
}
const LAYERS = [{ v: 4, upTo: 52, mid: 36 }, { v: 10, upTo: 92, mid: 74 }, { v: 15, upTo: 128, mid: 108 }];
const ROOTS = Array.from({ length: 30 }, (_, i) => 21 + i * 3);
const MAX_VOICES = 160;
interface Voice { src: AudioBufferSourceNode; gain: GainNode; midi: number; start: number; end: number; live: boolean; bus: Bus }

export class Synth implements AudioOut {
  ctx!: AudioContext;
  private master!: GainNode;
  private buses!: Record<Bus, GainNode>;
  private volumes: Record<Bus, number> = { performance: 1, accompaniment: 1, metronome: 1, voice: 1 };
  /** What this clock had already run before the sound had to be started afresh. */
  private before = 0;
  /** Asleep because nothing needed it: whoever asks for the time or plays something wakes it up. */
  private resting = false; private asked = 0; private speaking = 0;
  /** Something is about to sound. */
  onSound: (() => void) | null = null;
  /** Something sounds, or somebody is following the clock. */
  get busy() { return this.voices.size > 0 || this.speaking > 0 || performance.now() - this.asked < 3000; }
  /** Lets go of the sound of the device, so that the system does not take the app for one that is playing. */
  rest() { this.resting = true; void this.ctx.suspend().catch(() => {}); }
  private buffers = new Map<string, AudioBuffer>();
  private voices = new Set<Voice>();
  private held = new Map<number, Voice>();
  private sustained = new Set<Voice>();
  private pedal = false;
  private loading: Promise<void> | null = null;
  analyser!: AnalyserNode;
  ready = false;
  constructor(private url: (path: string) => string, private latency: "interactive" | "balanced" = "interactive") { this.open(); }
  private open() {
    this.ctx = new AudioContext({ latencyHint: this.latency === "interactive" ? 0 : "balanced" });
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.2;
    this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
    this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 2048;
    this.master.connect(limiter).connect(this.analyser).connect(this.ctx.destination);
    const bus = (b: Bus) => { const g = this.ctx.createGain(); g.gain.value = this.volumes[b]; g.connect(this.master); return g; };
    this.buses = { performance: bus("performance"), accompaniment: bus("accompaniment"), metronome: bus("metronome"), voice: bus("voice") };
  }
  /** A new way out for the sound, with the same recordings and a clock that goes on from where it was. */
  reopen() {
    const old = this.ctx; this.before = this.now(); this.pedal = false; this.voices.clear(); this.held.clear(); this.sustained.clear();
    this.open(); void old.close().catch(() => {}); return this.resume();
  }
  /**
   * On iPhone and iPad, when the way out changes (a piano is plugged in, a call comes in) the sound may stop for good
   * while it still says that it is running. The clock tells: if it does not move, it is opened again.
   */
  async mend(ms = 300, wake = false) {
    if (this.resting && !wake) return false; this.resting = false;
    const { ctx } = this, was = ctx.currentTime;
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    await new Promise((ok) => setTimeout(ok, ms));
    if (ctx !== this.ctx || ctx.currentTime > was) return false;
    await this.reopen(); return true;
  }
  setVolume(bus: Bus, v: number) { this.volumes[bus] = Math.max(0, Math.min(1, v)) ** 1.6; this.buses[bus].gain.setTargetAtTime(this.volumes[bus], this.ctx.currentTime, 0.015); }
  /** The middle layer first, so there is sound at once; the others follow. */
  load(): Promise<void> {
    return (this.loading ??= (async () => {
      for (const layer of [LAYERS[1], LAYERS[0], LAYERS[2]]) {
        await Promise.all(ROOTS.map(async (root) => {
          const r = await fetch(this.url(`piano/${layer.v}/${root}.${SOUNDS}`));
          if (!r.ok) throw new Error(`Piano sample ${layer.v}/${root}: ${r.status}`);
          this.buffers.set(`${layer.v}:${root}`, await this.ctx.decodeAudioData(await r.arrayBuffer()));
        }));
        this.ready = true;
      }
    })());
  }
  get loaded() { return this.buffers.size; }
  now() { this.asked = performance.now(); if (this.resting) void this.resume(); return this.before + this.ctx.currentTime; }
  /** Never waits for long: an interrupted sound may take forever to answer. */
  async resume() { this.resting = false; if (this.ctx.state !== "running") await Promise.race([this.ctx.resume(), new Promise<void>((ok) => setTimeout(ok, 1000))]); }
  /** What the sound card adds, in milliseconds. */
  get latencyMs() { return Math.round(1000 * ((this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0))); }

  private voice(midi: number, vel: number, at: number, bus: Bus, live: boolean): Voice | null {
    const layer = LAYERS.find((l) => vel < l.upTo) ?? LAYERS[2];
    const root = ROOTS.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
    const buffer = this.buffers.get(`${layer.v}:${root}`) ?? this.buffers.get(`10:${root}`);
    if (!buffer) return null;
    this.onSound?.();
    if (this.voices.size >= MAX_VOICES) { const old = [...this.voices].sort((a, b) => Number(a.live) - Number(b.live) || a.start - b.start)[0]; this.kill(old, this.ctx.currentTime); }
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = buffer; src.playbackRate.value = 2 ** ((midi - root) / 12);
    const level = 0.62 * (Math.max(6, vel) / layer.mid) ** 1.1 * (layer.v === 4 ? 0.8 : 1);
    const t = Math.max(at - this.before, this.ctx.currentTime);
    gain.gain.setValueAtTime(Math.min(1.25, level), t);
    src.connect(gain).connect(this.buses[bus]); src.start(t);
    const v: Voice = { src, gain, midi, start: t, end: Infinity, live, bus };
    this.voices.add(v);
    src.onended = () => { this.voices.delete(v); this.sustained.delete(v); if (this.held.get(midi) === v) this.held.delete(midi); gain.disconnect(); };
    return v;
  }
  private kill(v: Voice, at: number, release = 0.16) {
    const t = Math.max(at, this.ctx.currentTime, v.start + 0.03);
    if (v.end <= t) return;
    v.end = t;
    v.gain.gain.setTargetAtTime(0, t, release / 3);
    try { v.src.stop(t + release * 2.2); } catch { /* already stopped */ }
  }
  play(midi: number, vel: number, at: number, seconds: number, bus: Bus) {
    const v = this.voice(midi, vel, at, bus, false);
    if (v) this.kill(v, v.start + Math.max(0.06, seconds), midi < 40 ? 0.26 : 0.18);
  }
  noteOn(midi: number, vel: number) {
    const prev = this.held.get(midi);
    if (prev) this.kill(prev, this.ctx.currentTime, 0.06);
    const v = this.voice(midi, vel, this.now(), "performance", true);
    if (v) this.held.set(midi, v);
  }
  noteOff(midi: number) {
    const v = this.held.get(midi);
    if (!v) return;
    this.held.delete(midi);
    if (this.pedal) this.sustained.add(v); else this.kill(v, this.ctx.currentTime);
  }
  sustain(down: boolean) {
    this.pedal = down;
    if (!down) { for (const v of this.sustained) this.kill(v, this.ctx.currentTime, 0.22); this.sustained.clear(); }
  }
  decode(b: ArrayBuffer) { return this.ctx.decodeAudioData(b); }
  /** A recording from beginning to end. It also ends if the sound has to be opened again half way. */
  speak(whole: AudioBuffer, rate = 1) {
    let buffer = whole; if (rate !== 1) { const x = stretch(whole.getChannelData(0), rate, whole.sampleRate); buffer = this.ctx.createBuffer(1, x.length, whole.sampleRate); buffer.copyToChannel(x, 0); }
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain(), { ctx } = this; src.buffer = buffer; src.connect(gain).connect(this.buses.voice);
    let over = () => {}; const ended = new Promise<void>((ok) => { const id = setTimeout(ok, buffer.duration * 1000 + 1500); over = () => { clearTimeout(id); ok(); }; }); src.onended = () => { gain.disconnect(); over(); }; src.start(); this.onSound?.(); this.speaking++; void ended.then(() => { this.speaking--; });
    return { ended, stop: () => { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); try { src.stop(ctx.currentTime + 0.1); } catch { /* it had ended */ } over(); } };
  }
  click(at: number, strong: boolean) {
    this.onSound?.();
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = Math.max(at - this.before, this.ctx.currentTime);
    o.type = "triangle"; o.frequency.setValueAtTime(strong ? 1760 : 1175, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.7 : 0.42, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g).connect(this.buses.metronome); o.start(t); o.stop(t + 0.08);
    o.onended = () => g.disconnect();
  }
  /** Stops all that is sounding or scheduled, except the keys the player holds. */
  silence() { for (const v of this.voices) if (!v.live) { v.end = Infinity; this.kill(v, this.ctx.currentTime, 0.06); if (v.start > this.ctx.currentTime) { try { v.src.stop(this.ctx.currentTime); } catch { /* not started */ } } } }
  panic() { this.pedal = false; for (const v of this.voices) { v.end = Infinity; this.kill(v, this.ctx.currentTime, 0.05); } this.held.clear(); this.sustained.clear(); }
  /** Peak of what is leaving right now, for the sound check and the tests. */
  peak() { const a = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(a); return a.reduce((m, x) => Math.max(m, Math.abs(x)), 0); }
}
