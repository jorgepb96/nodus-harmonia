import type { Language } from "../../shared/api";
import { Repertoire } from "../components/Repertoire";
import { say } from "../../shared/i18n";
import { points } from "../music/theory";
import { useMemo } from "react";
import { Award, Clock, Flame, GraduationCap, Music, Star, Target } from "lucide-react";
import { dayOf, lastDays, playedDays, restsOf, streakOf } from "../../shared/streak";
import { Goal, ThisWeek } from "../components/Week";
import { levelsAt } from "../engine/recap";
import { titleOf } from "../components/Cover";
import { Stars } from "../components/ui";
import { SKILLS, weakest } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { LESSON_COUNT } from "../music/course";
import { useApp } from "../state";
import { SKILL_NAMES } from "../skills";

export const ACHIEVEMENTS: { id: string; es: string; en: string; whyEs: string; whyEn: string; icon: typeof Star }[] = [
  { id: "first-lesson", es: "Primera lección", en: "First lesson", whyEs: "Completa una lección", whyEn: "Complete a lesson", icon: GraduationCap },
  { id: "first-piece", es: "Primera pieza", en: "First piece", whyEs: "Toca una pieza entera", whyEn: "Play a whole piece", icon: Music },
  { id: "three-stars", es: "Cinco estrellas", en: "Five stars", whyEs: "Consigue las cinco en una pieza", whyEn: "Get all five on a piece", icon: Star },
  { id: "streak-3", es: "Tres días", en: "Three days", whyEs: "Llega a una racha de tres días", whyEn: "Reach a three-day streak", icon: Flame },
  { id: "streak-7", es: "Una semana", en: "One week", whyEs: "Llega a una racha de siete días", whyEn: "Reach a seven-day streak", icon: Flame },
  { id: "streak-30", es: "Un mes", en: "One month", whyEs: "Llega a una racha de treinta días", whyEn: "Reach a thirty-day streak", icon: Flame },
  { id: "streak-100", es: "Cien días", en: "A hundred days", whyEs: "Llega a una racha de cien días", whyEn: "Reach a hundred-day streak", icon: Flame },
  { id: "hours-1", es: "Una hora", en: "One hour", whyEs: "Una hora al piano", whyEn: "An hour at the piano", icon: Clock },
  { id: "hours-10", es: "Diez horas", en: "Ten hours", whyEs: "Diez horas al piano", whyEn: "Ten hours at the piano", icon: Clock },
  { id: "hours-100", es: "Cien horas", en: "A hundred hours", whyEs: "Cien horas al piano", whyEn: "A hundred hours at the piano", icon: Clock },
  { id: "pieces-10", es: "Repertorio", en: "Repertoire", whyEs: "Toca diez piezas distintas", whyEn: "Play ten different pieces", icon: Music },
  { id: "pieces-50", es: "Gran repertorio", en: "Grand repertoire", whyEs: "Toca cincuenta piezas distintas", whyEn: "Play fifty different pieces", icon: Music },
  { id: "three-stars-10", es: "Constelación", en: "Constellation", whyEs: "Cinco estrellas en diez piezas", whyEn: "Five stars on ten pieces", icon: Star },
  { id: "lessons-10", es: "Buen alumno", en: "Good student", whyEs: "Completa diez lecciones", whyEn: "Complete ten lessons", icon: GraduationCap },
  { id: "lessons-40", es: "Medio camino", en: "Halfway", whyEs: "Completa cuarenta lecciones", whyEn: "Complete forty lessons", icon: GraduationCap },
  { id: "course", es: "Curso completo", en: "Whole course", whyEs: "Termina todas las lecciones", whyEn: "Finish every lesson", icon: Award },
  { id: "answers-100", es: "Cien aciertos", en: "A hundred right", whyEs: "Acierta cien preguntas", whyEn: "Answer a hundred questions right", icon: Target },
  { id: "answers-1000", es: "Mil aciertos", en: "A thousand right", whyEs: "Acierta mil preguntas", whyEn: "Answer a thousand questions right", icon: Target },
  { id: "all-exercises", es: "Gimnasio completo", en: "Full gym", whyEs: "Prueba los doce ejercicios", whyEn: "Try all twelve exercises", icon: Target },
  { id: "ear-master", es: "Buen oído", en: "Good ear", whyEs: "Una ronda perfecta de oído en el nivel exigente", whyEn: "A perfect ear round at the tough level", icon: Target },
];
export const achievementName = (id: string, lang: Language) => { const a = ACHIEVEMENTS.find((x) => x.id === id); return a ? say(lang, a.es, a.en) : id; };
function LevelLine({ all }: { all: { day: string; levels: Record<string, number> }[] }) {
  const t = useT(), lang = useLanguage(), W = 720, H = 150, p = all.map((l) => ({ at: new Date(`${l.day}T12:00`).getTime(), v: l.levels.overall })), a = p[0], b = p[p.length - 1], lo = Math.floor(Math.min(...p.map((x) => x.v))), hi = Math.min(10, Math.max(lo + 2, Math.ceil(Math.max(...p.map((x) => x.v)) + 0.01)));
  const x = (at: number) => 26 + ((W - 40) * (at - a.at)) / Math.max(1, b.at - a.at), y = (v: number) => H - 12 - ((H - 24) * (v - lo)) / (hi - lo), n = (v: number) => v.toLocaleString(lang), day = (at: number) => new Date(at).toLocaleDateString(lang, { day: "numeric", month: "short" });
  return <figure className="history wide"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t("Tu nivel con el tiempo", "Your level over time")}: ${day(a.at)}, ${n(a.v)}; ${day(b.at)}, ${n(b.v)}`}>{Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((g) => <g key={g}><path d={`M26 ${y(g)}H${W}`} className="grid" /><text x="0" y={y(g) + 4}>{g}</text></g>)}<path className="line" d={"M" + p.map((q) => `${x(q.at)} ${y(q.v)}`).join("L")} /><circle cx={x(b.at)} cy={y(b.v)} r="4.5" />{p.map((q) => <circle key={q.at} cx={x(q.at)} cy={y(q.v)} r="9" className="hit"><title>{`${day(q.at)}: ${n(q.v)}`}</title></circle>)}</svg><figcaption className="muted small spread"><span>{day(a.at)}: {n(a.v)}</span><span>{day(b.at)}: {n(b.v)}</span></figcaption></figure>;
}
export function Progress() {
  const { progress, profile, settings, shelf, go } = useApp(), t = useT(), lang = useLanguage(), now = Date.now(), goal = settings.goalMinutes * 60;
  const days = useMemo(() => lastDays(progress.days, 28, now), [progress.days]); // eslint-disable-line react-hooks/exhaustive-deps
  const seconds = progress.days.reduce((s, d) => s + d.seconds, 0), streak = streakOf(playedDays(progress.days), now, restsOf(settings.weekDays)), played = progress.pieces.filter((p) => p.plays), max = Math.max(goal * 1.15, ...days.map((d) => d.seconds)), got = new Map(progress.achievements.map((a) => [a.id, a.at])), weak = weakest(profile);
  const then = levelsAt(progress.levels, dayOf(now - 28 * 864e5)) ?? progress.levels.find((l) => l.day <= dayOf(now - 7 * 864e5)), own = progress.reviews.filter((r) => shelf.byVersion.has(r.piece));
  const hm = seconds >= 3600 ? `${Math.floor(seconds / 3600)} h ${Math.round((seconds % 3600) / 60)} min` : `${Math.round(seconds / 60)} min`;
  return (
    <main className="page progress">
      <header className="page-head"><div><h1>{t("Tu progreso", "Your progress")}</h1><p className="muted">{t(`Nivel ${profile.overall.toLocaleString(lang)} de 10, según lo que tocas.`, `Level ${profile.overall.toLocaleString(lang)} of 10, from what you play.`)}</p></div></header>
      <div className="two"><ThisWeek /><Goal /></div>
      <dl className="totals"><div><dt>{t("Al piano", "At the piano")}</dt><dd>{hm}</dd></div><div><dt>{t("Racha", "Streak")}</dt><dd>{streak} {streak === 1 ? t("día", "day") : t("días", "days")}</dd></div><div><dt>{t("Piezas tocadas", "Pieces played")}</dt><dd>{played.length}</dd></div><div><dt>{t("Estrellas", "Stars")}</dt><dd>{played.reduce((s, p) => s + p.stars, 0)}</dd></div><div><dt>{t("Lecciones", "Lessons")}</dt><dd>{progress.lessons.length}<small>/{LESSON_COUNT}</small></dd></div></dl>
      <section><div className="section-head"><h2>{t("Últimas cuatro semanas", "Last four weeks")}</h2><span className="muted">{t(`Objetivo: ${settings.goalMinutes} min al día`, `Goal: ${settings.goalMinutes} min a day`)}</span></div>
        <div className="days" role="img" aria-label={`${t("Minutos por día", "Minutes per day")}: ${days.map((d) => Math.round(d.seconds / 60)).join(", ")}`}><span className="goal-line" style={{ bottom: `${(100 * goal) / max}%` }} />{days.map((d) => <i key={d.day} className={d.seconds >= goal ? "full" : d.seconds ? "some" : ""} title={`${new Date(d.at).toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "short" })}: ${Math.round(d.seconds / 60)} min`}><b style={{ height: `${Math.max(d.seconds ? 4 : 0, (100 * d.seconds) / max)}%` }} /></i>)}</div><p className="muted small spread"><span>{new Date(days[0].at).toLocaleDateString(lang, { day: "numeric", month: "short" })}</span><span>{t("Hoy", "Today")}</span></p></section>
      <section><div className="section-head"><h2>{t("Lo que mejor y peor llevas", "Your strong and weak points")}</h2></div><ul className="skills">{SKILLS.map((k) => { const s = profile[k], sure = s.confidence > 0.05, was = then?.levels[k]; return <li key={k} className={weak.includes(k) ? "weak" : ""}><span>{t(...SKILL_NAMES[k])}</span><div className="bar"><i style={{ width: sure ? `${s.level * 10}%` : 0, opacity: 0.4 + 0.6 * s.confidence }} />{was !== undefined && sure && <em style={{ left: `${was * 10}%` }} title={`${new Date(`${then!.day}T12:00`).toLocaleDateString(lang, { day: "numeric", month: "long" })}: ${was.toLocaleString(lang)}`} />}</div><b>{sure ? s.level.toLocaleString(lang, { maximumFractionDigits: 1 }) : "–"}</b></li>; })}</ul><p className="muted small">{t("Un color pálido indica que aún hay pocos datos.", "A pale colour means there is little to go on yet.")}{then ? ` ${t("La marca señala dónde estabas el", "The mark shows where you were on")} ${new Date(`${then.day}T12:00`).toLocaleDateString(lang, { day: "numeric", month: "long" })}.` : ""}</p></section>
      {progress.levels.length > 1 && <section><div className="section-head"><h2>{t("Tu nivel con el tiempo", "Your level over time")}</h2></div><LevelLine all={progress.levels} /></section>}
      <Repertoire />
      {own.length > 0 && <section><div className="section-head"><h2>{t("Para repasar", "To review")}</h2><span className="muted">{t("Cada pieza vuelve cuando toca, para que no se olvide", "Each piece comes back in time, so that it stays")}</span></div><ul className="log repertoire">{own.slice(0, 20).map((r) => { const f = shelf.byVersion.get(r.piece)!, days = Math.round((r.due - new Date(now).setHours(0, 0, 0, 0)) / 864e5); return <li key={r.piece}><button type="button" onClick={() => go({ at: "piece", work: f.work.id, version: f.version.id })}><span><b>{titleOf(f.work, lang)}</b><small>{t("Nivel", "Level")} {f.version.level}</small></span><span className={days <= 0 ? "due" : "muted"}>{days <= 0 ? t("Toca repasarla", "Time to review it") : new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(days, "day")}</span></button></li>; })}</ul></section>}
      <section><div className="section-head"><h2>{t("Logros", "Achievements")}</h2><span className="muted">{got.size}/{ACHIEVEMENTS.length}</span></div><ul className="achievements">{ACHIEVEMENTS.map(({ icon: I, ...a }) => { const at = got.get(a.id); return <li key={a.id} className={at ? "on" : ""}><span><I size={20} /></span><div><b>{t(a.es, a.en)}</b><small>{at ? new Date(at).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) : t(a.whyEs, a.whyEn)}</small></div></li>; })}</ul></section>
      <section><div className="section-head"><h2>{t("Últimas prácticas", "Latest practice")}</h2></div>{progress.recent.length ? <ul className="log">{progress.recent.slice(0, 12).map((s) => { const f = shelf.byVersion.get(s.piece); return f && <li key={s.id}><button type="button" onClick={() => go({ at: "piece", work: f.work.id, version: f.version.id })}><span><b>{titleOf(f.work, lang)}</b><small>{new Date(s.at).toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></span><span className="num">{points(s.result.accuracy)} %</span><Stars n={s.result.stars} size={14} /></button></li>; })}</ul> : <p className="muted">{t("Aquí aparecerán tus prácticas. Elige una pieza y toca.", "Your practice will show up here. Pick a piece and play.")}</p>}</section>
    </main>
  );
}
