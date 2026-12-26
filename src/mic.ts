/** The microphone as one more way in: what an acoustic piano plays arrives as if it came from a keyboard. Nothing is recorded or sent. */
import { useSyncExternalStore } from "react";
import type { Settings } from "../shared/api";
import { keys, out } from "./audio";
import { Ear, EAR_RATE } from "./engine/ear";
import { audioSession } from "./web/midi";

export interface MicState { on: boolean; starting: boolean; error: "" | "denied" | "missing" | "failed"; name: string; devices: { id: string; name: string }[] }
class Mic {
  state: MicState = { on: false, starting: false, error: "", name: "", devices: [] };
  private ear: Ear | null = null; private ctx: AudioContext | null = null; private stream: MediaStream | null = null; private want = "off"; private turn = 0;
  private watchers = new Set<() => void>(); private lags: number[] = [];
  onState = (f: () => void) => { this.watchers.add(f); return () => void this.watchers.delete(f); };
  private set(p: Partial<MicState>) { this.state = { ...this.state, ...p }; for (const f of this.watchers) f(); }
  get level() { return this.ear?.level ?? 0; }
  configure(s: Settings["mic"]) {
    out.headphones = s.headphones; if (this.ear) this.ear.options = { sensitivity: s.sensitivity };
    const want = s.on ? `${s.device}` : "off"; if (want === this.want) return; this.want = want;
    if (s.on) void this.start(s); else this.stop();
  }
  retry(s: Settings["mic"]) { this.want = "off"; this.configure(s); }
  private stop() {
    this.turn++; for (const t of this.stream?.getTracks() ?? []) t.stop(); void this.ctx?.close().catch(() => {}); this.stream = null; this.ctx = null; this.ear = null; out.listening = false; out.onSound = null; keys.onExpect = null; audioSession(false);
    this.set({ on: false, starting: false, error: "", name: "" });
  }
  private async start(s: Settings["mic"]) {
    this.stop(); const turn = this.turn; this.set({ starting: true });
    try {
      if (!(await window.harmonia.call("micAccess"))) throw new DOMException("denied", "NotAllowedError");
      audioSession(true);
      // The clean-up meant for voices would eat the piano's long notes.
      const clean = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: s.device ? { ...clean, deviceId: { exact: s.device } } : clean }).catch((e: DOMException) => { if (s.device && ["OverconstrainedError", "NotFoundError"].includes(e.name)) return navigator.mediaDevices.getUserMedia({ audio: clean }); throw e; });
      if (turn !== this.turn) { for (const t of stream.getTracks()) t.stop(); return; }
      const ctx = new AudioContext({ sampleRate: EAR_RATE, latencyHint: "interactive" }); this.stream = stream; this.ctx = ctx; await ctx.audioWorklet.addModule(new URL("ear-worklet.js", document.baseURI)); if (turn !== this.turn) return;
      const track = stream.getAudioTracks()[0], delay = ((track.getSettings() as { latency?: number }).latency ?? 0.01) * 1000; let begin = -1; this.lags = [];
      const ear = new Ear((n) => { const at = begin + n.at * 1000 + this.lag() - delay; keys.press(n.midi, n.vel, "mic", at); setTimeout(() => keys.release(n.midi, "mic"), 260); }, { sensitivity: s.sensitivity }); this.ear = ear;
      const source = ctx.createMediaStreamSource(stream), node = new AudioWorkletNode(ctx, "harmonia-ear", { numberOfOutputs: 0 }); source.connect(node);
      let sample = 0; node.port.onmessage = (e: MessageEvent<{ first: number; block: Float32Array }>) => {
        // Messages may wait; the quickest of the last ones tells when the sound was really there.
        const end = ((e.data.first + 512) / EAR_RATE) * 1000; if (begin < 0) begin = (e.data.first / EAR_RATE) * 1000 - (sample / EAR_RATE) * 1000; sample += 512;
        this.lags.push(performance.now() - end); if (this.lags.length > 200) this.lags.shift(); ear.push(e.data.block);
      };
      track.onended = () => { if (turn === this.turn) { this.stop(); this.want = "off"; this.set({ error: "missing" }); } };
      keys.onExpect = (now, soon) => ear.expect(now, soon); out.onSound = (midi, wait) => { setTimeout(() => ear.mask(midi), Math.max(0, wait * 1000 - 40)); }; out.listening = true;
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId !== "default").map((d) => ({ id: d.deviceId, name: d.label }));
      await ctx.resume(); if (turn === this.turn) this.set({ on: true, starting: false, name: track.label, devices });
    } catch (e) { if (turn !== this.turn) return; this.stop(); const name = (e as DOMException).name; this.set({ error: name === "NotAllowedError" ? "denied" : name === "NotFoundError" ? "missing" : "failed" }); console.warn(e); }
  }
  private lag() { return this.lags.length ? Math.min(...this.lags) : 0; }
}
export const mic = new Mic();
export const useMic = () => useSyncExternalStore(mic.onState, () => mic.state);
