/** The week in facts and what comes next: no points, only what the data shows. */
import { Award, CalendarCheck, Music, TrendingUp, X } from "lucide-react";
import { weekStart, dayOf } from "../../shared/streak";
import { nextGoal, PIECES_FOR_LEVEL, recapOf, type Recap } from "../engine/recap";
import { useLanguage, useT } from "../i18n";
import { isStudy } from "../music/studies";
import { points } from "../music/theory";
import { SKILL_NAMES } from "../skills";
import { useApp } from "../state";
import { titleOf } from "./Cover";
import { Button } from "./ui";

function Facts({ r, before }: { r: Recap; before: Recap }) {
  const { settings, shelf } = useApp(), t = useT(), lang = useLanguage(), more = r.minutes - before.minutes, num = (x: number) => x.toLocaleString(lang, { maximumFractionDigits: 1 }), name = (id: string) => { const f = shelf.byVersion.get(id); return f ? titleOf(f.work, lang) : ""; };
  const mastered = r.mastered.map(name).filter(Boolean), best = r.best && name(r.best.piece);
  return <ul className="facts-list">
    <li><CalendarCheck size={18} /><span><b>{t(`${r.days} de ${settings.weekDays} días`, `${r.days} of ${settings.weekDays} days`)} · {r.minutes} min</b>{before.minutes > 0 && more > 0 && <small>{t(`${more} min más que la semana anterior`, `${more} min more than the week before`)}</small>}</span></li>
    {r.skills.length > 0 && <li><TrendingUp size={18} /><span><b>{t("Lo que más ha subido", "What rose the most")}</b><small>{r.skills.map((s) => `${t(...SKILL_NAMES[s.skill])}: ${num(s.from)} → ${num(s.to)}`).join(" · ")}</small></span></li>}
    {best && <li><Music size={18} /><span><b>{best}</b><small>{t(`Del ${points(r.best!.from)} % al ${points(r.best!.to)} % de precisión`, `From ${points(r.best!.from)} % to ${points(r.best!.to)} % accuracy`)}</small></span></li>}
    {mastered.length > 0 && <li><Award size={18} /><span><b>{t("Ya son tuyas", "Now yours")}</b><small>{mastered.slice(0, 4).join(" · ")}{mastered.length > 4 ? ` +${mastered.length - 4}` : ""}</small></span></li>}
  </ul>;
}
/** On the home screen from Monday until it is put away. */
export function LastWeek() {
  const { progress, settings, setSettings, go } = useApp(), t = useT(), now = Date.now(), monday = dayOf(weekStart(now)), r = recapOf(progress, weekStart(now, 1));
  if (settings.seenWeek === monday || !r.days) return null;
  return <section className="panel last-week"><div className="section-head"><h2>{t("Tu semana pasada", "Your last week")}</h2><Button icon aria-label={t("Cerrar resumen", "Close summary")} onClick={() => setSettings({ seenWeek: monday })}><X size={18} /></Button></div><Facts r={r} before={recapOf(progress, weekStart(now, 2))} /><div><button type="button" className="link" onClick={() => go({ at: "progress" })}>{t("Ver tu progreso", "See your progress")}</button></div></section>;
}
export function ThisWeek() {
  const { progress } = useApp(), t = useT(), now = Date.now(), r = recapOf(progress, weekStart(now));
  return <section className="panel" data-week={r.days}><h2>{t("Esta semana", "This week")}</h2>{r.days || r.sessions ? <Facts r={r} before={recapOf(progress, weekStart(now, 1))} /> : <p className="muted">{t("Aún no has tocado esta semana. Con cinco minutos ya empieza a contar.", "You have not played yet this week. Five minutes is enough to get going.")}</p>}</section>;
}
export function useGoal() { const { profile, progress, shelf } = useApp(); return nextGoal(profile, progress.pieces.filter((p) => !isStudy(p.piece)).map((p) => ({ stars: p.stars, level: shelf.facts(p.piece)?.level ?? 0 }))); }
export function Goal() {
  const { go, profile } = useApp(), t = useT(), lang = useLanguage(), g = useGoal(); if (!g) return null;
  const ear = g.skill === "reading" || g.skill === "rhythm";
  return <section className="panel next-goal" data-level={g.level}><h2>{t("Tu próxima meta", "Your next goal")}</h2><p><b>{t(`Nivel ${g.level}`, `Level ${g.level}`)}</b> · {t(`vas por ${profile.overall.toLocaleString(lang)}`, `you are at ${profile.overall.toLocaleString(lang)}`)}</p><div className="bar"><i style={{ width: `${Math.round(g.share * 100)}%` }} /></div>
    <p className="muted">{t("Lo que más te acerca:", "What brings you closest:")}</p>
    <ul className="facts-list">{g.pieces < PIECES_FOR_LEVEL && <li><Music size={18} /><button type="button" className="link" onClick={() => go({ at: "library" })}>{t(`Piezas de nivel ${g.level} con cuatro estrellas: ${g.pieces} de ${PIECES_FOR_LEVEL}`, `Level ${g.level} pieces with four stars: ${g.pieces} of ${PIECES_FOR_LEVEL}`)}</button></li>}
      <li><TrendingUp size={18} /><button type="button" className="link" onClick={() => go({ at: ear ? "exercises" : "technique" })}>{t("Tu parte más floja:", "Your weakest part:")} {t(...SKILL_NAMES[g.skill]).toLowerCase()}</button></li></ul></section>;
}
