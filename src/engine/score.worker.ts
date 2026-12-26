/** Engraves scores off the main thread, so the keys never wait for the page. */
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { buildModel, type ScoreModel } from "./model.ts";
import { fingerings, printedFingers } from "./fingering.ts";
import { analyse } from "./difficulty.ts";
import { fitScore } from "./fit.ts";

import { ownFingers } from "./pencil.ts";
import type { Annotation } from "../../shared/annotations.ts";

type Req = { id: number; op: "load"; data: Uint8Array; options: Record<string, unknown>; fingers?: boolean; own?: Annotation[]; range?: readonly [number, number] | null } | { id: number; op: "fingers"; on: boolean } | { id: number; op: "own"; notes: Annotation[] } | { id: number; op: "layout"; options: Record<string, unknown> } | { id: number; op: "page"; page: number } | { id: number; op: "analyse" | "read"; data: Uint8Array };
const FIXED = { breaks: "auto", adjustPageHeight: true, header: "none", footer: "none", svgViewBox: true, svgRemoveXlink: true, xmlIdSeed: 1, pageMarginLeft: 40, pageMarginRight: 40, pageMarginTop: 30, pageMarginBottom: 60, spacingSystem: 14, mnumInterval: 1, font: "Leipzig" };
let ready: Promise<VerovioToolkit> | null = null;
const toolkit = () => (ready ??= createVerovioModule({ print() {}, printErr() {} } as never).then((m: unknown) => new VerovioToolkit(m as never)));

function open(tk: VerovioToolkit, data: Uint8Array) {
  const zip = data[0] === 0x50 && data[1] === 0x4b;
  const ok = zip ? tk.loadZipDataBuffer(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer) : tk.loadData(new TextDecoder().decode(data));
  if (!ok || !tk.getPageCount()) throw new Error("unreadable");
}
const modelOf = (tk: VerovioToolkit) => buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch);
/** Which page each bar is on, read from the drawing itself. */
const pagesOf = (tk: VerovioToolkit) => { const out: string[] = []; for (let p = 1; p <= tk.getPageCount(); p++) out.push(tk.renderToSVG(p)); return out; };

/** The open score as it came, and with the fingers that were worked out written on it. */
let plain = "", numbered: Partial<Record<"all" | "own", string>> = {}, drawn = "", wanted = false, mine: Record<string, number> = {};
function finger(model: ScoreModel, mei: string) {
  // What the player writes stands above what is printed, and the rest is worked out around both.
  const all = fingerings(model, new Map([...printedFingers(mei), ...Object.entries(mine)])); for (const n of model.notes) n.finger = all.get(n.id);
  if (mei !== plain) drawn = ""; plain = mei; numbered = {};
}
function draw(tk: VerovioToolkit, on: boolean) {
  wanted = on; const kind = on ? "all" : Object.keys(mine).length ? "own" : null, key = kind ? kind + JSON.stringify(mine) : ""; if (key === drawn) return; drawn = key;
  if (kind && !numbered[kind]) {
    const own = new Set(Object.keys(mine)), printed = printedFingers(plain), hand = new Map(current!.notes.map((n) => [n.id, n])), done = new Set<string>();
    numbered[kind] = (own.size ? plain.replace(/<fing\b[^>]*startid="#([^"]+)"[^>]*>[\s\S]*?<\/fing>/g, (x, id: string) => (own.has(id) ? "" : x)) : plain).replace(/<measure\b[\s\S]*?<\/measure>/g, (bar) => {
      let more = ""; for (const m of bar.matchAll(/<note\b[^>]*xml:id="([^"]+)"/g)) { const n = hand.get(m[1]); if (!n?.finger || done.has(n.id) || (!own.has(n.id) && (kind === "own" || printed.has(n.id)))) continue; done.add(n.id); more += `<fing type="${own.has(n.id) ? "own" : "auto"}" startid="#${n.id}" place="${n.hand === "R" ? "above" : "below"}">${n.finger}</fing>`; }
      return bar.replace("</measure>", more + "</measure>");
    });
  }
  if (!tk.loadData(kind ? numbered[kind]! : plain)) throw new Error("unreadable");
}
let current: ScoreModel | null = null;
let queue: Promise<unknown> = Promise.resolve();
self.onmessage = (e: MessageEvent<Req>) => {
  const r = e.data;
  queue = queue.then(async () => {
    try {
      const tk = await toolkit();
      let result: unknown;
      if (r.op === "load") { tk.setOptions({ ...FIXED, ...r.options } as never); open(tk, r.data); let mei = tk.getMEI({}); current = modelOf(tk); const fitted = r.range ? fitScore(mei, current, r.range) : null; if (fitted) { if (!tk.loadData(fitted)) throw new Error("unreadable"); mei = tk.getMEI({}); current = modelOf(tk); } mine = ownFingers(current, r.own ?? []); plain = ""; finger(current, mei); draw(tk, Boolean(r.fingers)); result = { model: current, pages: pagesOf(tk) }; }
      else if (r.op === "layout") { tk.setOptions({ ...FIXED, ...r.options } as never); tk.redoLayout({}); result = { pages: pagesOf(tk) }; }
      else if (r.op === "fingers") { draw(tk, r.on); result = { pages: pagesOf(tk) }; }
      else if (r.op === "own") { mine = ownFingers(current!, r.notes); finger(current!, plain); draw(tk, wanted); result = { pages: pagesOf(tk), fingers: current!.notes.map((n) => n.finger ?? 0) }; }
      else if (r.op === "page") result = tk.renderToSVG(r.page);
      else { tk.setOptions(FIXED as never); open(tk, r.data); const model = modelOf(tk); result = r.op === "read" ? model : analyse(model); }
      self.postMessage({ id: r.id, result });
    } catch (x) { self.postMessage({ id: r.id, error: x instanceof Error ? x.message : String(x) }); }
  });
};
