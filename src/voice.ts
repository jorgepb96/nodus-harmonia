/** The voice that reads the lessons: one thing at a time, and quiet as soon as the app has something to play. */
import { useSyncExternalStore } from "react";
import { out, synth } from "./audio";
import type { Language } from "../shared/api";
import { voiceKey, VOICES, type VoiceLanguage } from "./music/spoken";

const FORMAT = import.meta.env?.VITE_SOUNDS ?? "ogg";
export const hasVoice = (l: Language): l is VoiceLanguage => (VOICES as Language[]).includes(l);
class Reader {
  /** From when it is asked to read until it ends or is cut short. */
  busy = false;
  /** What it has said, for the tests. */
  said = 0;
  private turn = 0;
  private cut: (() => void) | null = null;
  private waiting: (() => void)[] = [];
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  private set(busy: boolean) { if (this.busy === busy) return; this.busy = busy; out.reading = busy; for (const f of this.subs) f(); if (!busy) for (const f of this.waiting.splice(0)) f(); }
  /** Reads a text of the course. Without its recording, it says nothing. */
  async say(text: string, lang: VoiceLanguage, wait = 250) {
    this.stop(); const turn = ++this.turn; this.set(true);
    try {
      const [r] = await Promise.all([fetch(new URL(`voice/${lang}/${voiceKey(text)}.${FORMAT}`, document.baseURI)), new Promise((ok) => setTimeout(ok, wait)), synth.resume()]);
      // A page that answers with itself when a file is missing is not a recording either.
      if (turn !== this.turn || !r.ok || r.headers.get("content-type")?.startsWith("text/html")) return;
      const sound = await synth.decode(await r.arrayBuffer()); if (turn !== this.turn) return;
      const { ended, stop } = synth.speak(sound); this.cut = stop; this.said++; await ended;
    } catch { /* the text is on the screen */ } finally { if (turn === this.turn) { this.cut = null; this.set(false); } }
  }
  stop() { this.turn++; this.cut?.(); this.cut = null; this.set(false); }
  /** When it has finished, or now if it is quiet. */
  quiet(): Promise<void> { return this.busy ? new Promise((ok) => this.waiting.push(ok)) : Promise.resolve(); }
}
export const voice = new Reader();
out.onPlay = () => { if (voice.busy) voice.stop(); };
export const useReading = () => useSyncExternalStore(voice.subscribe, () => voice.busy);

