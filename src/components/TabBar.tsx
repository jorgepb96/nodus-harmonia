import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Ellipsis, GripVertical, Moon, RotateCcw, Sun } from "lucide-react";
import { useT } from "../i18n";
import { arrange, IN_BAR, moved, SECTIONS, sectionOf, type SectionId } from "../sections";
import { useApp, type Route } from "../state";
import { LESSON_COUNT } from "../music/course";
import { THEORY_COUNT } from "../theory/theory";
import { Button } from "./ui";

/** On a phone: three sections at hand, and the others behind “More”, in the order each person likes. */
export function TabBar() {
  const t = useT(), { route, go, settings, setSettings, info, progress, shelf } = useApp(), [open, setOpen] = useState(false), [edit, setEdit] = useState(false);
  const ai = info.platform !== "web" && settings.ai.wanted, [order, setOrder] = useState(() => arrange(settings.sections)), saved = settings.sections.join(), [drag, setDrag] = useState<SectionId | null>(null), list = useRef<HTMLUListElement>(null), more = useRef<HTMLButtonElement>(null), sheet = useRef<HTMLDivElement>(null);
  useEffect(() => setOrder(arrange(saved ? saved.split(",") : [])), [saved]);
  const shown = order.map((id) => SECTIONS.find((s) => s.id === id)!).filter((s) => ai || !s.ai), bar = shown.slice(0, IN_BAR), rest = shown.slice(IN_BAR), here = sectionOf(route.at), dark = settings.theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : settings.theme === "dark";
  const close = () => { setOpen(false); setEdit(false); setDrag(null); }, visit = (id: SectionId) => { close(); go({ at: id } as Route); };
  const count: Partial<Record<SectionId, string>> = { course: `${progress.lessons.length}/${LESSON_COUNT}`, theory: `${progress.theory.length}/${THEORY_COUNT}`, library: String(shelf.works.length) };
  useEffect(() => {
    if (!open) return; sheet.current?.focus({ preventScroll: true }); const button = more.current;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setEdit(false); } }; window.addEventListener("keydown", k); return () => { window.removeEventListener("keydown", k); button?.focus({ preventScroll: true }); };
  }, [open]);
  const latest = useRef(order); useEffect(() => { latest.current = order; }, [order]);
  const keep = (next: SectionId[]) => { setOrder(next); setSettings({ sections: next }); };
  const step = (id: SectionId, d: 1 | -1) => { const i = shown.findIndex((s) => s.id === id), to = shown[i + d]; if (to) keep(moved(order, id, to.id)); };
  // The row under the finger takes the place of the one being carried. Listened to on the window: the row itself moves about in the list.
  useEffect(() => {
    if (!drag) return;
    const carry = (e: PointerEvent) => { const over = [...list.current!.querySelectorAll<HTMLElement>("[data-section]")].find((r) => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY < b.bottom; })?.dataset.section as SectionId | undefined; if (over && over !== drag) setOrder((o) => moved(o, drag, over)); };
    const drop = () => { setDrag(null); setSettings({ sections: latest.current }); };
    window.addEventListener("pointermove", carry); window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
    return () => { window.removeEventListener("pointermove", carry); window.removeEventListener("pointerup", drop); window.removeEventListener("pointercancel", drop); };
  }, [drag, setSettings]);
  const row = ({ id, icon: Icon, name }: (typeof SECTIONS)[number], i: number) => <li key={id} data-section={id} className={drag === id ? "carried" : ""}>
    <span className="sheet-icon"><Icon size={18} aria-hidden="true" /></span><b>{t(...name)}</b>
    <Button icon disabled={i === 0} aria-label={`${t("Subir", "Move up")}: ${t(...name)}`} onClick={() => step(id, -1)}><ArrowUp size={17} /></Button><Button icon disabled={i === shown.length - 1} aria-label={`${t("Bajar", "Move down")}: ${t(...name)}`} onClick={() => step(id, 1)}><ArrowDown size={17} /></Button>
    <span className="grip" aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); setDrag(id); }}><GripVertical size={19} /></span></li>;
  return <>
    {open && <div className="sheet-veil" onClick={close} />}
    {open && <div ref={sheet} className="more-sheet" role="dialog" aria-label={edit ? t("Ordenar secciones", "Arrange sections") : t("Más secciones", "More sections")} tabIndex={-1}>
      <i className="sheet-grab" aria-hidden="true" />
      <header><h2>{edit ? t("Ordenar secciones", "Arrange sections") : t("Más", "More")}</h2><Button className="sheet-edit" primary={edit} data-testid="sections-edit" onClick={() => setEdit(!edit)}>{edit ? t("Listo", "Done") : t("Ordenar", "Arrange")}</Button></header>
      {edit ? <div className="sheet-body"><p className="muted">{t("Arrastra para cambiar el orden. Las tres primeras quedan siempre a mano en la barra.", "Drag to change the order. The first three are always at hand in the bar.")}</p>
        <ul ref={list} className="sort"><li key="bar" className="part">{t("En la barra", "In the bar")}</li>{bar.map((s, i) => row(s, i))}<li key="more" className="part">{t("En «Más»", "Behind “More”")}</li>{rest.map((s, i) => row(s, i + IN_BAR))}</ul>
        <Button className="sheet-reset" disabled={!saved} onClick={() => keep([])}><RotateCcw size={16} />{t("Volver al orden inicial", "Back to the first order")}</Button></div>
        : <div className="sheet-body"><ul>{rest.map(({ id, icon: Icon, name }) => <li key={id}><button type="button" data-nav={id} aria-current={here === id ? "page" : undefined} onClick={() => visit(id)}><span className="sheet-icon"><Icon size={18} aria-hidden="true" /></span><b>{t(...name)}</b>{count[id] && <small>{count[id]}</small>}<ChevronRight size={17} aria-hidden="true" /></button></li>)}</ul>
          <ul><li><button type="button" onClick={() => setSettings({ theme: dark ? "light" : "dark" })}><span className="sheet-icon plain">{dark ? <Sun size={18} /> : <Moon size={18} />}</span><b>{dark ? t("Tema claro", "Light theme") : t("Tema oscuro", "Dark theme")}</b></button></li></ul></div>}
    </div>}
    <nav className="tab-bar" aria-label={t("Principal", "Main")}>
      {bar.map(({ id, icon: Icon, name }) => <button type="button" key={id} data-nav={id} aria-current={!open && here === id ? "page" : undefined} onClick={() => visit(id)}><i><Icon size={22} aria-hidden="true" /></i><span>{t(...name)}</span></button>)}
      <button type="button" ref={more} data-testid="more" aria-expanded={open} aria-current={open || !bar.some((s) => s.id === here) ? "page" : undefined} onClick={() => (open ? close() : setOpen(true))}><i><Ellipsis size={22} aria-hidden="true" /></i><span>{t("Más", "More")}</span></button>
    </nav>
  </>;
}
