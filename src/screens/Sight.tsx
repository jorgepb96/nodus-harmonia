/** The reading exam of the week: three passages never seen, one try each. */
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Eye, Play } from "lucide-react";
import { Level } from "../components/Pieces";
import { titleOf } from "../components/Cover";
import { Button } from "../components/ui";
import { pickSight, sightNow, stepFor, SIGHT_BARS, SIGHT_PARTS, type SightEntry } from "../engine/sight";
import { useLanguage, useT } from "../i18n";
import { points } from "../music/theory";
import { useApp } from "../state";

/** What is known of the exam, shared with the home and exercise screens. Null while it is being read. */
export function useSight() {
  const { profile, progress } = useApp(), [log, setLog] = useState<SightEntry[] | null>(null), [now] = useState(() => Date.now());
  useEffect(() => { let on = true; void window.harmonia.call("sightLog").then((x) => on && setLog(x)).catch(() => {}); return () => { on = false; }; }, [progress.recent]);
  return useMemo(() => log && sightNow(log, now, profile.reading.level), [log, now, profile.reading.level]);
}
export function Sight() {
  const { shelf, progress, settings, go, back } = useApp(), t = useT(), lang = useLanguage(), s = useSight();
  const seen = useMemo(() => new Set(progress.pieces.filter((p) => p.plays).map((p) => shelf.byVersion.get(p.piece)?.work.id).filter((x) => x !== undefined)), [progress.pieces, shelf]);
  const all = useMemo(() => shelf.works.filter((w) => !w.mine).flatMap((w) => w.versions.filter((v) => !v.easierOf).map((v) => ({ id: v.id, work: w.id, level: v.level, hands: v.hands, bars: v.bars, rank: w.rank }))), [shelf]);
  const part = s?.next ? pickSight(all, s.level, seen, s.week, s.next) : null, last = s?.weeks.filter((w) => w.mean !== null).slice(0, 12).reverse() ?? [], move = s && s.mean !== null ? stepFor(s.mean) : 0, level = (x: number) => x.toLocaleString(lang);
  const start = () => part && s?.next && go({ at: "practice", version: part.id, from: part.from, to: part.to, hands: part.hands, mode: "tempo", speed: part.speed, sight: { week: s.week, n: s.next, level: s.level } });
  return (
    <main className="page sight" data-sight-level={s?.level} data-sight-next={s ? (s.next ?? "done") : ""}>
      <Button className="back" onClick={back}><ArrowLeft size={17} />{t("Volver", "Back")}</Button>
      <header className="page-head"><div><h1>{t("Lectura a primera vista", "Sight-reading")}</h1><p className="muted">{t(`Cada semana, tres fragmentos de ${SIGHT_BARS} compases que no has tocado nunca. Sin teclas encendidas, sin dedos y con un solo intento: así se mide lo que lees de verdad.`, `Every week, three passages of ${SIGHT_BARS} bars that you have never played. No keys lit, no fingers and a single try each: that is how real reading is measured.`)}</p></div>{s && <Level n={s.level} />}</header>
      {s && <section className="card sight-card">
        <ol>{Array.from({ length: SIGHT_PARTS }, (_, i) => { const e = s.parts.find((p) => p.n === i + 1), f = e && shelf.byVersion.get(e.piece); return <li key={i} className={e ? "done" : s.next === i + 1 ? "now" : ""}><em>{e ? <Check size={17} /> : i + 1}</em><span><b>{e && f ? titleOf(f.work, lang) : t(`Fragmento ${i + 1}`, `Passage ${i + 1}`)}</b><small>{e ? `${t("compases", "bars")} ${e.from + 1}–${e.to + 1} · ${t("notas", "notes")} ${points(e.accuracy)} %${e.rhythm === null ? "" : ` · ${t("ritmo", "rhythm")} ${points(e.rhythm)} %`}` : t("Se descubre al empezar", "Uncovered when you start")}</small></span>{e && <strong>{points(e.score)} %</strong>}</li>; })}</ol>
        {s.mean === null ? part ? <Button primary className="big" data-testid="sight-start" onClick={start}><Play size={17} fill="currentColor" />{s.parts.length ? t("Siguiente fragmento", "Next passage") : t("Empezar", "Start")}</Button> : <p>{t("Ya has tocado todo lo que hay de este nivel. Enhorabuena.", "You have already played everything there is at this level. Congratulations.")}</p>
          : <div className="sight-end"><p className="score-big">{s.mean}<small> %</small></p><div><h2>{move > 0 ? t(`La próxima semana, nivel ${level(Math.min(10, s.level + move))}`, `Next week, level ${level(Math.min(10, s.level + move))}`) : move < 0 && s.level > 1 ? t(`La próxima semana, algo más fácil: nivel ${level(Math.max(1, s.level + move))}`, `Next week, a little easier: level ${level(Math.max(1, s.level + move))}`) : t("La próxima semana, el mismo nivel", "Next week, the same level")}</h2><p className="muted">{t("Vuelve el lunes a por tres fragmentos nuevos. Mientras tanto, leer un poco cada día es lo que más ayuda.", "Come back on Monday for three new passages. Until then, reading a little every day is what helps most.")}</p></div></div>}
        {s.mean !== null && <Button data-testid="sight-more" onClick={() => go({ at: "technique", family: "read" })}><Eye size={17} />{t("Practicar la lectura", "Practise reading")}</Button>}
      </section>}
      {last.length > 0 && <section><h2>{t("Semana a semana", "Week by week")}</h2><ol className="sight-weeks">{last.map((w) => <li key={w.week}><i style={{ height: `${Math.max(6, w.level * 10)}%` }} className={w.mean! >= 80 ? "up" : ""} /><b>{level(w.level)}</b><small>{t("sem.", "wk")} {Number(w.week.slice(6))}<br />{w.mean} %</small></li>)}</ol></section>}
      <span hidden data-piano={settings.piano} />
    </main>
  );
}
