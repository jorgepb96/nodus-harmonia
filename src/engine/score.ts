import type { ScoreModel } from "./model";
import type { Analysis } from "./difficulty";
import type { Annotation } from "../../shared/annotations";
export interface Layout { pages: string[] }

/** One engraver per open score: importing in the background never disturbs the page being played. */
export class Engraver {
  private worker = new Worker(new URL("./score.worker.ts", import.meta.url), { type: "module" });
  private n = 0;
  private waiting = new Map<number, { ok: (x: never) => void; bad: (e: Error) => void }>();
  constructor() {
    this.worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
      const w = this.waiting.get(e.data.id);
      this.waiting.delete(e.data.id);
      if (e.data.error !== undefined) w?.bad(new Error(e.data.error)); else w?.ok(e.data.result as never);
    };
    this.worker.onerror = (e) => { for (const w of this.waiting.values()) w.bad(new Error(e.message || "engraver")); this.waiting.clear(); };
  }
  private ask<T>(m: Record<string, unknown>): Promise<T> {
    const id = ++this.n;
    return new Promise<T>((ok, bad) => { this.waiting.set(id, { ok: ok as (x: never) => void, bad }); this.worker.postMessage({ id, ...m }); });
  }
  /** With `range`, what goes beyond those keys is moved to where they are. */
  load(data: Uint8Array, options: Record<string, unknown>, fingers = false, range: readonly [number, number] | null = null, own: Annotation[] = []) { return this.ask<{ model: ScoreModel } & Layout>({ op: "load", data, options, fingers, range, own }); }
  /** Writes the worked-out fingers on the page, or takes them off. */
  fingers(on: boolean) { return this.ask<Layout>({ op: "fingers", on }); }
  /** The fingers written by hand, and with them the ones worked out for the rest: one for each note of the model. */
  own(notes: Annotation[]) { return this.ask<Layout & { fingers: number[] }>({ op: "own", notes }); }
  layout(options: Record<string, unknown>) { return this.ask<Layout>({ op: "layout", options }); }
  analyse(data: Uint8Array) { return this.ask<Analysis>({ op: "analyse", data }); }
  /** What a score plays, without drawing it. */
  read(data: Uint8Array) { return this.ask<ScoreModel>({ op: "read", data }); }
  close() { this.worker.terminate(); for (const w of this.waiting.values()) w.bad(new Error("closed")); this.waiting.clear(); }
}
/** Layout for a width in pixels: `size` is the staff size in the engraver's own scale. With `line`, the whole piece goes on one line, as wide as it needs. */
export const layoutOptions = (width: number, size: number, line = false) => ({ scale: size, pageWidth: line ? 2000 : Math.max(600, Math.round((width * 100) / size)), pageHeight: 60000, breaks: line ? "none" : "auto", adjustPageWidth: line });
/** Fixed pages of a size in pixels, as in a book: the lines are spread over the height. */
export const pageOptions = (width: number, height: number, size: number) => ({ scale: size, pageWidth: Math.max(600, Math.round((width * 100) / size)), pageHeight: Math.max(500, Math.round((height * 100) / size)), breaks: "auto", adjustPageWidth: false, adjustPageHeight: false, justifyVertically: true });
