import { ArrowRight, BookOpen, Check, Ear, Hand, Music, Timer } from "lucide-react";
import { useLanguage, useT } from "../i18n";
import { COURSE, LESSON_COUNT, nextLesson } from "../music/course";
import type { LessonKind } from "../music/lesson";
import { useApp } from "../state";
import { Button, Stars } from "../components/ui";
import { Cover, titleOf } from "../components/Cover";

const ICON: Record<LessonKind, typeof Ear> = { theory: BookOpen, ear: Ear, keys: Hand, reading: Music, rhythm: Timer };
export function Course() {
  const { progress, go, shelf } = useApp(), t = useT(), lang = useLanguage(), got = new Map(progress.lessons.map((l) => [l.id, l.stars])), next = nextLesson([...got.keys()]);
  return (
    <main className="page course">
      <header className="page-head"><div><h1>{t("Curso de piano", "Piano course")}</h1><p className="muted">{t("De no haber tocado nunca a leer, acompañar y crear. Doce módulos, en orden, pero puedes saltar a donde quieras.", "From never having played to reading, accompanying and creating. Twelve modules, in order, but you can jump wherever you like.")}</p></div>
        <div className="course-sum"><strong>{got.size}<small>/{LESSON_COUNT}</small></strong><div className="bar"><i style={{ width: `${(100 * got.size) / LESSON_COUNT}%` }} /></div>{next && <Button primary onClick={() => go({ at: "lesson", id: next.id })}>{got.size ? t("Continuar", "Continue") : t("Empezar", "Start")}<ArrowRight size={17} /></Button>}</div></header>
      <ol className="modules">{COURSE.map((m, i) => {
        const done = m.lessons.filter((l) => got.has(l.id)).length, pieces = m.pieces.flatMap((k) => { const w = shelf.works.find((x) => x.work === k); return w ? [w] : []; }), here = next?.module === i;
        return <li key={m.id} className={done === m.lessons.length ? "done" : here ? "here" : ""} id={`module-${m.id}`}>
          <div className="module-head"><span className="module-n">{done === m.lessons.length ? <Check size={20} /> : i + 1}</span><div><h2>{t(m.es, m.en)}</h2><p>{t(m.goalEs, m.goalEn)}</p></div><small>{done}/{m.lessons.length}</small></div>
          <ol className="lessons">{m.lessons.map((l) => { const Icon = ICON[l.kind], s = got.get(l.id); return <li key={l.id}><button type="button" className={next?.id === l.id ? "next" : ""} onClick={() => go({ at: "lesson", id: l.id })} data-lesson={l.id}><Icon size={17} aria-hidden="true" /><span>{t(l.es, l.en)}</span>{s !== undefined ? <Stars n={s} size={13} /> : next?.id === l.id ? <small>{t("Siguiente", "Next")}</small> : null}</button></li>; })}</ol>
          {pieces.length > 0 && <div className="module-pieces"><small>{t("Para tocar después", "To play afterwards")}</small>{pieces.map((w) => <button type="button" key={w.id} onClick={() => go({ at: "piece", work: w.id })}><Cover work={w} size="s" />{titleOf(w, lang)}</button>)}</div>}
        </li>;
      })}</ol>
    </main>
  );
}
