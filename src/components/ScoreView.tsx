import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { ScoreModel } from "../engine/model";
import { Sheet } from "../engine/sheet";
import { drawPencil } from "../engine/pencil";
import type { Annotation } from "../../shared/annotations";
import { useT } from "../i18n";

const NONE: Annotation[] = [];

/** The engraver's drawing, parsed as an image document: nothing in a score file can run. */
export function drawing(svg: string): Node {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (doc.querySelector("parsererror")) throw new Error("drawing");
  doc.querySelectorAll("script,foreignObject,a,image").forEach((e) => e.remove());
  doc.querySelectorAll("*").forEach((e) => { for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /javascript:/i.test(a.value)) e.removeAttribute(a.name); });
  // The engraver gives a view box in pixels and no size.
  const root = doc.documentElement, box = root.getAttribute("viewBox")?.split(" ").map(Number);
  if (box?.length === 4) { root.setAttribute("width", String(box[2])); root.setAttribute("height", String(box[3])); }
  return document.importNode(root, true);
}
interface Props { pages: string[]; /** How much the drawing is enlarged. */ zoom?: number; model: ScoreModel; selection: { from: number; to: number } | null; onSelect: (from: number, to: number) => void; onReady?: (s: Sheet) => void; /** Pencil marks to draw over it. */ notes?: Annotation[]; /** Writing on it: a touch on a note asks for that note. */ onNote?: (id: string) => void }
export const ScoreView = memo(forwardRef<Sheet | null, Props>(function ScoreView({ pages, zoom = 1, model, selection, onSelect, onReady, notes, onNote }, ref) {
  const root = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), sheet = useRef<Sheet | null>(null), t = useT(), drag = useRef<{ bar: number; x: number; y: number } | null>(null);
  const select = useRef(selection); select.current = selection;
  useLayoutEffect(() => {
    const el = root.current!;
    el.replaceChildren(...pages.map((p, i) => { const d = document.createElement("div"); d.className = "sheet-page"; d.dataset.page = String(i); const s = drawing(p) as SVGSVGElement; if (zoom !== 1) for (const k of ["width", "height"]) s.setAttribute(k, String(Number(s.getAttribute(k)) * zoom)); d.append(s); return d; }));
    sheet.current = new Sheet(el, scroller.current!, model); sheet.current.select(select.current?.from ?? null, select.current?.to ?? null); onReady?.(sheet.current);
  }, [pages, zoom, model]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (root.current) drawPencil(root.current, model, notes ?? NONE); }, [pages, zoom, model, notes]);
  // After the effect that makes it, or the ref would keep the previous page.
  useImperativeHandle(ref, () => sheet.current!, [pages, zoom, model]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { sheet.current?.select(selection?.from ?? null, selection?.to ?? null); }, [selection, pages, zoom]);
  useEffect(() => { const o = new ResizeObserver(() => { sheet.current?.forget(); sheet.current?.select(select.current?.from ?? null, select.current?.to ?? null); }); o.observe(root.current!); return () => o.disconnect(); }, []);
  const at = (e: React.PointerEvent) => sheet.current?.barAt(e.clientX, e.clientY) ?? null;
  return (
    <div ref={scroller} className="sheet-scroll" tabIndex={0} role="region" aria-label={t("Partitura. Arrastra sobre los compases para elegir un fragmento.", "Score. Drag across the bars to choose a passage.")}
      onPointerDown={(e) => { if (e.button) return; const b = at(e); if (b === null) return; if (e.shiftKey && selection) onSelect(Math.min(selection.from, b), Math.max(selection.to, b)); else drag.current = { bar: b, x: e.clientX, y: e.clientY }; }}
      onPointerMove={(e) => { const d = drag.current; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return; const b = at(e); if (b !== null) sheet.current?.select(Math.min(d.bar, b), Math.max(d.bar, b)); }}
      onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d) return; if (onNote && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) { const n = sheet.current?.noteAt(e.clientX, e.clientY, e.pointerType === "touch" ? 26 : 14); if (n) { onNote(n); return; } } const b = at(e) ?? d.bar; onSelect(Math.min(d.bar, b), Math.max(d.bar, b)); }} onPointerCancel={() => { drag.current = null; }}>
      <div ref={root} className="sheet" />
    </div>
  );
}));
