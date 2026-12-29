/** The one synth and the one MIDI connection of the window, and where each sound goes. */
import { nowPlaying } from "./web/nowPlaying";
import { MidiHub, type MidiMessage } from "./engine/midi";
import { Synth, type AudioOut, type Bus } from "./engine/synth";
import type { Settings } from "../shared/api";
import { NATIVE } from "./device";
import { lookForPianos, onRoute, throughSpeaker } from "./web/midi";

export const hub = new MidiHub();
export const synth = new Synth((p) => new URL(p, document.baseURI).href);
export interface KeyEvent { type: "on" | "off"; midi: number; vel: number; time: number; source: "piano" | "screen" | "mic"; /** With the letters of the computer. */ typed?: boolean }

class Router implements AudioOut {
  output: Settings["output"] = "computer";
  echo = true;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private last = new Map<number, number>();
  private count = 0;
  /** A microphone is on. Without headphones it would hear the app too, so the accompaniment waits its turn. */
  listening = false; headphones = false; hush = false;
  /** The voice of the lesson is on: the microphone would take it for notes. */
  reading = false;
  /** How fast it reads: 1 is as it was recorded. */
  voiceRate = 1;
  /** The app is about to play something. */
  onPlay: (() => void) | null = null;
  /** Everything has been cut short. */
  onSilence: (() => void) | null = null;
  onSound: ((midi: number, wait: number, seconds: number) => void) | null = null;
  volumes: Settings["volumes"] = { performance: 1, accompaniment: 1, metronome: 1, voice: 1 };
  /** With no piano listening, "through the piano" would be silence. */
  get toPiano() { return this.output !== "computer" && hub.canSend; }
  get toComputer() { return this.output !== "piano" || !hub.canSend; }
  now() { return synth.now(); }
  /** How late the player hears what the app plays. The metronome always sounds here, so the piano waits for it. */
  get latencyMs() { return synth.latencyMs; }
  play(midi: number, vel: number, at: number, seconds: number, bus: Bus) {
    this.onPlay?.();
    if (this.listening && !this.headphones) { if (this.hush && bus === "accompaniment") return; this.onSound?.(midi, at - synth.now(), seconds); }
    if (this.toComputer) synth.play(midi, vel, at, seconds, bus);
    if (!this.toPiano) return;
    // Sent at its moment and not before: what is already in the cable cannot be called back when pausing.
    const wait = Math.max(0, (at - synth.now()) * 1000 + synth.latencyMs), token = ++this.count, v = vel * (0.35 + 0.65 * this.volumes[bus]);
    this.later(wait, () => { this.last.set(midi, token); hub.noteOn(midi, v); });
    this.later(wait + Math.max(40, seconds * 1000), () => { if (this.last.get(midi) === token) hub.noteOff(midi); });
  }
  private later(ms: number, f: () => void) { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
  click(at: number, strong: boolean) { this.onPlay?.(); if (this.listening && !this.headphones) this.onSound?.(strong ? 93 : 86, at - synth.now(), 0.1); synth.click(at, strong); }
  silence() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.last.clear(); synth.silence(); hub.silence(); this.onSilence?.(); }
}
export const out = new Router();

