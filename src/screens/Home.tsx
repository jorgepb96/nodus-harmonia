import { HarmoniaMark } from "../components/HarmoniaMark";
import { points } from "../music/theory";
import { useMemo, useState } from "react";
import {ArrowRight, Check, Clock3, Dumbbell, Flame, GraduationCap, Play, RotateCcw, Sparkles, Target, TrendingUp, Hand, Crosshair, Repeat2, Eye } from "lucide-react";
import { dueToday } from "../../shared/review";
import { dayOf, daysFrom, playedDays, restsLeft, restsOf, streakOf, weekStart } from "../../shared/streak";
import { Button, Stars } from "../components/ui";
import { authorOf, Cover, originOf, titleOf } from "../components/Cover";
import { PieceCard } from "../components/Pieces";
import { hardTrouble, pickPieces, planToday, startFor, troubleOf, weakest, type PlanItem } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { COURSE, LESSON_COUNT, lessonOf, nextLesson } from "../music/course";
import { NAMES, type ExerciseType } from "../music/exercises";
import { nextStudy } from "../music/studies";
import { SKILL_NAMES } from "../skills";
import { useTheory } from "../theory/load";
import { useApp } from "../state";
import { Starters } from "../components/Starters";
import { useSight } from "./Sight";
import { LastWeek, useGoal } from "../components/Week";

