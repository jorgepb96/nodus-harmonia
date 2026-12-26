import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { DEVICE } from "../device";
import type { Span } from "../engine/span";
import { isBlack, whiteIndex } from "../music/theory";

/** A comfortable key and the thinnest one, in pixels. */
export const KEY = DEVICE === "phone" ? { good: 40, least: 26 } : { good: 54, least: 30 };
/** The width an element has, as it changes. */
export function useRoom<E extends HTMLElement>() {
  const ref = useRef<E>(null), [width, setWidth] = useState(0);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; const see = () => setWidth(el.clientWidth), o = new ResizeObserver(see); see(); o.observe(el); return () => o.disconnect(); }, []);
  return [ref, width] as const;
}
const middleOf = (at: Span, midi: number) => (whiteIndex(isBlack(midi) ? midi - 1 : midi) - whiteIndex(at.low) + (isBlack(midi) ? 1 : 0.5)) * at.key;
/** Brings these keys into view, if the keyboard is inside a window and they are not well inside already. */
export function follow(keyboard: HTMLElement | null, notes: readonly number[], soon: readonly number[] = []) {
  const w = keyboard?.closest<HTMLElement>(".key-window"); if (!w || !notes.length || w.scrollWidth <= w.clientWidth + 1) return;
  const at: Span = { low: Number(keyboard!.dataset.low), high: Number(keyboard!.dataset.high), key: Number(w.dataset.key) }, side = (list: readonly number[]) => { const x = list.map((m) => middleOf(at, m)); return [Math.min(...x), Math.max(...x)]; }, [a, b] = side(notes), left = Number(w.dataset.goal ?? w.scrollLeft);
  if (a - at.key >= left && b + at.key <= left + w.clientWidth) return;
  let [p, q] = [a, b]; for (const m of soon) { const [c, d] = side([m]); if (Math.max(q, d) - Math.min(p, c) + 2 * at.key > w.clientWidth) break; p = Math.min(p, c); q = Math.max(q, d); }
  const goal = Math.max(0, Math.min(w.scrollWidth - w.clientWidth, (p + q) / 2 - w.clientWidth / 2)); w.dataset.goal = String(goal); w.scrollTo({ left: goal, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}
/** The part of the keyboard that fits, and a bar to move along the rest when it does not all fit. */
export function KeyWindow({ span, focus, children }: { span: Span; /** The key it starts at. */ focus?: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), bar = useRef<HTMLDivElement>(null), [view, setView] = useState({ left: 0, part: 1 }), n = whiteIndex(span.high) - whiteIndex(span.low) + 1, { low, high, key } = span;
  useLayoutEffect(() => { const w = ref.current!; delete w.dataset.goal; w.scrollLeft = middleOf({ low, high, key }, focus ?? Math.max(low, Math.min(high, 60))) - w.clientWidth / 2; }, [low, high, key, focus]);
  useEffect(() => { const w = ref.current!, see = () => setView({ left: w.scrollLeft / w.scrollWidth, part: w.clientWidth / w.scrollWidth }), o = new ResizeObserver(see); see(); o.observe(w); w.addEventListener("scroll", see, { passive: true }); return () => { o.disconnect(); w.removeEventListener("scroll", see); }; }, [low, high, key]);
  const slide = (e: React.PointerEvent) => { if (e.type === "pointerdown") bar.current!.setPointerCapture(e.pointerId); else if (!bar.current!.hasPointerCapture(e.pointerId)) return; const w = ref.current!, b = bar.current!.getBoundingClientRect(); delete w.dataset.goal; w.scrollLeft = ((e.clientX - b.left) / b.width) * w.scrollWidth - w.clientWidth / 2; };
  return <>{view.part < 0.99 && <div ref={bar} className="key-bar" aria-hidden="true" onPointerDown={slide} onPointerMove={slide}><i><b style={{ left: `${view.left * 100}%`, width: `${view.part * 100}%` }} /></i></div>}
    <div ref={ref} className="key-window" data-key={key} style={{ "--key": `${key}px` } as React.CSSProperties}><div className="key-strip" style={{ width: Math.round(n * key * 100) / 100 }}>{children}</div></div></>;
}
