import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, BookOpenText, Check, CheckCheck, Ear, Gauge, Hand, Music, Timer } from "lucide-react";
import { useLanguage, useT } from "../i18n";
import { COURSE, LESSON_COUNT, nextLesson, STAGES, stageOf } from "../music/course";
import { PlateThumb } from "../components/Plate";
import { Repertoire } from "../components/Repertoire";
import { KnownLessons } from "../components/KnownLessons";
import type { LessonKind, Stage } from "../music/lesson";
import { useTheory } from "../theory/load";
import { MODULES } from "../theory/theory";
import { useApp } from "../state";
import { Button, Stars } from "../components/ui";
import { Cover, titleOf } from "../components/Cover";

const ICON: Record<LessonKind, typeof Ear> = { theory: BookOpen, ear: Ear, keys: Hand, reading: Music, rhythm: Timer };
// Coming back from a lesson finds the stage one was looking at, unless the level test has said another since.
let looking: { stage: Stage; placed: number } | null = null;
export function Course({ stage, module }: { stage?: Stage; module?: string }) {
  const { progress, setProgress, settings, go, shelf, notify } = useApp(), t = useT(), lang = useLanguage(), got = new Map(progress.lessons.map((l) => [l.id, l.stars])), next = nextLesson([...got.keys()], settings.placed.lesson), here = next ? stageOf(COURSE[next.module]) : 5;
  const [open, setOpen] = useState<Stage>(stage ?? (module ? stageOf(COURSE.find((m) => m.id === module)!) : undefined) ?? (looking?.placed === settings.placed.at ? looking.stage : here)), now = STAGES[open - 1]; useEffect(() => { looking = { stage: open, placed: settings.placed.at }; }, [open, settings.placed.at]);
  const [ticks, setTicks] = useState<Set<string> | null>(null), save = () => void window.harmonia.call("lessonsKnown", { ids: [...ticks!] }).then((p) => { setProgress(p); setTicks(null); }).catch((e: Error) => notify(e.message, true));
  const { parts } = useTheory(lang), read = new Set(progress.theory.map((x) => x.id));
  useEffect(() => { if (module) document.getElementById(`module-${module}`)?.scrollIntoView({ block: "start" }); }, [module]);
  const theoryOf = (id: string) => (settings.theory === "with" ? parts?.find((p) => MODULES[p.id]?.includes(id)) : undefined);
  const count = (n: Stage) => { const l = COURSE.filter((m) => stageOf(m) === n).flatMap((m) => m.lessons); return [l.filter((x) => got.has(x.id)).length, l.length]; };
  return (
    <main className="page course">
      <header className="page-head"><div><h1>{t("Curso de piano", "Piano course")}</h1><p className="muted">{t("De no haber tocado nunca a preparar grandes obras, en cinco etapas. Van en orden, pero puedes saltar a donde quieras.", "From never having played to preparing great works, in five stages. They go in order, but you can jump wherever you like.")}</p></div>
        <div className="course-sum"><strong>{got.size}<small>/{LESSON_COUNT}</small></strong><div className="bar"><i style={{ width: `${(100 * got.size) / LESSON_COUNT}%` }} /></div><Button onClick={() => go({ at: "placement" })} data-testid="placement"><Gauge size={17} />{t("Prueba de nivel", "Level test")}</Button>{!ticks && <Button data-testid="known-edit" onClick={() => setTicks(new Set(progress.lessons.filter((l) => !l.stars).map((l) => l.id)))}><CheckCheck size={17} />{t("Lo que ya sé", "What I know")}</Button>}{next && <Button primary onClick={() => go({ at: "lesson", id: next.id })}>{got.size ? t("Continuar", "Continue") : t("Empezar", "Start")}<ArrowRight size={17} /></Button>}</div></header>
      {ticks ? <section className="stack"><p className="muted">{t("Marca lo que ya sabes y desmarca lo que quieras repasar. Con Mayús pulsada, cambias varias a la vez.", "Tick what you already know and untick what you want to go over. Hold Shift to change several at once.")}</p><KnownLessons known={ticks} done={new Set(progress.lessons.filter((l) => l.stars > 0).map((l) => l.id))} onChange={setTicks} /><div className="row sticky-save"><Button onClick={() => setTicks(null)}>{t("Cancelar", "Cancel")}</Button><Button primary data-testid="known-save" onClick={save}>{t("Guardar", "Save")}</Button></div></section> : <>
      <div className="stages" role="tablist" aria-label={t("Etapas", "Stages")}>{STAGES.map((s) => { const [done, all] = count(s.n); return <button type="button" role="tab" key={s.n} data-stage={s.n} aria-selected={s.n === open} onClick={() => setOpen(s.n)}><small>{s.n === here && next ? <><span className="stage-n">{t("Etapa", "Stage")} {s.n} · </span><i className="stage-here">{t("vas por aquí", "you are here")}</i></> : <>{t("Etapa", "Stage")} {s.n}</>}</small><b>{t(s.es, s.en)}</b><span>{t("Niveles", "Levels")} {s.levels[0]}–{s.levels[1]}</span><i className="track"><i style={{ width: `${(100 * done) / all}%` }} /></i><small>{done}/{all} {t("lecciones", "lessons")}</small></button>; })}</div>
      <Repertoire most={12} />
      <p className="lead">{t(now.aboutEs, now.aboutEn)}</p>
      {open === 5 && <p className="muted">{t("La app mide notas, ritmo e intensidad, pero no ve tu postura ni tu tensión. En esta etapa conviene que te escuche también alguien que enseñe piano.", "The app measures notes, rhythm and loudness, but it cannot see your posture or your tension. At this stage it is wise to have a piano teacher listen to you too.")}</p>}
      <ol className="modules">{COURSE.map((m, i) => {
        if (stageOf(m) !== open) return null;
        const done = m.lessons.filter((l) => got.has(l.id)).length, pieces = m.pieces.flatMap((k) => { const w = shelf.works.find((x) => x.work === k); return w ? [w] : []; }), at = next?.module === i, part = theoryOf(m.id);
        return <li key={m.id} className={done === m.lessons.length ? "done" : at ? "here" : ""} id={`module-${m.id}`}>
          <div className="module-side"><div className="module-head"><span className="module-n">{done === m.lessons.length ? <Check size={20} /> : i + 1}</span><div><h2>{t(m.es, m.en)}</h2><p>{t(m.goalEs, m.goalEn)}{m.extra ? ` ${t("Es opcional.", "It is optional.")}` : ""}</p></div><small>{done}/{m.lessons.length}</small></div><PlateThumb of="course" id={m.id} /></div>
          <ol className="lessons">{m.lessons.map((l) => { const Icon = ICON[l.kind], s = got.get(l.id); return <li key={l.id}><button type="button" className={next?.id === l.id ? "next" : ""} onClick={() => go({ at: "lesson", id: l.id })} data-lesson={l.id}><Icon size={17} aria-hidden="true" /><span>{t(l.es, l.en)}</span>{s ? <Stars n={s} size={13} /> : s === 0 ? <small className="knew"><Check size={13} />{t("Ya lo sabías", "You knew it")}</small> : next?.id === l.id ? <small>{t("Siguiente", "Next")}</small> : null}</button></li>; })}</ol>
          {part && <button type="button" className="link module-theory" data-theory={part.id} onClick={() => go({ at: "theory", topic: (part.topics.find((x) => !read.has(x.id)) ?? part.topics[0]).id })}><BookOpenText size={16} />{t("Teoría", "Theory")}: {part.title}<ArrowRight size={15} /></button>}
          {pieces.length > 0 && <div className="module-pieces"><small>{t("Para tocar después", "To play afterwards")}</small>{pieces.map((w) => <button type="button" key={w.id} onClick={() => go({ at: "piece", work: w.id })}><Cover work={w} size="s" />{titleOf(w, lang)}</button>)}</div>}
        </li>;
      })}</ol></>}
    </main>
  );
}
