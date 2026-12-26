/** Pencil marks: which note each finger belongs to, and how the marks are drawn over the page, on screen and on paper alike. */
import type { Annotation } from "../../shared/annotations";
import type { ScoreModel, ScoreNote } from "./model.ts";

const placeOf = (model: ScoreModel, n: ScoreNote) => { const b = model.measures[n.m]; return `${b.written}:${n.hand}:${Math.round((n.q - b.q) * 480)}`; };
/** A note by its place in the score: the engraver's own names change with every version of it. */
export const noteKey = (model: ScoreModel, n: ScoreNote) => `${placeOf(model, n)}:${n.midi}`;
/** The fingers written by hand, for each element of the page. When the score is fitted to a small keyboard, a note keeps its finger an octave away. */
export function ownFingers(model: ScoreModel, notes: readonly Annotation[]): Record<string, number> {
  const out: Record<string, number> = {}, mine = notes.filter((n) => n.kind === "finger" && n.note && n.finger); if (!mine.length) return out;
  const exact = new Map<string, ScoreNote>(), near = new Map<string, ScoreNote>();
  for (const n of model.notes) { const p = placeOf(model, n); if (!exact.has(`${p}:${n.midi}`)) exact.set(`${p}:${n.midi}`, n); if (!near.has(`${p}:${n.midi % 12}`)) near.set(`${p}:${n.midi % 12}`, n); }
  for (const a of mine) { const i = a.note!.lastIndexOf(":"), n = exact.get(a.note!) ?? near.get(`${a.note!.slice(0, i)}:${Number(a.note!.slice(i + 1)) % 12}`); if (n) out[n.id] = a.finger!; }
  return out;
}
interface Box { x: number; y: number; r: number; b: number }
// Colours go as a style: the page has one of its own that wins over attributes.
const NS = "http://www.w3.org/2000/svg", put = (tag: string, a: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) if (/^(fill|stroke|font)/.test(k)) e.style.setProperty(k, k === "font-size" ? `${v}px` : String(v)); else e.setAttribute(k, String(v)); if (text) e.textContent = text; return e; };
/** Draws the marks inside the page itself, so that they go wherever it goes. The page has to be laid out, though it may be out of sight. */
export function drawPencil(root: Element, model: ScoreModel, notes: readonly Annotation[]) {
  root.querySelectorAll("g.pencil").forEach((e) => e.remove());
  const marks = notes.filter((n) => n.kind !== "finger"); if (!marks.length) return;
  const seen = new Set<number>(), bars = new Map<number, { page: SVGGElement; row: number; box: Box; sys: Box }>(), systems = new Map<Element, { row: number; box: Box }>();
  const wanted = new Set(marks.flatMap((n) => Array.from({ length: n.to - n.from + 1 }, (_, i) => n.from + i)));
  for (const m of model.measures) {
    if (seen.has(m.written) || !wanted.has(m.written)) continue; seen.add(m.written);
    const e = root.querySelector(`[id="${CSS.escape(m.id)}"]`), page = e?.closest<SVGGElement>(".page-margin"), sys = e?.closest(".system"); if (!e || !page || !sys) continue;
    // Only the lines of the staff: slurs and hairpins that leave the bar would make it wider than it is.
    const lines = [...e.querySelectorAll<SVGGraphicsElement>(":scope > .staff > path")].map((x) => x.getBBox()), all = lines.length ? lines : [...e.querySelectorAll<SVGGraphicsElement>(":scope > .staff")].map((x) => x.getBBox()); if (!all.length) continue;
    let s = systems.get(sys); if (!s) { const b = (sys as SVGGraphicsElement).getBBox(); s = { row: systems.size, box: { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height } }; systems.set(sys, s); }
    bars.set(m.written, { page, row: s.row, sys: s.box, box: { x: Math.min(...all.map((b) => b.x)), y: Math.min(...all.map((b) => b.y)), r: Math.max(...all.map((b) => b.x + b.width)), b: Math.max(...all.map((b) => b.y + b.height)) } });
  }
  const layer = new Map<Element, { under: SVGElement; over: SVGElement }>(), on = (page: SVGGElement) => { let l = layer.get(page); if (!l) { l = { under: put("g", { class: "pencil" }), over: put("g", { class: "pencil" }) }; page.prepend(l.under); page.append(l.over); layer.set(page, l); } return l; };
  const busy: { row: number; x: number; r: number; y: number }[] = [];
  /** A label over the line, above any other that is already there. */
  const label = (row: number, page: SVGGElement, x: number, right: number, y: number, bottom: number, text: string, ink: string, paper: string) => {
    const full = text.length * 138 + 220, w = Math.min(full, Math.max(1500, right - 40)), at = Math.max(0, Math.min(x, right - w)), free = (top: number) => !busy.some((b) => b.row === row && b.x < at + w + 60 && b.r > at - 60 && Math.abs(b.y - top) < 330); let top = y - 350; while (!free(top)) top -= 350;
    // At the top of the page there is no room above: it goes under the line.
    if (top < 0) { top = bottom + 230; while (!free(top)) top += 350; }
    busy.push({ row, x: at, r: at + w, y: top }); const { over } = on(page);
    over.append(put("rect", { x: at, y: top, width: w, height: 320, rx: 100, fill: paper, stroke: ink, "stroke-width": 12, "stroke-opacity": 0.45 }), put("text", { x: at + 110, y: top + 228, "font-size": 240, "font-family": "Inter, -apple-system, 'Segoe UI', sans-serif", "font-weight": 600, fill: ink, ...(full > w ? { textLength: w - 220, lengthAdjust: "spacingAndGlyphs" } : {}) }, text));
  };
  for (const n of [...marks].sort((a, b) => a.from - b.from || a.at - b.at)) {
    const rows = new Map<number, { page: SVGGElement; x: number; r: number; y: number; b: number; top: number; right: number }>();
    for (let k = n.from; k <= n.to; k++) { const b = bars.get(k); if (!b) continue; const q = rows.get(b.row); if (q) { q.x = Math.min(q.x, b.box.x); q.r = Math.max(q.r, b.box.r); } else rows.set(b.row, { page: b.page, x: b.box.x, r: b.box.r, y: b.box.y, b: b.box.b, top: b.sys.y, right: b.sys.r }); }
    let first = true;
    for (const [row, q] of rows) {
      const { under, over } = on(q.page);
      if (n.kind === "hard") { under.append(put("rect", { class: "hard", x: q.x - 20, y: q.y - 190, width: q.r - q.x + 40, height: q.b - q.y + 380, rx: 110, fill: "#F5C04A", "fill-opacity": 0.24, stroke: "#C98A00", "stroke-opacity": 0.75, "stroke-width": 20, "stroke-dasharray": "90 60" })); }
      if (n.kind === "passage") { const y = q.y - 260; over.append(put("path", { class: "passage", d: `M${q.x} ${y + 110}V${y}H${q.r}V${y + 110}`, fill: "none", stroke: "var(--paper-next)", "stroke-width": 26, "stroke-linejoin": "round" })); if (first && n.text) label(row, q.page, q.x, q.right, y, q.b, n.text, "var(--note-ink)", "var(--note-paper)"); }
      if (n.kind === "text" && first && n.text) label(row, q.page, q.x, q.right, q.y - 260, q.b, n.text, "var(--word-ink)", "var(--word-paper)");
      first = false;
    }
  }
}
