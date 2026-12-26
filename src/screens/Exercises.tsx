import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Dumbbell, Ear, Eye, Keyboard as KeyIcon, Music, Sparkles, Timer } from "lucide-react";
import { failure, prepareRound, tutoring, tutorRequest, useJob } from "../ai";
import { Drill } from "../components/Drill";
import { AutoSwitch } from "../components/AutoSwitch";
import { Working } from "./Composer";
import type { CustomDrill } from "../music/custom";
import { Button, Segmented } from "../components/ui";
import { exerciseLevel, weakest, EXERCISE_SKILL } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { GROUPS, NAMES, type ExerciseType, type Level } from "../music/exercises";
import { useApp } from "../state";
import { useSight } from "./Sight";
import { SKILL_NAMES } from "../skills";

const ICON = { keyboard: KeyIcon, reading: Music, rhythm: Timer, ear: Ear, build: Dumbbell } as Record<string, typeof Ear>;
const ROUND = 10;
export function Exercises({ type, level }: { type?: string; level?: 1 | 2 | 3 }) {
  const { coach, profile, progress, setProgress, notify, go, settings, shelf, info } = useApp(), t = useT(), lang = useLanguage(), weak = weakest(profile), sight = useSight();
  const [what, setWhat] = useState<ExerciseType>((type as ExerciseType) ?? (Object.keys(EXERCISE_SKILL).find((k) => EXERCISE_SKILL[k] === weak[0]) as ExerciseType) ?? "find"), [lv, setLv] = useState<Level>(level ?? exerciseLevel(what, coach.exercises, profile)), [round, setRound] = useState(0), [end, setEnd] = useState<{ right: number; up: Level | null } | null>(null);
  useEffect(() => { if (type) { setWhat(type as ExerciseType); setEnd(null); setRound((r) => r + 1); if (level) setLv(level); } }, [type, level]);
  const choose = (x: ExerciseType) => { setWhat(x); setLv(exerciseLevel(x, coach.exercises, profile)); setEnd(null); setRound((r) => r + 1); };
  // A round written by a model for this kind and this level, when there is one set up.
  const job = useJob(tutoring), [made, setMade] = useState<{ round: number; drill: CustomDrill } | null>(null), drill = made?.round === round ? made.drill : null, size = drill?.questions.length ?? ROUND, model = settings.ai.tutor;
  const ask = async () => { if (!model) { go({ at: "tutor" }); return; } const d = await prepareRound({ ...tutorRequest({ language: lang, goal: "", minutes: 10, coach, profile, shelf, only: what, onlyLevel: lv }), only: what, onlyLevel: lv }, model); if (d) { const n = Date.now(); setWhat(d.type); setLv(d.level); setMade({ round: n, drill: d }); setEnd(null); setRound(n); } };
  const over = useCallback((right: number) => {
    setEnd({ right, up: right >= size - 1 && lv < 3 ? ((lv + 1) as Level) : null });
    void window.harmonia.call("exerciseDone", { type: what, level: lv, right, total: size }).then(setProgress).catch((e: Error) => notify(e.message, true));
  }, [lv, what, size, setProgress, notify]);
  const stat = progress.exercises.find((e) => e.type === what && e.level === lv);
  return (
    <main className="page exercises">
      <header className="page-head"><div><h1>{t("Ejercicios", "Exercises")}</h1><p className="muted">{t("Doce tipos, preguntas nuevas cada vez. Responde aquí o con tu piano.", "Twelve types, new questions every time. Answer here or on your piano.")}</p></div>
        <div className="head-side"><AutoSwitch /><Segmented label={t("Dificultad", "Difficulty")} value={lv} onChange={(v) => { setLv(v); setEnd(null); setRound((r) => r + 1); }} options={[{ value: 1, label: t("Suave", "Gentle") }, { value: 2, label: t("Medio", "Medium") }, { value: 3, label: t("Exigente", "Tough") }] as { value: Level; label: string }[]} /></div></header>
      <button type="button" className="sight-due" data-testid="sight-open" onClick={() => go({ at: "sight" })}><Eye size={20} /><span><b>{t("Lectura a primera vista", "Sight-reading")}</b><small>{!sight ? "" : sight.mean !== null ? t(`Esta semana, ${sight.mean} %. Vuelve el lunes.`, `This week, ${sight.mean} %. Come back on Monday.`) : sight.parts.length ? t(`${sight.parts.length} de 3 fragmentos leídos`, `${sight.parts.length} of 3 passages read`) : t("El examen de esta semana te espera: tres fragmentos nuevos.", "This week’s exam is waiting: three new passages.")}</small></span><ArrowRight size={18} aria-hidden="true" /></button>
      <div className="gym"><nav aria-label={t("Tipos de ejercicio", "Kinds of exercise")}>{GROUPS.map((g) => { const I = ICON[g.id]; return <div key={g.id}><h2><I size={16} />{t(...g.name)}</h2>{g.types.map((x) => { const best = Math.max(0, ...progress.exercises.filter((e) => e.type === x).map((e) => e.best)); return <button type="button" key={x} aria-pressed={x === what} onClick={() => choose(x)} data-exercise={x}><span>{t(...NAMES[x])}{weak.includes(EXERCISE_SKILL[x]) && <em>{t("Te conviene", "Worth your time")}</em>}</span>{best > 0 && <small>{best} %</small>}</button>; })}</div>; })}</nav>
        <section className="card gym-card" aria-label={t(...NAMES[what])}>
          {end ? <div className="drill-end"><p className="score-big">{end.right}<small>/{size}</small></p><h2>{end.right === size ? t("Perfecto", "Perfect") : end.right >= size * 0.8 ? t("Muy bien", "Very good") : end.right >= size * 0.6 ? t("Vas por buen camino", "You are on the right track") : t("Se aprende repitiendo", "Repetition is how it sticks")}</h2>
            <p className="muted">{end.up ? t("Esto ya lo dominas: prueba con más dificultad.", "You have this one: try it harder.") : end.right < size * 0.6 && lv > 1 ? t("Baja un punto la dificultad y volverá más firme.", "Take the difficulty down a notch and it will come back firmer.") : t("Otra ronda lo afianza.", "Another round will settle it.")}</p>
            <div className="row center">{end.up ? <Button primary onClick={() => { setLv(end.up!); setEnd(null); setRound((r) => r + 1); }}>{t("Subir de dificultad", "Make it harder")}</Button> : null}<Button primary={!end.up} onClick={() => { setEnd(null); setRound((r) => r + 1); }}>{t("Otra ronda", "Another round")}</Button><Button onClick={() => go({ at: "home" })}>{t("Volver al inicio", "Back home")}</Button></div></div>
            : <>{drill && <p className="made-for"><Sparkles size={15} />{drill.why || t("Ronda preparada para ti", "A round prepared for you")}</p>}<Drill key={`${what}${lv}${round}`} type={what} level={lv} n={size} questions={drill?.questions} onEnd={over} /></>}
          {job.busy ? <Working text={t("Preparando preguntas nuevas…", "Preparing new questions…")} onCancel={tutoring.cancel} /> : info.platform !== "web" && settings.ai.wanted && <div className="row center gym-ai"><Button data-testid="ai-round" onClick={() => void ask()}><Sparkles size={16} />{t("Ronda a mi medida con IA", "A round made for me with AI")}</Button><button type="button" className="link" onClick={() => go({ at: "tutor" })}>{t("Sesión completa con el Tutor", "A full session with the Tutor")}</button></div>}
          {job.error && <p role="alert" className="bad">{failure(job.error, t)}</p>}
          {stat && <p className="gym-stat muted">{t(`Llevas ${stat.right} aciertos de ${stat.total} en este nivel. Mejor ronda: ${stat.best} %.`, `${stat.right} right out of ${stat.total} at this level so far. Best round: ${stat.best} %.`)} {t("Entrena", "Trains")}: {t(...SKILL_NAMES[EXERCISE_SKILL[what]]).toLowerCase()}.</p>}
        </section></div>
    </main>
  );
}
