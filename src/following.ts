/** Where an example that is being listened to has got to, so that the page that shows it can follow it with its line. */
import { useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from "react";
import { out } from "./audio";
import { msAt, type ScoreModel } from "./engine/model";
import { Sheet } from "./engine/sheet";
import { toSound, type Example } from "./music/notation";

/** Two ways of writing the same notes at the same moments are the same tune: fingers, clefs and speed do not matter. */
export const tuneOf = (x: Example) => toSound(x).flatMap((n) => n.midi.map((m) => `${n.at.toFixed(2)}:${m}`)).sort().join();
class Following {
  private now: { tune: string; beat: number; t0: number; map?: (beat: number) => number } | null = null;
  private subs = new Set<() => void>();
  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  private set(x: Following["now"]) { if (this.now === x) return; this.now = x; for (const f of this.subs) f(); }
  get on() { return this.now !== null; }
  tune = () => this.now?.tune ?? null;
  /** To be called right after `playSequence`; `map` is for what is not played in the order it is written. */
  begin(x: Example, beat: number, map?: (beat: number) => number, from = 0) { this.set({ tune: tuneOf(x), beat, t0: out.now() + 0.08 - from * beat, map }); }
  /** The beat it has got to. */
  get beat() { return this.now ? Math.max(0, (out.now() - this.now.t0) / this.now.beat) : 0; }
  stop() { this.set(null); }
  /** In milliseconds of this score, or nothing if it is not what sounds. */
  at(tune: string, model: ScoreModel): number | null {
    const n = this.now; if (!n || n.tune !== tune) return null;
    const beat = Math.max(0, (out.now() - n.t0) / n.beat), q = n.map ? n.map(beat) : beat;
    if (q >= model.totalQ || q < 0) { this.stop(); return null; }
    return msAt(model, q);
  }
}
export const following = new Following();
out.onSilence = () => following.stop();
export const useTune = (x: Example) => { const key = JSON.stringify(x); return useMemo(() => tuneOf(JSON.parse(key) as Example), [key]); };
export const useFollowed = (tune: string) => useSyncExternalStore(following.subscribe, () => following.tune() === tune);
export const soundingAt = (model: ScoreModel, ms: number) => model.notes.filter((n) => n.ms <= ms && n.ms + n.dms > ms);

/** The line over a score that is only shown. */
export function useLine(root: RefObject<HTMLElement>, model: ScoreModel | null, on: boolean, at: (model: ScoreModel) => number | null) {
  const where = useRef(at); where.current = at;
  useEffect(() => {
    const el = root.current; if (!on || !model || !el) return;
    const s = new Sheet(el, el, model); let raf = 0, width = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop); const ms = where.current(model);
      if (ms === null) { s.hideCursor(); s.next([]); return; }
      if (el.clientWidth !== width) { width = el.clientWidth; s.forget(); }
      s.place(ms, true, false); s.next(soundingAt(model, ms).map((n) => n.id));
    };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); s.hideCursor(); s.next([]); };
  }, [root, model, on]);
}
