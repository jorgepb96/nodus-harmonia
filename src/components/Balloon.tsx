import { useEffect, useId, useRef, type ReactNode } from "react";

/** What the notch takes from each side of the screen. */
export const notch = () => { const s = getComputedStyle(document.documentElement), size = (name: string) => parseFloat(s.getPropertyValue(name)) || 0; return [size("--sl"), size("--sr")]; };
/** A button that opens a small balloon over the page, pointing at it. A touch outside closes it, and so does Escape. */
export function Balloon({ label, count = 0, icon, wide = false, children, ...rest }: { label: string; count?: number; /** With room for two or three columns. */ wide?: boolean; icon: ReactNode; children: ReactNode; "data-testid"?: string }) {
  const id = useId(), button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const trigger = { popovertarget: id }, pop = { popover: "auto" }; // React 18 passes these native attributes through in lowercase.
  useEffect(() => {
    const p = panel.current, b = button.current; if (!p || !b) return;
    const place = () => {
      if (!p.matches(":popover-open")) return;
      const at = b.getBoundingClientRect(), [l, r] = notch(), w = p.offsetWidth, edge = 12, middle = at.left + at.width / 2, left = Math.max(l + edge, Math.min(innerWidth - r - w - edge, middle - w / 2)), bar = document.querySelector(".tab-bar")?.getBoundingClientRect().top ?? innerHeight;
      p.style.left = `${left}px`; p.style.top = `${at.bottom + 10}px`; p.style.setProperty("--tip", `${Math.max(20, Math.min(w - 20, middle - left))}px`); p.style.setProperty("--room", `${Math.max(180, bar - at.bottom - 22)}px`);
    };
    const toggled = (e: Event) => { if (e.target !== p) return; b.setAttribute("aria-expanded", String(p.matches(":popover-open"))); place(); };
    p.addEventListener("toggle", toggled); window.addEventListener("resize", place); document.addEventListener("scroll", place, { capture: true, passive: true });
    return () => { p.removeEventListener("toggle", toggled); window.removeEventListener("resize", place); document.removeEventListener("scroll", place, { capture: true }); };
  }, []);
  return <><button ref={button} type="button" className="button" aria-haspopup="dialog" aria-expanded={false} {...trigger} {...rest}>{icon}{label}{count > 0 && <em className="badge">{count}</em>}</button>
    <div ref={panel} id={id} {...pop} className={`balloon ${wide ? "wide" : ""}`} role="dialog" aria-label={label}><div className="balloon-in">{children}</div></div></>;
}
