/** Practice prepared by a model from what the pupil has really done. The app asks, marks and keeps the score. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight, GraduationCap, Play, Sparkles, Trash2 } from "lucide-react";
import { STUDY_COLLECTION, type TutorSession } from "../../shared/api";
import { NEW_PIECE } from "../../shared/ai/music";
import { composePiece, composing, failure, prepareSession, tutoring, tutorRequest, useJob } from "../ai";
import { Drill } from "../components/Drill";
import { ModelPicker } from "../components/ModelPicker";
import { Button, Segmented } from "../components/ui";
import { SKILLS, weakest } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { NAMES } from "../music/exercises";
import { useApp } from "../state";
import { Working } from "./Composer";
import { SKILL_NAMES } from "../skills";

const GOALS: [string, string][] = [["Lo que peor se me da", "Whatever I do worst"], ["Leer más rápido en clave de fa", "Reading bass clef faster"], ["La mano izquierda", "My left hand"], ["Ritmo y puntillos", "Rhythm and dotted notes"], ["Acordes de jazz", "Jazz chords"], ["Reconocer intervalos de oído", "Hearing intervals"]];
let kept = { goal: "", minutes: 20 };
export function Tutor({ session: id }: { session?: number }) {
  const { progress } = useApp(), s = progress.tutor.find((x) => x.id === id);
  return s ? <SessionView s={s} key={s.id} /> : <Planner />;
}
function Planner() {
  const { settings, coach, profile, shelf, progress, setProgress, go, notify } = useApp(), t = useT(), lang = useLanguage(), job = useJob(tutoring), model = settings.ai.tutor, [goal, setGoal] = useState(kept.goal), [minutes, setMinutes] = useState(kept.minutes), weak = weakest(profile), known = SKILLS.filter((k) => profile[k].confidence > 0.12);
  useEffect(() => { kept = { goal, minutes }; }, [goal, minutes]);
  const start = async () => { if (!model) return; const id = await prepareSession(tutorRequest({ language: lang, goal, minutes, coach, profile, shelf, before: progress.tutor.map((x) => x.session.title) }), model, setProgress); if (id && here()) go({ at: "tutor", session: id }); };
  return (
    <main className="page tutor">
      <header className="page-head"><div><h1>{t("Tutor IA", "AI Tutor")}</h1><p className="muted">{t("Prepara una sesión a tu medida: ejercicios nuevos para lo que más te cuesta y un estudio para tocar al final.", "Prepares a session made for you: new exercises for what you find hardest and a study to play at the end.")}</p></div></header>
      <form className="card ask" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <div className="known"><h2>{t("Lo que sabe de ti", "What it knows about you")}</h2>{known.length ? <ul>{known.map((k) => <li key={k} className={weak.includes(k) ? "weak" : ""}><span>{t(...SKILL_NAMES[k])}</span><i><b style={{ width: `${profile[k].level * 10}%` }} /></i><small>{profile[k].level}</small></li>)}</ul> : <p className="muted">{t("Todavía poco. La primera sesión servirá para ver dónde estás.", "Not much yet. The first session will show where you stand.")}</p>}</div>
        <label className="field idea"><span>{t("¿Qué quieres trabajar? (opcional)", "What do you want to work on? (optional)")}</span><textarea rows={2} maxLength={1000} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={t("Si lo dejas vacío, decide el tutor según tus resultados", "Leave it empty and the tutor decides from your results")} /></label>
        <div className="ideas-row" role="group" aria-label={t("Ideas", "Ideas")}>{GOALS.map((g) => <button type="button" key={g[1]} onClick={() => setGoal(t(...g))}>{t(...g)}</button>)}</div>
        <div className="field"><span>{t("Tiempo", "Time")}</span><Segmented label={t("Tiempo", "Time")} value={minutes} onChange={setMinutes} options={[10, 20, 30].map((n) => ({ value: n, label: `${n} min` }))} /></div>
        <ModelPicker feature="tutor" />
        {job.busy ? <Working text={t("Preparando tu sesión…", "Preparing your session…")} onCancel={tutoring.cancel} /> : <div className="row"><Button type="submit" primary className="big" disabled={!model} data-testid="prepare"><Sparkles size={18} />{t("Preparar sesión", "Prepare a session")}</Button></div>}
        {job.error && <p role="alert" className="bad">{failure(job.error, t)}</p>}
      </form>
      {progress.tutor.length > 0 && <section><div className="section-head"><h2>{t("Tus sesiones", "Your sessions")}</h2></div><ul className="sessions">{progress.tutor.map((s) => { const n = s.done.filter((x) => x !== null).length; return <li key={s.id}><button type="button" data-session={s.id} onClick={() => go({ at: "tutor", session: s.id })}><GraduationCap size={19} /><span><b>{s.session.title}</b><small>{new Date(s.at).toLocaleDateString(lang, { day: "numeric", month: "long" })} · {n}/{s.done.length} {t("ejercicios hechos", "exercises done")}</small></span><ChevronRight size={17} /></button><Button icon aria-label={`${t("Eliminar", "Remove")}: ${s.session.title}`} onClick={() => void window.harmonia.call("tutorRemove", { id: s.id }).then(setProgress).catch((e: Error) => notify(e.message, true))}><Trash2 size={17} /></Button></li>; })}</ul></section>}
    </main>
  );
}
/** Whether the player is still on the tutor's page when the answer arrives. */
const here = () => document.querySelector(".page.tutor form") !== null;
function SessionView({ s }: { s: TutorSession }) {
  const { settings, setProgress, notify, go, progress } = useApp(), t = useT(), lang = useLanguage(), job = useJob(composing), [at, setAt] = useState<number | null>(null), [end, setEnd] = useState<number | null>(null), [round, setRound] = useState(0), [asked, setAsked] = useState(false), { drills, study } = s.session, d = at === null ? null : drills[at], piece = progress.imports.find((i) => i.id === s.study), model = settings.ai.composer ?? settings.ai.tutor;
  const total = d?.questions.length ?? 0, next = useMemo(() => drills.findIndex((_, i) => s.done[i] === null), [drills, s.done]);
  const over = useCallback((right: number) => {
    if (at === null) return; const x = drills[at]; setEnd(right);
    void window.harmonia.call("exerciseDone", { type: x.type, level: x.level, right, total: x.questions.length }).then(() => window.harmonia.call("tutorSet", { id: s.id, drill: at, right })).then(setProgress).catch((e: Error) => notify(e.message, true));
  }, [at, drills, s.id, setProgress, notify]);
  const open = (i: number | null) => { setAt(i); setEnd(null); setRound((r) => r + 1); };
  const compose = async () => {
    if (!model) return; setAsked(true);
    const id = await composePiece({ ...NEW_PIECE, kind: "study", language: lang, idea: study.idea, level: study.level, hands: study.hands, focus: study.focus, seconds: 60 }, model, setProgress, STUDY_COLLECTION);
    if (id) await window.harmonia.call("tutorSet", { id: s.id, study: id }).then(setProgress).catch((e: Error) => notify(e.message, true));
  };
  if (d) return (
    <main className="page exercises"><Button className="back" onClick={() => open(null)}><ArrowLeft size={17} />{s.session.title}</Button>
      <section className="card gym-card" aria-label={d.title}>{end === null ? <><p className="muted">{d.title}</p><Drill key={round} type={d.type} level={d.level} n={total} questions={d.questions} onEnd={over} /></>
        : <div className="drill-end"><p className="score-big">{end}<small>/{total}</small></p><h2>{d.title}</h2><div className="row center">{next >= 0 && next !== at && <Button primary onClick={() => open(next)}>{t("Siguiente ejercicio", "Next exercise")}</Button>}<Button onClick={() => open(at)}>{t("Repetir", "Repeat")}</Button><Button primary={next < 0 || next === at} onClick={() => open(null)}>{t("Volver a la sesión", "Back to the session")}</Button></div></div>}</section></main>
  );
  return (
    <main className="page tutor">
      <Button className="back" onClick={() => go({ at: "tutor" })}><ArrowLeft size={17} />{t("Tutor IA", "AI Tutor")}</Button>
      <header className="page-head"><div><h1>{s.session.title}</h1><p className="lead">{s.session.diagnosis}</p></div>{next >= 0 && <Button primary className="big" data-testid="start-session" onClick={() => open(next)}><Play size={17} fill="currentColor" />{next ? t("Seguir", "Continue") : t("Empezar", "Start")}</Button>}</header>
      <ol className="drill-plan">{drills.map((x, i) => <li key={i} className={s.done[i] !== null ? "done" : ""}><button type="button" data-drill={i} onClick={() => open(i)}><i>{s.done[i] !== null ? <Check size={17} /> : i + 1}</i><span><b>{x.title}</b><small>{t(...NAMES[x.type])} · {x.questions.length} {t("preguntas", "questions")}</small><em>{x.why}</em></span>{s.done[i] !== null && <strong>{s.done[i]}/{x.questions.length}</strong>}<ChevronRight size={17} /></button></li>)}
        {(study.idea || piece) && <li className={`study ${piece ? "done" : ""}`}><div><i>{drills.length + 1}</i><span><b>{piece ? piece.title : t("Un estudio para terminar", "A study to finish")}</b><em>{piece ? piece.ai?.note : study.idea}</em>{s.session.advice && <small>{s.session.advice}</small>}</span>{piece ? <Button primary onClick={() => go({ at: "practice", version: piece.id })}><Play size={16} fill="currentColor" />{t("Practicar", "Practise")}</Button> : !job.busy && <Button data-testid="study" disabled={!model} onClick={() => void compose()}><Sparkles size={16} />{t("Componerlo", "Compose it")}</Button>}</div>{!piece && asked && job.busy && <Working text={t("Escribiendo tu estudio…", "Writing your study…")} onCancel={composing.cancel} />}{!piece && asked && job.error && <p role="alert" className="bad">{failure(job.error, t)}</p>}</li>}</ol>
      <p className="muted small">{t("Preparada por", "Prepared by")} {s.model}. {t("Las respuestas las calcula y corrige la app.", "The answers are worked out and marked by the app.")}</p>
    </main>
  );
}
