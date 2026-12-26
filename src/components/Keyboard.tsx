import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { keys } from "../audio";
import { useLanguage, useT } from "../i18n";
import { isBlack, noteName, whiteIndex } from "../music/theory";
import type { Hand } from "../engine/model";
import { follow } from "./KeyWindow";

export interface KeyboardHandle { set(midi: number, cls: string, on: boolean): void; clear(cls?: string): void; flash(midi: number, cls: string, ms?: number): void; guide(notes: { midi: number; hand: Hand; finger?: number }[], fingers?: boolean, /** What comes right after: kept in sight too, if there is room. */ soon?: readonly number[]): void }
interface Props { low?: number; high?: number; names?: "all" | "c" | "none"; style?: "names" | "letters"; height?: number; label?: string; marked?: Record<number, string>; /** The finger for each key, shown on it. */ digits?: Record<number, number>; readOnly?: boolean; onKey?: (midi: number) => void }
/** Where each key sits, from 0 to 1, for the keyboard and for the notes that fall on it. */
export function keyBoxes(low: number, high: number) {
  const w0 = whiteIndex(low), n = whiteIndex(high) - w0 + 1, out = new Map<number, { x: number; w: number; black: boolean }>();
  for (let m = low; m <= high; m++) {
    const black = isBlack(m), i = whiteIndex(m) - w0;
    if (black) { const c = { 1: 0.92, 3: 1.08, 6: 0.9, 8: 1, 10: 1.1 }[m % 12]!; const left = whiteIndex(m - 1) - w0; out.set(m, { x: (left + c - 0.29) / n, w: 0.58 / n, black }); }
    else out.set(m, { x: i / n, w: 1 / n, black });
  }
  return out;
}
/** Widened to whole octaves, so a hand always sees its surroundings. */
export function fitRange(low: number, high: number): [number, number] {
  let a = Math.max(21, low - 2), b = Math.min(108, high + 2);
  while (a > 21 && a % 12 !== 0 && a % 12 !== 5) a--;
  while (b < 108 && b % 12 !== 4 && b % 12 !== 11) b++;
  while (b - a < 35) { if (a > 24) a -= 12; if (b < 105 && b - a < 35) b += 12; if (a <= 24 && b >= 105) break; }
  a = Math.max(21, a); if (a < 24) a = 21; if (b > 104) b = 108;
  return [a, b];
}
export const Keyboard = memo(forwardRef<KeyboardHandle, Props>(function Keyboard({ low = 21, high = 108, names = "c", style = "names", height, label, marked, digits, readOnly, onKey }, ref) {
  const box = useRef<HTMLDivElement>(null), t = useT(), lang = useLanguage(), boxes = useMemo(() => keyBoxes(low, high), [low, high]), whites = whiteIndex(high) - whiteIndex(low) + 1, touch = useRef(new Map<number, number>()), guided = useRef("");
  useEffect(() => { guided.current = ""; }, [low, high]);
  const el = (m: number) => box.current?.querySelector<HTMLElement>(`[data-midi="${m}"]`);
  useImperativeHandle(ref, () => ({
    set(m, c, on) { el(m)?.classList.toggle(c, on); },
    clear(c) { guided.current = ""; box.current?.querySelectorAll(".key").forEach((k) => { for (const x of c ? [c] : ["ok", "bad", "next", "left", "sound"]) k.classList.remove(x); }); },
    flash(m, c, ms = 380) { const k = el(m); if (!k) return; k.classList.add(c); setTimeout(() => k.classList.remove(c), ms); },
    guide(n, fingers, soon) {
      const key = n.map((x) => `${x.midi}${x.hand}${x.finger}`).join() + fingers; if (key === guided.current) return; guided.current = key;
      box.current?.querySelectorAll<HTMLElement>(".key.next").forEach((k) => { k.classList.remove("next", "left"); delete k.dataset.finger; });
      for (const x of n) { const k = el(x.midi); if (!k) continue; k.classList.add("next"); k.classList.toggle("left", x.hand === "L"); if (fingers && x.finger) k.dataset.finger = String(x.finger); }
      follow(box.current, n.map((x) => x.midi), soon);
    },
  }), []);
  useEffect(() => { for (const m of keys.down.keys()) el(m)?.classList.add("down"); return keys.on((e) => el(e.midi)?.classList.toggle("down", e.type === "on")); }, [low, high]);
  const press = (e: React.PointerEvent) => {
    if (readOnly) return;
    const m = Number((e.target as HTMLElement).closest<HTMLElement>("[data-midi]")?.dataset.midi);
    if (!m) return;
    e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const k = el(m)!.getBoundingClientRect(), vel = Math.round(58 + 50 * Math.min(1, Math.max(0, (e.clientY - k.top) / k.height)));
    touch.current.set(e.pointerId, m); keys.press(m, vel, "screen", e.timeStamp); onKey?.(m);
  };
  const lift = (e: React.PointerEvent) => { const m = touch.current.get(e.pointerId); if (m !== undefined) { touch.current.delete(e.pointerId); keys.release(m, "screen", e.timeStamp); } };
  // Sliding along the keys plays them, as on a piano.
  const slide = (e: React.PointerEvent) => {
    const m = touch.current.get(e.pointerId); if (m === undefined) return;
    const n = Number((document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-midi]")?.dataset.midi);
    if (n && n !== m && box.current?.contains(el(n) ?? null)) { keys.release(m, "screen", e.timeStamp); touch.current.set(e.pointerId, n); keys.press(n, 80, "screen", e.timeStamp); onKey?.(n); }
  };
  return (
    <div ref={box} className="keyboard" style={{ height, "--whites": whites } as React.CSSProperties} role="group" aria-label={label ?? t("Teclado del piano", "Piano keyboard")} data-low={low} data-high={high} onPointerDown={press} onPointerUp={lift} onPointerCancel={lift} onPointerMove={slide}>
      {[...boxes].map(([m, b]) => {
        const nm = noteName(m, lang, style), show = marked?.[m] ?? (!b.black && (names === "all" || (names === "c" && m % 12 === 0)) ? nm + (m % 12 === 0 ? Math.floor(m / 12) - 1 : "") : "");
        return <button type="button" key={m} tabIndex={readOnly ? -1 : m === 60 ? 0 : -1} data-midi={m} data-finger={digits?.[m]} aria-label={`${nm} ${Math.floor(m / 12) - 1}`} className={`key ${b.black ? "black" : "white"} ${marked && m in marked ? "marked" : ""} ${m === 60 ? "middle" : ""}`} style={{ left: `${b.x * 100}%`, width: `${b.w * 100}%` }}
          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat && !readOnly) { e.preventDefault(); keys.press(m); onKey?.(m); } if (e.key === "ArrowRight" || e.key === "ArrowLeft") el(m + (e.key === "ArrowRight" ? 1 : -1))?.focus(); }} onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") keys.release(m); }}>{show && <span>{show}</span>}</button>;
      })}
    </div>
  );
}));
