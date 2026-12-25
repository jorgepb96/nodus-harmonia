/** From a PDF or photographs to MusicXML. Everything happens in this computer. */
import type { FileIn } from "../music/importer";
import { toMusicXml, type Read } from "./musicxml";
import type { Said } from "./omr.worker";
import type { Grey } from "./page";
export const isPicture = (name: string) => /\.(png|jpe?g|webp|heic|heif|bmp|tiff?)$/i.test(name), isPdf = (name: string) => /\.pdf$/i.test(name);
export const PAGES = 40;
export interface Printed { name: string; title: string; pages: Grey[]; /** A small picture of the first page, to compare. */ previews: string[]; left: number }
const WIDTH = 1920;
function grey(c: OffscreenCanvas | HTMLCanvasElement): Grey { const g = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D, d = g.getImageData(0, 0, c.width, c.height).data, px = new Uint8Array(c.width * c.height); for (let i = 0; i < px.length; i++) px[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114; return { w: c.width, h: c.height, px }; }
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); return { c, g }; };
const small = (c: HTMLCanvasElement) => { const k = 900 / c.width, s = canvas(900, c.height * k); s.g.imageSmoothingQuality = "high"; s.g.drawImage(c, 0, 0, s.c.width, s.c.height); return s.c.toDataURL("image/jpeg", 0.8); };
const plain = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
export async function openPictures(files: FileIn[]): Promise<Printed> {
  const out: Printed = { name: files[0].name, title: plain(files[0].name), pages: [], previews: [], left: Math.max(0, files.length - PAGES) };
  for (const f of files.slice(0, PAGES)) {
    const data = /\.(heic|heif|tiff?)$/i.test(f.name) ? await window.harmonia.call("photoDecode", f) : f.data, b = await createImageBitmap(new Blob([data as BlobPart]), { imageOrientation: "from-image" });
    const k = Math.min(1, 2600 / b.width), { c, g } = canvas(b.width * k, b.height * k); g.imageSmoothingQuality = "high"; g.drawImage(b, 0, 0, c.width, c.height); b.close(); out.pages.push(grey(c)); out.previews.push(small(c));
  }
  return out;
}
export async function openPdf(f: FileIn): Promise<Printed> {
  const pdf = await import("pdfjs-dist"), worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default, at = (p: string) => new URL(`pdf/${p}/`, document.baseURI).href; pdf.GlobalWorkerOptions.workerSrc = worker;
  const task = pdf.getDocument({ data: f.data.slice(), wasmUrl: at("wasm"), cMapUrl: at("cmaps"), cMapPacked: true, standardFontDataUrl: at("fonts") }), doc = await task.promise, out: Printed = { name: f.name, title: "", pages: [], previews: [], left: Math.max(0, doc.numPages - PAGES) };
  try {
    for (let i = 1; i <= Math.min(PAGES, doc.numPages); i++) {
      const p = await doc.getPage(i), v = p.getViewport({ scale: WIDTH / p.getViewport({ scale: 1 }).width }), { c } = canvas(v.width, v.height); await p.render({ canvas: c, viewport: v }).promise; out.pages.push(grey(c)); out.previews.push(small(c));
      // The largest words at the top of the first page are its title.
      if (i === 1) { const items = (await p.getTextContent()).items.flatMap((x) => ("str" in x && x.str.trim() && x.transform[5] > (p.view[3] - p.view[1]) * 0.7 ? [{ s: x.str.trim(), h: Math.hypot(x.transform[2], x.transform[3]), y: x.transform[5] }] : [])), top = Math.max(0, ...items.map((x) => x.h)), l = items.filter((x) => x.h > top * 0.95), text = l.filter((x) => Math.abs(x.y - l[0].y) < top).map((x) => x.s).join(" "); if (/\p{L}{3}/u.test(text) && text.length < 90) out.title = text; }
      p.cleanup();
    }
  } finally { void task.destroy(); }
  out.title ||= plain(f.name); return out;
}
export interface Reading { result: Promise<{ read: Read; others: number }>; stop(): void }
/** Nothing to import is an error with the message "empty". */
export function readPrinted(p: Printed, onStep: (m: Said) => void): Reading {
  const w = new Worker(new URL("./omr.worker.ts", import.meta.url), { type: "module" }); let fail: (e: Error) => void = () => {};
  const result = new Promise<{ read: Read; others: number }>((ok, bad) => {
    fail = bad; w.onerror = (e) => bad(new Error(e.message || "reader")); w.onmessage = (e: MessageEvent<Said>) => { const m = e.data; onStep(m); if (m.kind === "error") bad(new Error(m.message)); if (m.kind === "done") { const read = m.systems.length ? toMusicXml(m.systems, p.title) : null; if (!read?.notes) bad(new Error("empty")); else ok({ read, others: m.others }); } };
    w.postMessage({ pages: p.pages, models: new URL("reader/", document.baseURI).href });
  }).finally(() => w.terminate());
  return { result, stop: () => { w.terminate(); fail(new Error("stopped")); } };
}
