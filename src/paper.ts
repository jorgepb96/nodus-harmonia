/** A score on paper: engraved again for an A4 sheet, with the pencil marks on it, and drawn page by page at 300 dots an inch. */
import type { Annotation } from "../shared/annotations";
import { drawing } from "./components/ScoreView";
import { drawPencil } from "./engine/pencil";
import { pdfOf, type Sheet300 } from "./engine/pdf";
import { Engraver } from "./engine/score";
import { readScore } from "./listen";

/** Tenths of a millimetre, like the engraver. */
const W = 2100, H = 2970, SIDE = 110, TOP = 330, HEAD = 160, FOOT = 170;
export interface PaperAsk { id: string; title: string; author: string; credit: string; notes: Annotation[]; fingers: boolean; size: "small" | "normal" | "large"; fit: readonly [number, number] | null }
const SCALE = { small: 74, normal: 92, large: 118 };
async function squeeze(b: Uint8Array) { const s = new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream("deflate")); return new Uint8Array(await new Response(s).arrayBuffer()); }
export async function paper(a: PaperAsk, onPage?: (n: number, of: number) => void): Promise<{ data: Uint8Array; pages: number }> {
  const e = new Engraver(), scale = SCALE[a.size], units = (mm10: number) => Math.round((mm10 * 100) / scale), away = document.createElement("div");
  // Laid out for real, but where nobody sees it: marks need to know where each bar is.
  away.className = "sheet"; away.style.cssText = "position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none"; away.setAttribute("aria-hidden", "true");
  try {
    const width = W - SIDE * 2, height = H - TOP - FOOT, { model, pages } = await e.load(await readScore({ id: a.id }), { scale, pageWidth: units(width), pageHeight: units(height), breaks: "auto", adjustPageWidth: false, adjustPageHeight: false, justifyVertically: false }, a.fingers, a.fit, a.notes);
    const out: Sheet300[] = [], dots = 300 / 254, serif = `"Newsreader Variable", Georgia, serif`, sans = `"Inter Variable", system-ui, sans-serif`; await document.fonts.ready; document.body.append(away); away.replaceChildren(...pages.map((p, i) => { const d = document.createElement("div"); d.dataset.page = String(i); d.append(drawing(p)); return d; })); drawPencil(away, model, a.notes);
    for (const [i, d] of [...away.children].entries()) {
      onPage?.(i + 1, pages.length); const svg = d.querySelector("svg")!; svg.style.color = "#000"; svg.setAttribute("width", String(Math.round(width * dots))); svg.setAttribute("height", String(Math.round(height * dots)));
      for (const f of svg.querySelectorAll<SVGElement>(".fing.own")) f.style.fontWeight = "700";
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" })), c = document.createElement("canvas"); c.width = Math.round(W * dots); c.height = Math.round(H * dots);
      try {
        const img = new Image(); img.src = url; await img.decode(); const g = c.getContext("2d", { willReadFrequently: true }); if (!g) throw new Error("canvas"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.scale(dots, dots);
        // The first page has its title; the others say whose they are in small print, in case they get mixed up.
        g.fillStyle = "#000"; g.textAlign = "center"; const fits = (s: string, font: (px: number) => string, px: number) => { g.font = font(px); while (px > 24 && g.measureText(s).width > W - SIDE * 2) g.font = font((px -= 4)); };
        if (i === 0) { fits(a.title, (px) => `600 ${px}px ${serif}`, 82); g.fillText(a.title, W / 2, 190); fits(a.author, (px) => `400 ${px}px ${sans}`, 36); g.fillText(a.author, W / 2, 262); g.drawImage(img, SIDE, TOP, width, height); }
        else { fits(a.title, (px) => `400 ${px}px ${sans}`, 30); g.fillText(a.title, W / 2, 110); g.drawImage(img, SIDE, HEAD, width, height); }
        g.fillStyle = "#555"; fits(a.credit, (px) => `400 ${px}px ${sans}`, 26); g.textAlign = "left"; g.fillText(a.credit, SIDE, H - 90); g.textAlign = "right"; g.font = `400 28px ${sans}`; g.fillText(`${i + 1} / ${pages.length}`, W - SIDE, H - 90 + 40);
        const px = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height; let grey = true; for (let k = 0; k < px.length && grey; k += 4) grey = Math.abs(px[k] - px[k + 1]) < 6 && Math.abs(px[k + 1] - px[k + 2]) < 6;
        const b = new Uint8Array(grey ? n : n * 3); if (grey) for (let k = 0; k < n; k++) b[k] = px[k * 4]; else for (let k = 0; k < n; k++) { b[k * 3] = px[k * 4]; b[k * 3 + 1] = px[k * 4 + 1]; b[k * 3 + 2] = px[k * 4 + 2]; }
        out.push({ width: c.width, height: c.height, grey, data: await squeeze(b) });
      } finally { URL.revokeObjectURL(url); c.width = c.height = 0; }
    }
    return { data: pdfOf(out, a.title), pages: out.length };
  } finally { away.remove(); e.close(); }
}
