/** Listening from anywhere in the app: one score at a time, a preview or the whole piece. */
import { useSyncExternalStore } from "react";
import { out, synth } from "./audio";
import { Engraver, layoutOptions } from "./engine/score";
import { Player } from "./engine/player";
import type { ScoreModel } from "./engine/model";
import { rangeFor } from "./engine/fit";
import { isExample } from "./music/examples";
import { isStudy, studyXml } from "./music/studies";
import type { Found, Version } from "./music/library";

export async function readScore(v: { id: string }): Promise<Uint8Array> {
  if (v.id.startsWith("my-")) return window.harmonia.call("importRead", { id: v.id });
  if (isStudy(v.id)) return new TextEncoder().encode(studyXml(v.id));
  const r = await fetch(new URL(isExample(v.id) ? `library/ai/${v.id}.mxl` : `library/scores/${v.id}.mxl`, document.baseURI));
  if (!r.ok) throw new Error(`${v.id}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}
export type Part = "preview" | "full";
interface State { found: Found | null; loading: boolean; playing: boolean; part: Part; speed: number; error: string | null }
const PREVIEW_MS = 25000;
class Listen {
  state: State = { found: null, loading: false, playing: false, part: "preview", speed: 1, error: null };
  readonly player = new Player(out);
  private engraver: Engraver | null = null;
  private subs = new Set<() => void>();
  private turn = 0;
  queue: Found[] = [];
  /** The player's keys: what is heard is what will be played. */
  piano: Parameters<typeof rangeFor>[0] = { piano: 0, asWritten: [] };
  private keys = "";
  constructor() { this.player.onEnd = () => { this.player.seek(this.player.startMs); this.set({ playing: false }); }; }
  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
  snapshot = () => this.state;
  private set(p: Partial<State>) { this.state = { ...this.state, ...p }; for (const f of this.subs) f(); }
  async open(found: Found, part: Part = this.state.part, queue?: Found[]) {
    if (queue) this.queue = queue;
    const turn = ++this.turn; this.player.pause();
    const fit = rangeFor(this.piano, found.version.id), keys = String(fit);
    if (this.state.found?.version.id === found.version.id && keys === this.keys && this.player.model && !this.state.error) { this.set({ part, found }); this.range(part); this.play(); return; }
    this.set({ found, loading: true, playing: false, part, error: null }); this.keys = keys;
    try {
      await synth.resume();
      const data = await readScore(found.version);
      this.engraver ??= new Engraver();
      const { model } = await this.engraver.load(data, { ...layoutOptions(1200, 30) }, false, fit);
      if (turn !== this.turn) return;
      this.player.load(model); this.range(part); this.player.set({ speed: this.state.speed, hands: model.hands });
      this.set({ loading: false }); this.play();
    } catch (e) { if (turn === this.turn) this.set({ loading: false, error: e instanceof Error ? e.message : String(e) }); }
  }
  private range(part: Part) { this.player.set({ range: part === "preview" && this.player.model ? previewOf(this.player.model) : null }); }
  setPart(part: Part) { const was = this.state.playing; this.player.pause(); this.range(part); this.set({ part, playing: false }); if (was) this.play(); }
  setSpeed(speed: number) { this.player.set({ speed }); this.set({ speed }); }
  play() { if (!this.player.model) return; void synth.resume(); this.player.play(); this.set({ playing: true }); }
  pause() { this.player.pause(); this.set({ playing: false }); }
  toggle() { if (this.state.playing) this.pause(); else if (this.player.model && !this.state.error) this.play(); else if (this.state.found) void this.open(this.state.found); }
  step(d: 1 | -1) {
    const i = this.queue.findIndex((f) => f.version.id === this.state.found?.version.id);
    const next = this.queue[i + d];
    if (i >= 0 && next) void this.open(next); else { this.player.seek(this.player.startMs); }
  }
  close() { this.turn++; this.player.pause(); this.set({ found: null, playing: false, loading: false, error: null }); }
}
export function previewOf(m: ScoreModel) { let to = 0; while (to + 1 < m.measures.length && m.measures[to + 1].ms < PREVIEW_MS) to++; return { from: 0, to }; }
export const listen = new Listen();
export const useListen = () => useSyncExternalStore(listen.subscribe, listen.snapshot);
export const sameVersion = (v: Version) => listen.state.found?.version.id === v.id;