/** The next topic of the theory: the first thing for whoever has chosen to begin with it. */
function TheoryNext({ only }: { only: boolean }) {
  const t = useT(), { progress, go } = useApp(), { parts } = useTheory(useLanguage()), read = new Set(progress.theory.map((x) => x.id)), part = parts?.find((p) => p.topics.some((x) => !read.has(x.id))), x = part?.topics.find((y) => !read.has(y.id));
  if (!part || !x || (!only && !read.size)) return null;
  return <section className="next-step theory-next"><div><p className="label">{only ? t("Siguiente tema", "Next topic") : t("Teoría", "Theory")}</p><h2>{x.title}</h2><p className="muted">{part.title} · {x.minutes} min</p></div><Button primary={only} className={only ? "big" : ""} data-testid="theory-go" onClick={() => go({ at: "theory", topic: x.id })}>{read.size ? t("Continuar", "Continue") : t("Empezar", "Start")}<ArrowRight size={16} /></Button></section>;
}
export function Home() {
  const { settings, progress, shelf, coach, profile, go, info } = useApp(), t = useT(), lang = useLanguage(), [now] = useState(() => Date.now());
  const week = daysFrom(progress.days, weekStart(now), 7), today = week.find((d) => d.day === dayOf(now))?.seconds ?? 0, goal = settings.goalMinutes * 60, days = playedDays(progress.days), rests = restsOf(settings.weekDays), streak = streakOf(days, now, rests), left = restsLeft(days, now, rests), thisWeek = week.filter((d) => days.has(d.day)).length, next = useGoal();
  const sight = useSight();
  const lesson = nextLesson(progress.lessons.map((l) => l.id), settings.placed.lesson), played = useMemo(() => new Map(progress.pieces.filter((p) => p.plays).map((p) => [p.piece, p.stars])), [progress.pieces]);
  const picks = useMemo(() => pickPieces(shelf.works.filter((w) => !w.mine).flatMap((w) => w.versions.map((v, i) => ({ ...v, rank: w.rank - i * 0.08, work: w.id }))), profile, played, 24).filter((v, i, a) => a.findIndex((x) => x.work === v.work) === i).slice(0, 6), [shelf, profile, played]);
  // The warm-up of the day stays the same once it has been played.
  const day0 = new Date(now).setHours(0, 0, 0, 0), warm = useMemo(() => progress.recent.filter((s) => s.at >= day0 && /^st\.(?!jam|read|rhythm)/.test(s.piece)).at(-1)?.piece ?? nextStudy(new Map(progress.pieces.filter((p) => p.plays).map((p) => [p.piece, p.stars])), profile.overall, Math.floor(now / 864e5), coach.experience === "none" && coach.lessonsDone < 43 ? ["five"] : undefined), [progress.recent, progress.pieces, profile.overall, coach, now, day0]);
  // Worked out from what was there before today, so that it does not change as it gets done.
  const keep = useMemo(() => dueToday(progress.reviews, now).find((r) => shelf.byVersion.has(r.piece)), [progress.reviews, now, shelf]), passage = useMemo(() => hardTrouble(progress.notes, progress.recent.filter((s) => s.at < day0), day0, (id) => shelf.byVersion.has(id)) ?? troubleOf(progress.recent, day0, (id) => shelf.byVersion.has(id)), [progress.recent, progress.notes, day0, shelf]);
  const plan = useMemo(() => planToday(coach, profile, settings.goalMinutes, picks.map((p) => p.id), Math.floor(now / 864e5), warm, { passage, keep }), [coach, profile, settings.goalMinutes, picks, now, warm, passage, keep]);
  const start = new Date(now).setHours(0, 0, 0, 0);
  const done = (x: PlanItem) => (x.kind === "lesson" ? progress.lessons.some((l) => l.at >= start) : x.kind === "exercise" ? progress.exercises.some((e) => e.type === x.type && e.last >= start) : x.kind === "keep" ? Boolean(keep?.done) : x.kind === "passage" ? progress.recent.some((s) => s.piece === x.piece && s.at >= start && [x.from, x.to].every((b) => s.result.bars.some((y) => y.written === b))) : progress.recent.some((s) => s.piece === x.piece && s.at >= start));
  const recent = progress.recent.map((s) => s.piece).filter((id, i, a) => a.indexOf(id) === i).map((id) => shelf.byVersion.get(id)).filter((f) => f !== undefined).slice(0, 4);
  const first = plan.find((x) => !done(x)), hello = streak > 1 ? t(`Racha de ${streak} días al piano`, `A streak of ${streak} days at the piano`) : progress.days.length ? t("Seguimos donde lo dejaste", "Let’s pick up where you left off") : t("Empieza tu primer día al piano", "Start your first day at the piano");
  const weak = weakest(profile), dayNames = new Intl.DateTimeFormat(lang, { weekday: "narrow" });
  const view = (x: PlanItem) => {
    if (x.kind === "lesson" && done(x)) { const l = lessonOf(progress.lessons.reduce((a, b) => (b.at > a.at ? b : a)).id); return { icon: <GraduationCap size={20} />, title: l ? t(l.es, l.en) : "", what: t("Lección de hoy, hecha", "Today’s lesson, done"), open: () => go({ at: "course" }) }; }
    if (x.kind === "lesson") return { icon: <GraduationCap size={20} />, title: lesson ? t(lesson.es, lesson.en) : "", what: lesson ? `${t("Curso", "Course")} · ${t(COURSE[lesson.module].es, COURSE[lesson.module].en)}` : "", open: () => lesson && go({ at: "lesson", id: lesson.id }) };
    if (x.kind === "exercise") return { icon: <Dumbbell size={20} />, title: t(...NAMES[x.type as ExerciseType]), what: weak.includes(x.skill) ? t("Tu punto flojo ahora: ", "Your weak spot right now: ") + t(...SKILL_NAMES[x.skill]).toLowerCase() : `${t("Ejercicio", "Exercise")} · ${t(...SKILL_NAMES[x.skill])}`, open: () => go({ at: "exercises", type: x.type, level: x.level }) };
    if (x.kind === "passage") { const f = shelf.byVersion.get(x.piece)!; return { icon: <Crosshair size={20} />, title: x.from === x.to ? t(`Compás ${x.from + 1}`, `Bar ${x.from + 1}`) : t(`Compases ${x.from + 1} a ${x.to + 1}`, `Bars ${x.from + 1} to ${x.to + 1}`), what: `${titleOf(f.work, lang)} · ${x.marked ? t("los marcaste como difíciles", "you marked them as hard") : t("se te resistieron el otro día", "they got the better of you the other day")}`, open: () => go({ at: "practice", version: x.piece, mode: x.mode, hands: x.hands, speed: x.speed, from: x.from, to: x.to, loop: true }) }; }
    const f = shelf.byVersion.get(x.piece)!, before = progress.recent.find((s) => s.piece === x.piece)?.result, s = startFor(profile, f.version, before);
    return { icon: x.kind === "study" ? <Hand size={20} /> : x.kind === "keep" ? <Repeat2 size={20} /> : x.kind === "review" ? <RotateCcw size={20} /> : <Sparkles size={20} />, title: titleOf(f.work, lang), what: x.kind === "study" ? `${t("Calentamiento", "Warm-up")} · ${originOf(f.work, lang)}` : x.kind === "keep" ? t("Ya es tuya: tócala para que no se olvide", "It is yours: play it so that it stays") : x.kind === "review" ? `${t("Repasa", "Review")} · ${points(before!.accuracy)} % ${t("la última vez", "last time")}` : `${t("Pieza nueva a tu medida", "New piece to suit you")} · ${t("nivel", "level")} ${f.version.level}`, open: () => go({ at: "practice", version: x.piece, mode: s.mode, hands: s.hands, speed: s.speed }) };
  };
  return (
    <main className="page home">
      <section className="hero"><HarmoniaMark size={64} /><div><p className="kicker">NODUS HARMONIA<i /></p><h1>{hello}</h1><p>{today >= goal ? t("Objetivo de hoy cumplido. Todo lo demás es propina.", "Today’s goal is done. Everything else is a bonus.") : t(`Hoy llevas ${Math.floor(today / 60)} de ${settings.goalMinutes} minutos.`, `You have done ${Math.floor(today / 60)} of ${settings.goalMinutes} minutes today.`)}</p></div></section>
      {first && settings.theory !== "only" && <section className="next-step"><div><p className="label">{t("Siguiente paso", "Next step")}</p><h2>{view(first).title}</h2><p className="muted">{view(first).what}</p></div><Button primary className="big" data-testid="continue" onClick={view(first).open}><Play size={16} fill="currentColor" />{progress.recent.length || progress.lessons.length ? t("Continuar", "Continue") : t("Empezar", "Start")}</Button></section>}
      <TheoryNext only={settings.theory === "only"} />
      <LastWeek />
      {sight && sight.mean === null && progress.recent.length >= 5 && coach.lessonsDone + profile.reading.level * 10 >= 25 && settings.theory !== "only" && <button type="button" className="sight-due" data-testid="sight-due" onClick={() => go({ at: "sight" })}><Eye size={20} /><span><b>{t("Lectura a primera vista de esta semana", "This week’s sight-reading")}</b><small>{sight.parts.length ? t(`${sight.parts.length} de 3 fragmentos leídos`, `${sight.parts.length} of 3 passages read`) : t("Tres fragmentos nuevos, un intento cada uno. Unos cuatro minutos.", "Three new passages, one try each. About four minutes.")}</small></span><ArrowRight size={18} aria-hidden="true" /></button>}
      <section className="panel"><header className="panel-head"><span className="panel-icon"><Target size={21} /></span><div><h2>{t("Tu sesión de hoy", "Today’s session")}</h2><p className="muted">{t("Calentamiento, lección, ejercicio y pieza, según cómo vas.", "Warm-up, lesson, exercise and piece, according to how you are doing.")}</p></div><span className="muted">{plan.reduce((s, x) => s + x.minutes, 0)} min</span></header>
        <div className="stats">
          <button type="button" onClick={() => go({ at: "progress" })}><span><Clock3 size={15} />{t("Hoy", "Today")}</span><b>{Math.floor(today / 60)}<small> / {settings.goalMinutes} min</small></b><i className="track"><i style={{ width: `${Math.min(100, (100 * today) / goal)}%` }} /></i></button>
          <button type="button" onClick={() => go({ at: "progress" })}><span><Flame size={15} />{t("Racha", "Streak")}</span><b>{streak}<small> {streak === 1 ? t("día", "day") : t("días", "days")}</small></b><small data-rests={left}>{t(`Esta semana, ${thisWeek} de ${settings.weekDays} días`, `This week, ${thisWeek} of ${settings.weekDays} days`)}{streak > 0 && rests > 0 ? ` · ${left === 0 ? t("sin descansos ya", "no rests left") : left === 1 ? t("te queda 1 descanso", "1 rest left") : t(`te quedan ${left} descansos`, `${left} rests left`)}` : ""}</small><ol className="week">{week.map((d) => <li key={d.day} className={`${d.seconds >= goal ? "full" : d.seconds >= 60 ? "some" : ""} ${d.day === dayOf(now) ? "today" : ""}`} title={`${new Date(d.at).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}: ${Math.round(d.seconds / 60)} min`}><i />{dayNames.format(d.at)}</li>)}</ol></button>
          <button type="button" onClick={() => go({ at: "course" })}><span><GraduationCap size={15} />{t("Curso", "Course")}</span><b>{progress.lessons.length}<small> / {LESSON_COUNT}</small></b><i className="track"><i style={{ width: `${(100 * progress.lessons.length) / LESSON_COUNT}%` }} /></i></button>
          <button type="button" onClick={() => go({ at: "progress" })}><span><TrendingUp size={15} />{t("Tu nivel", "Your level")}</span><b>{profile.overall.toLocaleString(lang)}<small> / 10</small></b><small>{next ? t(`${next.missing.toLocaleString(lang)} para el nivel ${next.level}`, `${next.missing.toLocaleString(lang)} to level ${next.level}`) : t("Según lo que tocas", "From what you play")}</small></button></div>
        <p className="label">{t("Próximas acciones", "Next actions")}</p><ol className="plan">{plan.map((x, i) => { const v = view(x), ok = done(x); return <li key={i} className={ok ? "done" : x === first ? "now" : ""}><button type="button" onClick={v.open}><span className="plan-icon">{ok ? <Check size={20} /> : v.icon}</span><span className="plan-what"><b>{v.title}</b><small>{v.what}</small></span><span className="muted">{x.minutes} min</span><ArrowRight size={18} aria-hidden="true" /></button></li>; })}</ol></section>
      {recent.length > 0 && <section><div className="section-head"><h2>{t("Lo que tienes entre manos", "What you are working on")}</h2></div><div className="recent">{recent.map((f) => { const p = progress.pieces.find((q) => q.piece === f.version.id); return <button type="button" key={f.version.id} onClick={() => go({ at: "piece", work: f.work.id, version: f.version.id })}><Cover work={f.work} size="s" /><span><b>{titleOf(f.work, lang)}</b><small>{authorOf(f.work, lang)}</small><span className="row"><Stars n={p?.stars ?? 0} size={13} /><small>{p?.best ?? 0} %</small></span></span></button>; })}</div></section>}
      {profile.overall < 3 && settings.theory !== "only" && <Starters />}
      <section><div className="section-head"><h2>{t("Piezas para ti", "Pieces for you")}</h2><button type="button" className="link" onClick={() => go({ at: "library" })}>{t("Ver toda la biblioteca", "See the whole library")}<ArrowRight size={16} /></button></div>
        <p className="muted">{t(`Elegidas para tu nivel actual: ${profile.overall.toLocaleString(lang)} de 10.`, `Chosen for your current level: ${profile.overall.toLocaleString(lang)} of 10.`)}</p>
        <div className="shelf-grid six">{picks.map((v, i, a) => <PieceCard key={v.id} found={shelf.byVersion.get(v.id)!} queue={a.map((x) => shelf.byVersion.get(x.id)!)} eager={i < 6} />)}</div></section>
      <span hidden data-version={info.version} />
    </main>
  );
}
