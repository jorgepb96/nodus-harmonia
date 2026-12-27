/** The voice that reads the lessons: one thing at a time, and quiet as soon as the app has something to play. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { out, synth } from "./audio";
import type { Language } from "../shared/api";
import { useLanguage } from "./i18n";
import { cue, named, way, type Cue } from "./music/coach";
import type { Text } from "./music/lesson";
import { useApp } from "./state";
import { NATIVE } from "./device";
import { hushAside, speakAside } from "./web/midi";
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
  private async load(text: string, lang: VoiceLanguage) {
    const path = `voice/${lang}/${voiceKey(text)}.${FORMAT}`, r = await fetch(new URL(path, document.baseURI));
    // A page that answers with itself when a file is missing is not a recording either.
    return !r.ok || r.headers.get("content-type")?.startsWith("text/html") ? null : { path, sound: await synth.decode(await r.arrayBuffer()) };
  }
  /** Reads a text of the course, or several in a row. Without its recording, it says nothing. Tells whether it got to the end. */
  async say(text: string | string[], lang: VoiceLanguage, wait = 250): Promise<boolean> {
    this.stop(); const turn = ++this.turn; let read = false; this.set(true);
    try {
      const [sounds] = await Promise.all([Promise.all([text].flat().map((x) => this.load(x, lang).catch(() => null))), new Promise((ok) => setTimeout(ok, wait)), synth.resume()]);
      for (const x of sounds) {
        if (turn !== this.turn) return false; if (!x) continue; const { path, sound } = x;
        if (NATIVE) {
          this.cut = hushAside; let id: ReturnType<typeof setTimeout> | undefined; const late = new Promise<boolean>((ok) => { id = setTimeout(() => ok(true), sound.duration / out.voiceRate * 1000 + 2500); });
          const aside = await Promise.race([speakAside(path, out.voiceRate, out.volumes.voice ** 1.6), late]); clearTimeout(id); if (turn !== this.turn) return false; if (aside) { this.said++; read = true; continue; }
        }
        const { ended, stop } = synth.speak(sound, out.voiceRate); this.cut = stop; this.said++; await ended; read = true;
      }
      return read && turn === this.turn;
    } catch { return false; /* the text is on the screen */ } finally { if (turn === this.turn) { this.cut = null; this.set(false); } }
  }
  stop() { this.turn++; this.cut?.(); this.cut = null; this.set(false); }
  /** When it has finished, or now if it is quiet. */
  quiet(): Promise<void> { return this.busy ? new Promise((ok) => this.waiting.push(ok)) : Promise.resolve(); }
}
export const voice = new Reader();
out.onPlay = () => { if (voice.busy) voice.stop(); };
export const useReading = () => useSyncExternalStore(voice.subscribe, () => voice.busy);


/** Says to the player, if they want to be cheered on, what the screen shows them. */
export function useTell() {
  const { settings } = useApp(), lang = useLanguage(), on = settings.cheer && hasVoice(lang);
  return useCallback((texts: (Text | null | undefined)[], wait = 350) => { const l = texts.filter((x) => !!x); if (on && l.length && hasVoice(lang)) void voice.say(l.map((x) => x[lang === "es" ? 0 : 1]), lang, wait); }, [on, lang]);
}
/** A microphone without headphones would not hear the player while the voice speaks: in the middle of a passage, it keeps quiet. */
export const mayInterrupt = () => !(out.listening && !out.headphones);
/** What is said when it is done: chosen once, and read aloud. */
export function useCheer(done: boolean, kind: () => Cue, also?: Text | null): Text | null {
  const tell = useTell(), was = useRef(done), [text, set] = useState<Text | null>(null), now = useRef({ kind, also, tell }); now.current = { kind, also, tell };
  useEffect(() => { if (!done || was.current) return; was.current = true; const x = cue(now.current.kind()); set(x); now.current.tell([x, now.current.also], 500); }, [done]);
  return text;
}
/** Playing along in a passage: the second slip in the same place gets a word of help. */
export function useHelp() {
  const tell = useTell(), slips = useRef(0);
  return useCallback((midi: number | null, wanted: readonly number[] = []) => { if (midi === null) { slips.current = 0; return; } if (++slips.current % 3 !== 2 || !mayInterrupt() || wanted.includes(midi)) return; tell([named(midi), way(midi, wanted)], 150); }, [tell]);
}