const PEDALS = "harmonia.pedals", pedalsSeen = (): string[] => { try { return JSON.parse(localStorage.getItem(PEDALS) ?? "[]") as string[]; } catch { return []; } };
/** Every key pressed, wherever it comes from: the piano, the screen or the computer's keys. */
class Keys {
  readonly down = new Map<number, number>();
  private listeners = new Set<(e: KeyEvent) => void>();
  /** What the lesson or the score waits for, for whoever has to guess it by ear. */
  onExpect: ((now: number[], soon: number[]) => void) | null = null;
  private expected = "";
  expect(now: number[], soon: number[] = []) { if (!this.onExpect) { this.expected = ""; return; } const k = `${now}|${soon}`; if (k !== this.expected) { this.expected = k; this.onExpect(now, soon); } }
  /** A piano on a cable has been heard: it knows better than the microphone what was played. */
  private cable = false;
  private pedals = new Set<(down: boolean, time: number) => void>();
  on(f: (e: KeyEvent) => void) { this.listeners.add(f); return () => void this.listeners.delete(f); }
  onPedal(f: (down: boolean, time: number) => void) { this.pedals.add(f); return () => void this.pedals.delete(f); }
  press(midi: number, vel = 84, source: KeyEvent["source"] = "screen", time = performance.now(), typed = false) {
    if (source === "piano") this.cable = true; else if (source === "mic" && this.cable && hub.connected) return;
    if (midi < 21 || midi > 108 || (source === "mic" && out.reading && !out.headphones)) return;
    void synth.resume();
    this.down.set(midi, vel);
    // The piano already sounds by itself: the computer only joins in when asked to.
    if (source === "mic") { /* it sounds in the room */ } else if (source === "piano" ? out.echo && out.toComputer : out.toComputer) synth.noteOn(midi, vel);
    if (source === "screen" && out.toPiano) hub.noteOn(midi, vel);
    for (const f of this.listeners) f({ type: "on", midi, vel, time, source, typed });
  }
  release(midi: number, source: KeyEvent["source"] = "screen", time = performance.now()) {
    if (!this.down.delete(midi)) return;
    synth.noteOff(midi);
    if (source === "screen" && out.toPiano) hub.noteOff(midi);
    for (const f of this.listeners) f({ type: "off", midi, vel: 0, time, source });
  }
  /** Whether this piano has ever sent its pedal: without that, a pedal that was not pressed cannot be told from one that is not there. */
  get hasPedal() { return hub.inputName !== null && pedalsSeen().includes(hub.inputName); }
  pedal(down: boolean, time: number) { if (down && hub.inputName && !this.hasPedal) try { localStorage.setItem(PEDALS, JSON.stringify([...pedalsSeen(), hub.inputName].slice(-20))); } catch { /* only a memory */ } synth.sustain(down); for (const f of this.pedals) f(down, time); }
}
export const keys = new Keys();
hub.onMessage((m: MidiMessage) => {
  if (m.type === "on") keys.press(m.midi, m.vel, "piano", m.time);
  else if (m.type === "off") keys.release(m.midi, "piano", m.time);
  else keys.pedal(m.down, m.time);
});
export function applySound(s: Settings) {
  if (out.output !== s.output) out.silence();
  out.output = s.output; out.echo = s.echoKeys; out.volumes = s.volumes; out.voiceRate = s.voiceRate ?? 1;
  // The voice comes out of this device, unless they prefer the sound card a piano with a cable also is. The rest of what the page plays goes wherever iOS says: see speak in Midi.swift.
  // Only here: the piano keeps quiet and the app plays its keys. If the app does not play them either, somebody has to.
  hub.local(!(s.output === "computer" && s.echoKeys)); throughSpeaker(s.voiceOut !== "piano");
  for (const b of ["performance", "accompaniment", "metronome", "voice"] as const) synth.setVolume(b, s.volumes[b]);
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => hub.rest(true)); window.addEventListener("pageshow", () => hub.rest(false));
  if (NATIVE) {
    synth.onSound = nowPlaying(() => synth.busy, () => synth.rest());
    let busy = false; const mend = (wake = false) => { if (busy || document.visibilityState !== "visible") return; busy = true; void synth.mend(300, wake).finally(() => { busy = false; }); };
    document.addEventListener("visibilitychange", () => { hub.rest(document.visibilityState !== "visible"); mend(true); if (document.visibilityState === "visible") void lookForPianos(); });
    onRoute(() => { mend(); void lookForPianos(); }); setInterval(() => mend(), 2500);
  }
}
/** Plays a few notes at once or in a row, or what is left of them `from` a beat on: lessons, exercises and the sound check. */
export function playSequence(notes: { midi: number | number[]; at: number; len: number; vel?: number }[], beat = 0.5, from = 0): number {
  void synth.resume();
  const t0 = out.now() + 0.08; let end = 0;
  for (const n of notes) if (n.at >= from - 0.01) for (const m of [n.midi].flat()) { out.play(m, n.vel ?? 78, t0 + (n.at - from) * beat, n.len * beat * 0.95, "accompaniment"); end = Math.max(end, (n.at + n.len - from) * beat); }
  return end * 1000 + 80;
}

/** The computer's keyboard as a piano: two rows, like a piano's own two. */
export const TYPING: Record<string, number> = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16 };
export const typing = { base: 60 };
export function bindTyping(): () => void {
  const held = new Map<string, number>();
  const busy = (e: KeyboardEvent) => e.metaKey || e.ctrlKey || e.altKey || (e.target instanceof HTMLElement && (e.target.closest("input:not([type=range]):not([type=checkbox]),textarea,select,[contenteditable]") !== null));
  const down = (e: KeyboardEvent) => {
    if (e.repeat || busy(e)) return;
    if (e.code === "KeyZ" || e.code === "KeyX") { typing.base = Math.max(24, Math.min(84, typing.base + (e.code === "KeyZ" ? -12 : 12))); window.dispatchEvent(new Event("harmonia-octave")); return; }
    const k = TYPING[e.code];
    if (k === undefined) return;
    held.set(e.code, typing.base + k); keys.press(typing.base + k, 84, "screen", e.timeStamp, true);
  };
  const up = (e: KeyboardEvent) => { const m = held.get(e.code); if (m !== undefined) { held.delete(e.code); keys.release(m, "screen", e.timeStamp); } };
  const blur = () => { for (const m of held.values()) keys.release(m); held.clear(); };
  window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", blur);
  return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
}
