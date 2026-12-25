import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { ScoreModel } from "../engine/model";
import type { NoteState } from "../engine/practice";
import type { ScoreNote } from "../engine/model";
import { keyBoxes } from "./Keyboard";
import { useT } from "../i18n";

export interface FallingHandle { draw(ms: number, state: (n: ScoreNote) => NoteState | undefined, mine: (n: ScoreNote) => boolean, fingers?: boolean): void }
const AHEAD = 3200;
/** Notes come down onto their own key; a brighter edge is the moment to press. */
export const FallingNotes = forwardRef<FallingHandle, { model: ScoreModel; low: number; high: number }>(function FallingNotes({ model, low, high }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null), boxes = useMemo(() => keyBoxes(low, high), [low, high]), t = useT(), css = useRef<Record<string, string>>({});
  useEffect(() => {
    const read = () => { const s = getComputedStyle(document.documentElement); css.current = Object.fromEntries(["--right", "--left", "--good", "--err"].map((k) => [k, s.getPropertyValue(k).trim()])); };
    read(); const o = new MutationObserver(read); o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => o.disconnect();
  }, []);
  useImperativeHandle(ref, () => ({
    draw(ms, state, mine, fingers) {
      const c = canvas.current; if (!c) return;
      const r = devicePixelRatio, W = c.clientWidth, H = c.clientHeight, g = c.getContext("2d")!, k = css.current;
      if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
      g.fillStyle = "rgba(255,255,255,.1)"; for (const [m, b] of boxes) if (m % 12 === 0 || m % 12 === 5) g.fillRect(b.x * W, 0, 1, H);
      const y = (x: number) => H - ((x - ms) / AHEAD) * H;
      for (const b of model.measures) if (b.ms > ms - 50 && b.ms < ms + AHEAD) g.fillRect(0, y(b.ms), W, 1);
      let i = 0; const n = model.notes; { let a = 0, z = n.length; while (a < z) { const q = (a + z) >> 1; if (n[q].ms < ms - 9000) a = q + 1; else z = q; } i = a; }
      for (; i < n.length && n[i].ms < ms + AHEAD; i++) {
        const x = n[i], b = boxes.get(x.midi); if (!b || x.ms + x.dms < ms - 40) continue;
        const s = state(x), h = Math.max(9, (x.dms / AHEAD) * H - 3), w = Math.max(5, b.w * W - (b.black ? 1 : 3)), top = y(x.ms) - h;
        g.globalAlpha = mine(x) ? 1 : 0.32; g.fillStyle = s === "good" || s === "early" || s === "late" ? k["--good"] : s === "missed" ? k["--err"] : x.hand === "R" ? k["--right"] : k["--left"];
        g.beginPath(); g.roundRect(b.x * W + (b.w * W - w) / 2, top, w, h, Math.min(5, w / 2)); g.fill();
        g.globalAlpha *= 0.55; g.fillStyle = "#fff"; g.fillRect(b.x * W + (b.w * W - w) / 2 + 2, top + h - 3, w - 4, 2);
        if (fingers && x.finger && w > 9 && h > 17 && mine(x)) { g.globalAlpha = 1; g.fillStyle = "#fff"; g.font = `700 ${Math.min(15, w)}px Inter, sans-serif`; g.textAlign = "center"; g.fillText(String(x.finger), (b.x + b.w / 2) * W, top + h - 7); }
        g.globalAlpha = 1;
      }
    },
  }), [model, boxes]);
  return <canvas ref={canvas} className="falling" role="img" aria-label={t("Notas que caen hacia las teclas", "Notes falling onto the keys")} />;
});
