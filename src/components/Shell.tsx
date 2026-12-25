import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bell, BookOpenText, ChartColumn, ChevronDown, ChevronLeft, ChevronRight, ClipboardCopy, Clock3, Dumbbell, ExternalLink, Folder, FolderHeart, Github, GraduationCap, Heart, House, LibraryBig, Moon, Music2, Piano, Plus, Search, Settings, Sparkles, Sun, UserRound, WandSparkles, Hand } from "lucide-react";
import { author } from "../../package.json";
import { hub } from "../audio";
import { useLanguage, useT } from "../i18n";
import { grouped } from "../music/theory";
import type { Genre } from "../music/library";
import { LESSON_COUNT } from "../music/course";
import { GENRES } from "../screens/Library";
import { lastDays } from "../../shared/streak";
import { THEORY_COUNT } from "../theory/theory";
import { useApp, type Route } from "../state";
import { collectionName } from "./Collections";
import { useMic } from "../mic";
import { HarmoniaMark } from "./HarmoniaMark";
import { Button } from "./ui";

let snap = hub.state();
hub.onState(() => { snap = hub.state(); });
export const useMidi = () => useSyncExternalStore((f) => hub.onState(f), () => snap);
const PROJECTS = [
  ["Nodus Harmonia", "https://github.com/jorgepb96/nodus-harmonia", "Curso de piano, ejercicios y partituras.", "Piano course, exercises and scores."],
  ["Nodus Research", "https://github.com/jorgepb96/nodus-research", "Espacio de investigación local para conectar fuentes, notas e ideas.", "A local research space to connect sources, notes and ideas."],
  ["Nodus Imago", "https://github.com/jorgepb96/nodus-imago", "Catálogo y análisis de colecciones visuales.", "Cataloguing and analysis of visual collections."],
  ["Nodus for Zotero", "https://github.com/jorgepb96/nodus-for-zotero", "Complemento para anotar, traducir y escuchar tus lecturas en Zotero.", "An add-on to annotate, translate and listen to your reading in Zotero."],
] as const;
/** The pill in the middle of the bar, as in the other Nodus apps: what this is, how to cite it and its sisters. */
function About() {
  const t = useT(), id = useId(), { info, notify } = useApp(), [copied, setCopied] = useState(false), edition = `${t("Versión", "Version")} ${info.version}`;
  const cite = `Pérez Burgueño, J. (2026). Nodus Harmonia (${edition}) [Software]. GitHub.`, open = (url: string) => void window.harmonia.call("openExternalLink", { url }).catch((e: Error) => notify(e.message, true));
  // React 18 passes these native popover attributes through in lowercase.
  const trigger = { popovertarget: id }, panel = { popover: "auto" }, name = t("Acerca de Nodus Harmonia", "About Nodus Harmonia");
  return <><button {...trigger} type="button" className="nodus-badge" aria-haspopup="dialog" aria-label={name} title={name} onClick={() => setCopied(false)}><HarmoniaMark size={20} />HARMONIA<ChevronDown size={13} aria-hidden="true" /></button>
    <aside {...panel} id={id} className="about-pop" role="dialog" aria-label={name}><div>
      <header><HarmoniaMark size={40} /><div><h2>Nodus Harmonia</h2><p>{author}</p></div></header>
      <section><p className="about-line"><strong>{edition}</strong><span>AGPL-3.0</span></p><div><h3>{t("Cómo citar", "How to cite")}</h3><p>{cite}</p><Button onClick={() => void navigator.clipboard.writeText(`${cite} ${PROJECTS[0][1]}`).then(() => setCopied(true)).catch((e: Error) => notify(e.message, true))}><ClipboardCopy size={15} /><span aria-live="polite">{copied ? t("Copiada", "Copied") : t("Copiar cita", "Copy citation")}</span></Button></div></section>
      <h3>{t("Repositorios", "Repositories")}</h3><ul>{PROJECTS.map(([n, url, es, en]) => <li key={url}><button type="button" data-repo={url} onClick={() => open(url)}><Github size={16} /><span><b>{n}</b><small>{t(es, en)}</small></span><ExternalLink size={13} /></button></li>)}</ul>
    </div></aside></>;
}
export function Header({ unread, onBell, collapsed, onCollapse }: { unread: number; onBell: (e: React.MouseEvent<HTMLElement>) => void; collapsed: boolean; onCollapse: () => void }) {
  const t = useT(), { route, go, progress, settings, setSettings, info } = useApp(), midi = useMidi(), ear = useMic().on, dark = settings.theme === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : settings.theme === "dark", mins = Math.floor(lastDays(progress.days, 1, Date.now())[0].seconds / 60), menu = collapsed ? t("Mostrar menú lateral", "Show the side menu") : t("Ocultar menú lateral", "Hide the side menu");
  return (
    <header className={`nodus-header ${info.platform === "darwin" ? "mac" : ""}`}>
      <button type="button" className="nodus-brand" aria-label={menu} title={menu} aria-expanded={!collapsed} onClick={onCollapse}><HarmoniaMark size={28} />{collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}</button>
      <About />
      <div className="nodus-actions">
        <button type="button" className={`today-pill ${mins >= settings.goalMinutes ? "full" : ""}`} title={t("Tiempo de hoy y objetivo diario", "Time today and daily goal")} onClick={() => go({ at: "progress" })}><Clock3 size={15} />{mins}/{settings.goalMinutes} min</button>
        <Button icon title={t("Buscar", "Search")} aria-label={t("Buscar", "Search")} onClick={() => { if (route.at !== "library") go({ at: "library" }); setTimeout(() => document.querySelector<HTMLInputElement>(".search input")?.focus(), 80); }}><Search size={18} /></Button>
        <Button icon className={midi.input || ear ? "piano-on" : ""} title={midi.input ? hub.inputName ?? "" : ear ? t("Escuchando por el micrófono", "Listening through the microphone") : t("Conectar piano", "Connect piano")} aria-label={midi.input ? `${t("Piano conectado", "Piano connected")}: ${hub.inputName}` : ear ? t("Escuchando por el micrófono", "Listening through the microphone") : t("Conectar piano", "Connect piano")} onClick={() => go({ at: "settings", tab: "piano" })}><Piano size={18} /></Button>
        <Button icon className="theme" title={dark ? t("Tema claro", "Light theme") : t("Tema oscuro", "Dark theme")} aria-label={dark ? t("Tema claro", "Light theme") : t("Tema oscuro", "Dark theme")} onClick={() => setSettings({ theme: dark ? "light" : "dark" })}>{dark ? <Sun size={18} /> : <Moon size={18} />}</Button>
        <Button icon data-notifications-trigger="" title={t("Notificaciones", "Notifications")} aria-label={unread ? `${t("Notificaciones", "Notifications")}: ${unread}` : t("Notificaciones", "Notifications")} onClick={onBell} className="bell"><Bell size={18} />{unread > 0 && <em>{unread}</em>}</Button>
        <i className="divider" /><Button icon title={t("Ajustes", "Settings")} aria-label={t("Ajustes", "Settings")} onClick={() => go({ at: "settings" })}><Settings size={18} /></Button>
      </div>
    </header>
  );
}
const COLLECTIONS: Genre[] = ["classic", "folk", "xmas", "kids", "world", "anthem", "spiritual", "ragtime"];
export function Sidebar({ onImport }: { onImport: () => void }) {
  const t = useT(), lang = useLanguage(), { route, go, shelf, progress, marks, info, settings } = useApp(), ai = info.platform !== "web" && settings.ai.wanted, [open, setOpen] = useState(() => localStorage.getItem("harmonia.collections") !== "0"), here = route.at === "library" ? route : null, num = (n: number) => grouped(n, lang);
  const item = (r: Route, icon: ReactNode, label: string, on: boolean, right?: string, sub = false, wide = false) => <button type="button" data-nav={r.at} className={`nav-item ${sub ? "sub" : ""} ${wide ? "wide-only" : ""}`} title={label} aria-current={on ? "page" : undefined} onClick={() => go(r)}>{icon}<span>{label}</span>{right !== undefined && <small>{right}</small>}</button>;
  const count = (g: Genre) => shelf.works.filter((w) => w.genre === g).length, mine = count("mine"), loved = shelf.works.filter((w) => w.versions.some((v) => marks.favourite.has(v.id))).length;
  return (
    <aside className="sidebar">
      <nav aria-label={t("Principal", "Main")}>
        {item({ at: "home" }, <House size={18} />, t("Inicio", "Home"), route.at === "home")}
        {item({ at: "course" }, <GraduationCap size={18} />, t("Curso", "Course"), route.at === "course" || route.at === "lesson", `${progress.lessons.length}/${LESSON_COUNT}`)}
        {item({ at: "theory" }, <BookOpenText size={18} />, t("Teoría", "Theory"), route.at === "theory", `${progress.theory.length}/${THEORY_COUNT}`)}
        {item({ at: "exercises" }, <Dumbbell size={18} />, t("Ejercicios", "Exercises"), route.at === "exercises")}
        {item({ at: "technique" }, <Hand size={18} />, t("Técnica", "Technique"), route.at === "technique")}
        {ai && item({ at: "tutor" }, <Sparkles size={18} />, t("Tutor IA", "AI Tutor"), route.at === "tutor", undefined, false, true)}
        {ai && item({ at: "composer" }, <WandSparkles size={18} />, t("Compositor IA", "AI Composer"), route.at === "composer", undefined, false, true)}
        {item({ at: "progress" }, <ChartColumn size={18} />, t("Progreso", "Progress"), route.at === "progress")}
        {item({ at: "library" }, <LibraryBig size={18} />, t("Biblioteca", "Library"), route.at === "piece" || (here !== null && !here.genre && !here.only && !here.collection), num(shelf.works.length))}
        <div className="nav-group"><button type="button" aria-expanded={open} onClick={() => { setOpen(!open); localStorage.setItem("harmonia.collections", open ? "0" : "1"); }}><ChevronRight size={12} />{t("Colecciones", "Collections")}</button><Button icon title={t("Importar partituras", "Import scores")} aria-label={t("Importar partituras", "Import scores")} onClick={onImport}><Plus size={16} /></Button></div>
        {open && <div className="nav-sub">
          {item({ at: "library", only: "favourites" }, <Heart size={16} />, t("Favoritas", "Favourites"), here?.only === "favourites", num(loved), true)}
          {mine > 0 && item({ at: "library", only: "mine" }, <UserRound size={16} />, t("Mis partituras", "My scores"), here?.only === "mine", num(mine), true)}
          {progress.collections.map((c) => <div key={c.id}>{item({ at: "library", collection: c.id }, <Folder size={16} />, collectionName(c, t), here?.collection === c.id, num(c.pieces.filter((p) => shelf.byWork.has(p)).length), true)}</div>)}
          {COLLECTIONS.map((g) => <div key={g}>{item({ at: "library", genre: g }, g === "classic" ? <FolderHeart size={16} /> : <Music2 size={16} />, t(...GENRES[g]), here?.genre === g, num(count(g)), true)}</div>)}</div>}
      </nav>
      <div className="side-foot">{item({ at: "settings" }, <Settings size={18} />, t("Ajustes", "Settings"), route.at === "settings")}</div>
    </aside>
  );
}
