import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { useT } from "../i18n";
import { fold } from "../music/library";

export interface Option<V extends string | number> { value: V; name: string; note?: string }
interface Common<V extends string | number> { label: string; options: Option<V>[]; /** Without its label over it: it is still read aloud. */ bare?: boolean; columns?: 1 | 2; id?: string }
type Props<V extends string | number> = Common<V> & ({ many: true; value: V[]; /** Said when nothing is chosen, and the option that empties the choice. */ none: string; onChange: (v: V[]) => void } | { many?: false; value: V; none?: undefined; onChange: (v: V) => void });
/** A list that opens under its button, for one choice or for several. Many options bring a search box. */
export function Dropdown<V extends string | number>(p: Props<V>) {
  const t = useT(), id = useId(), button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false), [q, setQ] = useState(""), long = p.options.length > 30;
  const trigger = { popovertarget: id }, pop = { popover: "auto" }; // React 18 passes these native attributes through in lowercase.
  const chosen: V[] = p.many ? p.value : [p.value], names = p.options.filter((o) => chosen.includes(o.value)).map((o) => o.name), text = names.length ? names.join(", ") : (p.none ?? "");
  const shown = useMemo(() => { const w = fold(q); return w ? p.options.filter((o) => fold(o.name).includes(w)) : p.options; }, [q, p.options]);
  useEffect(() => {
    const el = panel.current, b = button.current; if (!el || !b) return;
    const place = () => {
      if (!el.matches(":popover-open")) return;
      const at = b.getBoundingClientRect(), edge = 10, floor = document.querySelector(".tab-bar")?.getBoundingClientRect().top || innerHeight, under = floor - at.bottom - edge - 6, over = at.top - edge - 6;
      el.style.minWidth = `${Math.min(at.width, innerWidth - 2 * edge)}px`; el.style.setProperty("--room", "360px"); const h = el.offsetHeight, up = under < Math.min(h, 240) && over > under;
      el.style.setProperty("--room", `${Math.max(120, Math.min(360, up ? over : under))}px`);
      el.style.left = `${Math.max(edge, Math.min(innerWidth - el.offsetWidth - edge, at.left))}px`; el.style.top = `${up ? at.top - el.offsetHeight - 6 : at.bottom + 6}px`; el.dataset.placed = "";
    };
    const before = (e: Event) => { const on = (e as ToggleEvent).newState === "open"; if (on) flushSync(() => setOpen(true)); else delete el.dataset.placed; };
    const toggled = () => {
      const on = el.matches(":popover-open"); b.setAttribute("aria-expanded", String(on)); if (!on) { setOpen(false); setQ(""); return; }
      place(); (el.querySelector<HTMLElement>("[role=option][aria-selected=true]") ?? el.querySelector<HTMLElement>("[role=option]"))?.focus({ preventScroll: true }); el.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
    };
    const moved = (e: Event) => { if (!el.contains(e.target as Node)) place(); };
    el.addEventListener("beforetoggle", before); el.addEventListener("toggle", toggled); window.addEventListener("resize", place); document.addEventListener("scroll", moved, { capture: true, passive: true });
    return () => { el.removeEventListener("beforetoggle", before); el.removeEventListener("toggle", toggled); window.removeEventListener("resize", place); document.removeEventListener("scroll", moved, { capture: true }); };
  }, []);
  const close = () => { panel.current?.hidePopover(); button.current?.focus({ preventScroll: true }); };
  const pick = (v: V) => { if (p.many) p.onChange(p.value.includes(v) ? p.value.filter((x) => x !== v) : p.options.map((o) => o.value).filter((x) => x === v || p.value.includes(x))); else { p.onChange(v); close(); } };
  const keys = (e: KeyboardEvent) => {
    const all = [...(panel.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])], at = all.indexOf(document.activeElement as HTMLElement), box = (e.target as HTMLElement).tagName === "INPUT", step = p.columns === 2 && at > -1 && matchMedia("(min-width:420px)").matches ? 2 : 1;
    const to = e.key === "ArrowDown" ? (at < 0 ? 0 : Math.min(all.length - 1, at + step)) : e.key === "ArrowUp" ? Math.max(0, at - step) : box ? -1 : e.key === "ArrowRight" ? Math.min(all.length - 1, at + 1) : e.key === "ArrowLeft" ? Math.max(0, at - 1) : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
    if (to >= 0) { e.preventDefault(); all[to]?.focus(); return; }
    if (e.key === "Tab") { panel.current?.hidePopover(); return; }
    if (!box && e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey) { const k = fold(e.key), from = [...all.slice(at + 1), ...all.slice(0, at + 1)]; if (k) from.find((x) => fold(x.textContent ?? "").startsWith(k))?.focus(); }
  };
  const row = (key: string, name: string, on: boolean, f: () => void, note?: string) => <button type="button" role="option" key={key} data-value={key} aria-selected={on} tabIndex={-1} onClick={f}><i aria-hidden="true">{on && <Check size={14} strokeWidth={3} />}</i><span>{name}</span>{note && <small>{note}</small>}</button>;
  return <div className="field dropdown">{!p.bare && <span aria-hidden="true">{p.label}</span>}
    <button ref={button} type="button" className={`pick ${p.many && names.length ? "on" : ""}`} aria-haspopup="listbox" aria-expanded={false} aria-label={`${p.label}: ${text}`} data-ask={p.id} data-chosen={chosen.join(" ")} {...trigger}><span>{text}</span>{p.many && names.length > 1 && <em className="badge">{names.length}</em>}<ChevronDown size={16} aria-hidden="true" /></button>
    <div ref={panel} id={id} {...pop} className={`options ${p.many ? "many" : ""}`} onKeyDown={keys}>{open && <>
      {long && <label className="options-search"><Search size={16} aria-hidden="true" /><input type="search" value={q} placeholder={t("Buscar", "Search")} aria-label={`${t("Buscar", "Search")}: ${p.label}`} onChange={(e) => setQ(e.target.value)} /></label>}
      <div role="listbox" aria-label={p.label} aria-multiselectable={p.many || undefined} className={p.columns === 2 ? "two-up" : ""}>
        {p.many && !q && row("", p.none, !names.length, () => p.onChange([]))}{shown.map((o) => row(String(o.value), o.name, chosen.includes(o.value), () => pick(o.value), o.note))}
        {!shown.length && <p className="muted small">{t("Nada con ese nombre", "Nothing with that name")}</p>}</div></>}</div></div>;
}
