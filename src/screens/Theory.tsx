/** Music and piano theory, to be read in order or looked up. Every topic can be heard and played, and none of it is required to go on. */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, GraduationCap, List, Search } from "lucide-react";
import { TheoryFigure, hush } from "../components/TheoryFigure";
import { PlateFigure, PlateThumb } from "../components/Plate";
import { Button } from "../components/ui";
import { useLanguage, useT } from "../i18n";
import { shuffle } from "../music/exercises";
import { COURSE } from "../music/course";
import { PLATE_IN_TOPIC } from "../plates";
import { useApp } from "../state";
import { useChoiceKeys } from "../choices";
import { useTheory } from "../theory/load";
import { MODULES, plain, textOf, type Ask, type Block, type Part, type Topic } from "../theory/theory";

export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** **bold** and *italic*; nothing else is understood, so a text can never bring markup of its own. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*]+\*)/).map((x, i) => (x.startsWith("***") ? <strong key={i}><em>{x.slice(3, -3)}</em></strong> : x.startsWith("**") ? <strong key={i}>{x.slice(2, -2)}</strong> : x.startsWith("*") && x.length > 2 ? <em key={i}>{x.slice(1, -1)}</em> : x))}</>;
}
export function Theory({ topic }: { topic?: string }) {
  const lang = useLanguage(), t = useT(), { parts, failed } = useTheory(lang);
  if (!parts) return <main className="page theory"><p className="muted" role={failed ? "alert" : undefined}>{failed ? t("No se han podido abrir los textos.", "The texts could not be opened.") : t("Preparando…", "Getting ready…")}</p></main>;
  const all = parts.flatMap((p) => p.topics), at = topic ? all.findIndex((x) => x.id === topic) : -1;
  return at < 0 ? <Index parts={parts} all={all} /> : <Reader key={all[at].id} parts={parts} all={all} at={at} />;
}
function Index({ parts, all }: { parts: Part[]; all: Topic[] }) {
  const t = useT(), { go, progress } = useApp(), [q, setQ] = useState(""), read = new Set(progress.theory.map((x) => x.id)), next = all.find((x) => !read.has(x.id)), index = useMemo(() => all.map((x) => ({ x, text: fold(textOf(x)) })), [all]), words = fold(q).split(/\s+/).filter(Boolean), found = words.length ? index.filter(({ text }) => words.every((w) => text.includes(w))).sort((a, b) => Number(words.every((w) => fold(b.x.title).includes(w))) - Number(words.every((w) => fold(a.x.title).includes(w)))).map(({ x }) => x) : null;
  const row = (x: Topic) => <li key={x.id}><button type="button" data-topic={x.id} className={next?.id === x.id ? "next" : ""} onClick={() => go({ at: "theory", topic: x.id })}><span className={`tick ${read.has(x.id) ? "on" : ""}`} aria-hidden="true">{read.has(x.id) && <Check size={14} />}</span><span>{x.title}</span><small>{read.has(x.id) ? t("Leído", "Read") : `${x.minutes} min`}</small></button></li>;
  return (
    <main className="page theory">
      <header className="page-head"><div><h1>{t("Teoría musical y del piano", "Music and piano theory")}</h1><p className="muted">{t("Todos los conceptos, explicados en orden. Puedes leer, escuchar los ejemplos y tocarlos cuando quieras.", "Every concept, explained in order. You can read, listen to the examples and play them whenever you like.")}</p></div>
        <div className="course-sum"><strong>{read.size}<small>/{all.length}</small></strong><div className="bar"><i style={{ width: `${(100 * read.size) / all.length}%` }} /></div>{next && <Button primary data-testid="theory-continue" onClick={() => go({ at: "theory", topic: next.id })}>{read.size ? t("Continuar", "Continue") : t("Empezar", "Start")}<ArrowRight size={17} /></Button>}</div></header>
      <label className="search"><Search size={18} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Buscar un concepto", "Search for a concept")} aria-label={t("Buscar un concepto", "Search for a concept")} /></label>
      {found ? <section className="theory-part"><p className="muted" aria-live="polite">{found.length === 1 ? t("1 tema", "1 topic") : t(`${found.length} temas`, `${found.length} topics`)}</p><ol>{found.map(row)}</ol></section>
        : <div className="theory-parts">{parts.map((p, i) => { const n = p.topics.filter((x) => read.has(x.id)).length; return <section key={p.id} className="theory-part" data-part={p.id}><PlateThumb of="theory" id={p.id} /><header><span className="module-n">{n === p.topics.length ? <Check size={19} /> : i + 1}</span><div><h2>{p.title}</h2><p>{p.about}</p></div><small>{n}/{p.topics.length}</small></header><ol>{p.topics.map(row)}</ol></section>; })}</div>}
    </main>
  );
}
function Reader({ parts, all, at }: { parts: Part[]; all: Topic[]; at: number }) {
  const t = useT(), { go, progress, setProgress, settings, notify, active } = useApp(), x = all[at], part = parts.find((p) => p.id === x.part)!, read = progress.theory.some((r) => r.id === x.id), after = all[at + 1], before = all[at - 1], top = useRef<HTMLHeadingElement>(null);
  const plate = PLATE_IN_TOPIC[x.id], modules = settings.theory === "with" ? COURSE.filter((m) => MODULES[x.part]?.includes(m.id)) : [];
  useEffect(() => { top.current?.focus({ preventScroll: true }); active(); return () => hush(); }, [active]);
  const mark = (done: boolean) => window.harmonia.call("theoryRead", { id: x.id, done }).then(setProgress).catch((e: Error) => notify(e.message, true));
  const forward = () => { if (!read) void mark(true); go(after ? { at: "theory", topic: after.id } : { at: "theory" }); };
  return (
    <main className="page theory topic-page" data-reading={x.id}>
      <nav className="row spread"><button type="button" className="link" data-testid="theory-index" onClick={() => go({ at: "theory" })}><List size={17} />{t("Todos los temas", "All topics")}</button><span className="muted small">{part.title} · {part.topics.indexOf(x) + 1}/{part.topics.length}</span></nav>
      <article><h1 ref={top} tabIndex={-1}>{x.title}</h1>{x.blocks.map((b, i) => <Fragment key={i}><Piece b={b} />{i === 0 && plate && <PlateFigure id={plate} told />}</Fragment>)}
        {x.ask.map((a, i) => <Question key={i} a={a} />)}
        {modules.length > 0 && <aside className="theory-course"><h2><GraduationCap size={18} />{t("Practícalo en el curso", "Practise it in the course")}</h2><div className="row">{modules.map((m) => <Button key={m.id} data-module={m.id} onClick={() => go({ at: "course", module: m.id })}>{t(m.es, m.en)}</Button>)}</div></aside>}
      </article>
      <footer className="theory-foot">{before ? <Button onClick={() => go({ at: "theory", topic: before.id })}><ArrowLeft size={17} />{t("Anterior", "Previous")}</Button> : <span />}
        <button type="button" className="link" data-testid="theory-read" aria-pressed={read} onClick={() => void mark(!read)}>{read ? <><Check size={16} />{t("Leído", "Read")}</> : t("Marcar como leído", "Mark as read")}</button>
        <Button primary data-testid="theory-next" onClick={forward}><span className="clip">{after ? after.title : t("Terminar", "Finish")}</span><ArrowRight size={17} /></Button></footer>
    </main>
  );
}
function Piece({ b }: { b: Block }) {
  if (b.is === "p") return <p><Rich text={b.text} /></p>;
  if (b.is === "list") return <ul>{b.items.map((x, i) => <li key={i}><Rich text={x} /></li>)}</ul>;
  if (b.is === "table") return <div className="table-wrap"><table><thead><tr>{b.rows[0].map((c, i) => <th key={i}><Rich text={c} /></th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}><Rich text={c} /></td>)}</tr>)}</tbody></table></div>;
  return <TheoryFigure id={b.id} caption={b.caption && plain(b.caption)} />;
}
function Question({ a }: { a: Ask }) {
  const t = useT(), options = useMemo(() => shuffle([a.right, ...a.wrong]), [a]), [tried, setTried] = useState<string[]>([]), done = tried.includes(a.right), box = useRef<HTMLElement>(null);
  const choose = (o: string) => { if (!done && !tried.includes(o)) setTried([...tried, o]); };
  // The piano may be answering an example of the page: only with the question in sight, and nothing else to play.
  const onKey = useChoiceKeys(a, options.length, !done, (i) => { const r = box.current?.getBoundingClientRect(); if (r && r.top >= 0 && r.bottom <= innerHeight && !document.querySelector(".theory-figure :is(.play-staff,.drill)")) choose(options[i]); });
  return <section ref={box} className="theory-ask"><p className="label">{t("Comprueba lo que has leído", "Check what you have read")}</p><h2><Rich text={a.q} /></h2><div className="choices">{options.map((o, i) => <button type="button" key={o} data-key={onKey(i)} data-right={o === a.right} disabled={done || tried.includes(o)} className={tried.includes(o) ? (o === a.right ? "ok" : "bad") : ""} onClick={() => choose(o)}><Rich text={o} /></button>)}</div><p className={`say ${done ? "good" : tried.length ? "bad" : ""}`} aria-live="polite">{done ? <Rich text={a.why} /> : tried.length ? t("No es esa. Prueba otra.", "Not that one. Try another.") : ""}</p></section>;
}
