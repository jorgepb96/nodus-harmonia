/** Finds where to begin: a few passages to play in time and a question after each. Nothing is marked as done; everything stays open. */
import { useMemo, useState } from "react";
import { ArrowRight, Check, Ear, Gauge, X } from "lucide-react";
import { out } from "../audio";
import { hear, PlayStaff, StaffFigure } from "../components/Staff";
import { Button } from "../components/ui";
import { useLanguage, useT } from "../i18n";
import { COURSE, lessonOf, STAGES, stageOf } from "../music/course";
import { shuffle } from "../music/exercises";
import { firstRung, nextRung, PASS, reachedRung, RUNGS, STARTS } from "../music/placement";
import { useApp } from "../state";
import { useChoiceKeys } from "../choices";

export function Placement() {
  const { settings, setSettings, go } = useApp(), t = useT(), lang = useLanguage();
  const [first, setFirst] = useState<number | null>(null), [log, setLog] = useState<Record<number, boolean>>({}), [asking, setAsking] = useState<number | null>(null), [review, setReview] = useState<string[]>([]), [score, setScore] = useState<{ rung: number; best: number; tries: number } | null>(null);
  const at = first === null ? null : asking ?? nextRung(log, first), over = first !== null && at === null, n = reachedRung(log), start = STARTS[n], lesson = lessonOf(start.lesson)!, mod = COURSE[lesson.module], stage = STAGES[stageOf(mod) - 1], rung = at === null ? null : RUNGS[at];
  const settle = (i: number, ok: boolean) => { out.silence(); setScore(null); setLog((l) => ({ ...l, [i]: ok })); setAsking(ok ? i : null); };
  const order = useMemo(() => (asking === null ? [] : shuffle(RUNGS[asking].question.options.map((_, i) => i))), [asking]);
  const answer = (k: number) => { const q = RUNGS[asking!].question; out.silence(); if (k !== 0) setReview((x) => [...x, q.review]); setAsking(null); };
  const onKey = useChoiceKeys(asking, order.length + 1, asking !== null, (i) => answer(order[i] ?? -1));
  const leave = () => { out.silence(); if (!settings.onboarded) setSettings({ onboarded: true }); go({ at: "home" }); };
  const accept = (zero = false) => { const s = zero ? STARTS[0] : start; setSettings({ onboarded: true, placed: { level: s.level, lesson: s.lesson, at: Date.now() }, experience: zero || n === 0 ? "none" : n < 3 ? "some" : "good" }); go({ at: "home" }); go({ at: "lesson", id: s.lesson }); };
  const next = review.filter((id) => (lessonOf(id)?.index ?? 0) < lesson.index);
  return (
    <div className="lesson placement" data-rung={at ?? ""} data-asking={asking !== null} data-over={over}>
      <header><div><strong>{t("Prueba de nivel", "Level test")}</strong><small>{t("Para empezar donde te toca", "To begin where you should")}</small></div><span /><Button icon className="leave" title={t("Salir", "Leave")} aria-label={t("Salir de la prueba", "Leave the test")} onClick={leave}><X size={20} /></Button></header>
      <main className="lesson-main">
        {first === null && <section className="step"><Gauge size={54} strokeWidth={1.5} aria-hidden="true" /><h1>{t("¿Por dónde empiezas?", "Where do you begin?")}</h1><p className="lead">{t("Tocarás de dos a seis pasajes cortos, a tempo, con una pregunta después de cada uno. Si van bien, subimos; si no, bajamos. Son unos cinco minutos.", "You will play two to six short passages, in time, with a question after each one. If they go well, we go up; if not, down. It takes about five minutes.")}</p><p className="muted">{t("Puedes oír cada pasaje antes y repetirlo. Nadie aprueba ni suspende.", "You can hear each passage first and repeat it. Nobody passes or fails.")}</p>
          <div className="choices column">{([["some", t("Toco un poco: empezar por lo sencillo", "I play a little: start with something simple")], ["good", t("Toco con soltura: empezar más arriba", "I play comfortably: start higher up")], ["none", t("No sé qué responder: empezar por lo más fácil", "I do not know: start with the easiest")]] as const).map(([k, label]) => <button type="button" key={k} data-first={k} onClick={() => setFirst(firstRung(k))}>{label}</button>)}</div></section>}
        {rung && asking === null && <section className="step" key={at}><h1>{t(rung.es, rung.en)}</h1><p className="lead">{t("Escúchalo si quieres, y tócalo con la claqueta.", "Hear it if you like, and play it with the clicks.")}</p>
          <PlayStaff example={rung.passage} mode="tempo" goal={PASS} onDone={(r, ok) => { if (ok) settle(at!, true); else setScore((s) => ({ rung: at!, best: Math.max(s?.best ?? 0, Math.round(r.accuracy)), tries: (s?.tries ?? 0) + 1 })); }} />
          <p className="say" aria-live="polite">{score?.rung === at ? t(`Has acertado un ${score!.best} %. Con un ${PASS} % pasas. Prueba otra vez o dilo sin problema: aún no me sale.`, `You got ${score!.best}% right. ${PASS}% is enough. Try again, or just say so: I cannot play it yet.`) : ""}</p><Button data-testid="too-hard" onClick={() => settle(at!, false)}>{t("Aún no me sale", "I cannot play it yet")}</Button></section>}
        {asking !== null && <section className="step" key={`q${asking}`}><h1>{t(RUNGS[asking].question.es, RUNGS[asking].question.en)}</h1>{RUNGS[asking].question.staff && <StaffFigure example={RUNGS[asking].question.staff!} label={t("Ejemplo en el pentagrama", "Example on the staff")} />}{RUNGS[asking].question.hear && <Button className="hear" onClick={() => hear(RUNGS[asking].question.hear!)}><Ear size={19} />{t("Escuchar", "Listen")}</Button>}
          <div className="choices">{order.map((k, i) => <button type="button" key={k} data-key={onKey(i)} data-right={k === 0} onClick={() => answer(k)}>{t(...RUNGS[asking].question.options[k])}</button>)}<button type="button" data-key={onKey(order.length)} onClick={() => answer(-1)}>{t("No lo sé", "I do not know")}</button></div></section>}
        {over && <section className="step" data-start={start.lesson}><h1>{n === 0 ? t("Empiezas desde el principio", "You begin at the beginning") : t(`Empiezas en la etapa ${stage.n}: ${stage.es}`, `You begin at stage ${stage.n}: ${stage.en}`)}</h1><p className="lead">{t("Tu primera lección", "Your first lesson")}: <b>{t(lesson.es, lesson.en)}</b>. {t("Nivel aproximado", "Approximate level")}: {start.level.toLocaleString(lang)}/10.</p>
          {next.length > 0 && <><p className="muted">{t("Antes te vendría bien repasar", "These are worth a look first")}</p><ul className="placement-review">{next.map((id) => { const l = lessonOf(id)!; return <li key={id}><button type="button" className="link" onClick={() => { setSettings({ onboarded: true, placed: { level: start.level, lesson: start.lesson, at: Date.now() }, experience: n < 3 ? "some" : "good" }); go({ at: "home" }); go({ at: "lesson", id }); }}>{t(l.es, l.en)}</button></li>; })}</ul></>}
          {n > 0 && <p className="muted">{t("Las lecciones anteriores siguen abiertas: vuelve a ellas cuando quieras. Y puedes repetir la prueba desde el curso.", "Earlier lessons stay open: go back to them whenever you like. And you can take the test again from the course.")}</p>}
          <div className="row center"><Button primary className="big" data-testid="placement-start" onClick={() => accept()}><Check size={18} />{t("Empezar aquí", "Begin here")}<ArrowRight size={18} /></Button>{n > 0 && <Button onClick={() => accept(true)}>{t("Prefiero empezar de cero", "I would rather start from scratch")}</Button>}</div></section>}
      </main>
    </div>
  );
}
