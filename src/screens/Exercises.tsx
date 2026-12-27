import { useCallback, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Dumbbell, Ear, Eye, Keyboard as KeyIcon, List, Music, Sparkles, Timer } from "lucide-react";
import { failure, prepareRound, tutoring, tutorRequest, useJob } from "../ai";
import { Drill } from "../components/Drill";
import { AutoSwitch } from "../components/AutoSwitch";
import { Working } from "./Composer";
import type { CustomDrill } from "../music/custom";
import { PlateThumb } from "../components/Plate";
import { Button, Segmented } from "../components/ui";
import { exerciseLevel, weakest, EXERCISE_SKILL } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { GROUPS, NAMES, type ExerciseType, type Level } from "../music/exercises";
import { useApp } from "../state";
import { useSight } from "./Sight";
import { SKILL_NAMES } from "../skills";

const ICON = { keyboard: KeyIcon, reading: Music, rhythm: Timer, ear: Ear, build: Dumbbell } as Record<string, typeof Ear>;
const ROUND = 10;
/** From this mark on, a kind of exercise counts as known. */
const KNOWN = 80;
/** The list of what there is, or one exercise: the same two steps as the theory. */
export function Exercises({ type, level }: { type?: string; level?: 1 | 2 | 3 }) {
  return type && type in NAMES ? <Exercise key={`${type}${level ?? ""}`} type={type as ExerciseType} level={level} /> : <Index />;
}
function Index() {
  const { profile, progress, go } = useApp(), t = useT(), weak = weakest(profile), sight = useSight(), all = GROUPS.flatMap((g) => g.types), best = (x: ExerciseType) => Math.max(0, ...progress.exercises.filter((e) => e.type === x).map((e) => e.best)), known = all.filter((x) => best(x) >= KNOWN).length;
  const next = all.find((x) => EXERCISE_SKILL[x] === weak[0]) ?? all.find((x) => best(x) < KNOWN) ?? all[0], open = (type: ExerciseType) => go({ at: "exercises", type });
  return (
    <main className="page exercises">
      <header className="page-head"><div><h1>{t("Ejercicios", "Exercises")}</h1><p className="muted">{t("Doce tipos, preguntas nuevas cada vez. Responde aquí o con tu piano.", "Twelve types, new questions every time. Answer here or on your piano.")}</p></div>
        <div className="course-sum"><strong>{known}<small>/{all.length}</small></strong><div className="bar"><i style={{ width: `${(100 * known) / all.length}%` }} /></div><Button primary data-testid="exercise-next" title={t(...NAMES[next])} onClick={() => open(next)}>{known || progress.exercises.length ? t("Continuar", "Continue") : t("Empezar", "Start")}<ArrowRight size={17} /></Button></div></header>
      <button type="button" className="sight-due" data-testid="sight-open" onClick={() => go({ at: "sight" })}><Eye size={20} /><span><b>{t("Lectura a primera vista", "Sight-reading")}</b><small>{!sight ? "" : sight.mean !== null ? t(`Esta semana, ${sight.mean} %. Vuelve el lunes.`, `This week, ${sight.mean} %. Come back on Monday.`) : sight.parts.length ? t(`${sight.parts.length} de 3 fragmentos leídos`, `${sight.parts.length} of 3 passages read`) : t("El examen de esta semana te espera: tres fragmentos nuevos.", "This week’s exam is waiting: three new passages.")}</small></span><ArrowRight size={18} aria-hidden="true" /></button>
      <div className="theory-parts">{GROUPS.map((g, i) => { const I = ICON[g.id], n = g.types.filter((x) => best(x) >= KNOWN).length; return <section key={g.id} className="theory-part" data-part={g.id}><PlateThumb of="exercise" id={g.id} /><header><span className="module-n">{n === g.types.length ? <Check size={19} /> : i + 1}</span><div><h2>{t(...g.name)}</h2><p>{t(...g.about)}</p></div><small>{n}/{g.types.length}</small></header>
        <ol>{g.types.map((x) => { const b = best(x); return <li key={x}><button type="button" data-exercise={x} className={x === next ? "next" : ""} onClick={() => open(x)}><I size={17} aria-hidden="true" className="kind" /><span>{t(...NAMES[x])}</span>{weak.includes(EXERCISE_SKILL[x]) && <small className="due">{t("Te conviene", "Worth your time")}</small>}{b > 0 && <small className={b >= KNOWN ? "good" : ""}>{b} %</small>}</button></li>; })}</ol></section>; })}</div>
    </main>
  );
}
function Exercise({ type, level }: { type: ExerciseType; level?: Level }) {
  const { coach, profile, progress, setProgress, notify, go, settings, shelf, info } = useApp(), t = useT(), lang = useLanguage(), what = type, group = GROUPS.find((g) => g.types.includes(type))!, all = GROUPS.flatMap((g) => g.types), at = all.indexOf(type), before = all[at - 1], after = all[at + 1];
  const [lv, setLv] = useState<Level>(level ?? exerciseLevel(what, coach.exercises, profile)), [round, setRound] = useState(0), [end, setEnd] = useState<{ right: number; up: Level | null } | null>(null);
  // A round written by a model for this kind and this level, when there is one set up.
  const job = useJob(tutoring), [made, setMade] = useState<{ round: number; drill: CustomDrill } | null>(null), drill = made?.round === round ? made.drill : null, size = drill?.questions.length ?? ROUND, model = settings.ai.tutor;
  const ask = async () => { if (!model) { go({ at: "tutor" }); return; } const d = await prepareRound({ ...tutorRequest({ language: lang, goal: "", minutes: 10, coach, profile, shelf, only: what, onlyLevel: lv }), only: what, onlyLevel: lv }, model); if (d) { const n = Date.now(); setLv(d.level); setMade({ round: n, drill: d }); setEnd(null); setRound(n); } };
  const over = useCallback((right: number) => {
    setEnd({ right, up: right >= size - 1 && lv < 3 ? ((lv + 1) as Level) : null });
    void window.harmonia.call("exerciseDone", { type: what, level: lv, right, total: size }).then(setProgress).catch((e: Error) => notify(e.message, true));
  }, [lv, what, size, setProgress, notify]);
  const stat = progress.exercises.find((e) => e.type === what && e.level === lv);
  return (
    <main className="page exercises exercise-page">
      <header className="page-head"><div><button type="button" className="link" data-testid="exercise-index" onClick={() => go({ at: "exercises" })}><List size={17} />{t("Todos los ejercicios", "All exercises")}</button><h1>{t(...NAMES[what])}</h1><p className="muted">{t(...group.about)}</p></div>
        <div className="head-side"><AutoSwitch /><Segmented label={t("Dificultad", "Difficulty")} value={lv} onChange={(v) => { setLv(v); setEnd(null); setRound((r) => r + 1); }} options={[{ value: 1, label: t("Suave", "Gentle") }, { value: 2, label: t("Medio", "Medium") }, { value: 3, label: t("Exigente", "Tough") }] as { value: Level; label: string }[]} /></div></header>
        <section className="card gym-card" aria-label={t(...NAMES[what])}>
          {end ? <div className="drill-end"><p className="score-big">{end.right}<small>/{size}</small></p><h2>{end.right === size ? t("Perfecto", "Perfect") : end.right >= size * 0.8 ? t("Muy bien", "Very good") : end.right >= size * 0.6 ? t("Vas por buen camino", "You are on the right track") : t("Se aprende repitiendo", "Repetition is how it sticks")}</h2>
            <p className="muted">{end.up ? t("Esto ya lo dominas: prueba con más dificultad.", "You have this one: try it harder.") : end.right < size * 0.6 && lv > 1 ? t("Baja un punto la dificultad y volverá más firme.", "Take the difficulty down a notch and it will come back firmer.") : t("Otra ronda lo afianza.", "Another round will settle it.")}</p>
            <div className="row center">{end.up ? <Button primary onClick={() => { setLv(end.up!); setEnd(null); setRound((r) => r + 1); }}>{t("Subir de dificultad", "Make it harder")}</Button> : null}<Button primary={!end.up} onClick={() => { setEnd(null); setRound((r) => r + 1); }}>{t("Otra ronda", "Another round")}</Button><Button onClick={() => go({ at: "exercises" })}>{t("Todos los ejercicios", "All exercises")}</Button></div></div>
            : <>{drill && <p className="made-for"><Sparkles size={15} />{drill.why || t("Ronda preparada para ti", "A round prepared for you")}</p>}<Drill key={`${what}${lv}${round}`} type={what} level={lv} n={size} questions={drill?.questions} onEnd={over} /></>}
          {job.busy ? <Working text={t("Preparando preguntas nuevas…", "Preparing new questions…")} onCancel={tutoring.cancel} /> : info.platform !== "web" && settings.ai.wanted && <div className="row center gym-ai"><Button data-testid="ai-round" onClick={() => void ask()}><Sparkles size={16} />{t("Ronda a mi medida con IA", "A round made for me with AI")}</Button><button type="button" className="link" onClick={() => go({ at: "tutor" })}>{t("Sesión completa con el Tutor", "A full session with the Tutor")}</button></div>}
          {job.error && <p role="alert" className="bad">{failure(job.error, t)}</p>}
          {stat && <p className="gym-stat muted">{t(`Llevas ${stat.right} aciertos de ${stat.total} en este nivel. Mejor ronda: ${stat.best} %.`, `${stat.right} right out of ${stat.total} at this level so far. Best round: ${stat.best} %.`)} {t("Entrena", "Trains")}: {t(...SKILL_NAMES[EXERCISE_SKILL[what]]).toLowerCase()}.</p>}
        </section>
      <footer className="theory-foot">{before ? <Button onClick={() => go({ at: "exercises", type: before })}><ArrowLeft size={17} /><span className="clip">{t(...NAMES[before])}</span></Button> : <span />}{after ? <Button data-testid="exercise-after" onClick={() => go({ at: "exercises", type: after })}><span className="clip">{t(...NAMES[after])}</span><ArrowRight size={17} /></Button> : <span />}</footer>
    </main>
  );
}
