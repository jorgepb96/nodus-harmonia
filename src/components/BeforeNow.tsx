/** The first whole time a piece was played against the latest one: in figures and, above all, to listen to. */
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Take, Takes } from "../../shared/api";
import { out, synth } from "../audio";
import { TakePlayer } from "../engine/take";
import { useLanguage, useT, type T } from "../i18n";
import { listen, useListen } from "../listen";
import { points } from "../music/theory";
import { useApp } from "../state";
import { Button } from "./ui";

/** What has changed for the better, in words; empty when nothing has. */
export function gains(a: Take, b: Take, t: T): string[] {
  const diff = points(b.accuracy) - points(a.accuracy), l: string[] = [];
  if (a.hands.length < b.hands.length) l.push(t("de una mano a las dos", "from one hand to both"));
  if (a.mode === "wait" && b.mode === "tempo") l.push(t("de guiado a tocar a tempo", "from guided to playing in time"));
  if (diff > 0) l.push(t(`${diff} puntos más de precisión`, `${diff} more points of accuracy`));
  if (a.mode === "tempo" && b.mode === "tempo" && b.speed - a.speed >= 0.05) l.push(t(`del ${Math.round(a.speed * 100)} % al ${Math.round(b.speed * 100)} % del tempo`, `from ${Math.round(a.speed * 100)} % to ${Math.round(b.speed * 100)} % of the tempo`));
  return l;
}
export function BeforeNow({ piece, compact }: { piece: string; compact?: boolean }) {
  const { progress } = useApp(), t = useT(), lang = useLanguage(), other = useListen().playing, [takes, setTakes] = useState<Takes | null>(null), [on, setOn] = useState<"first" | "last" | null>(null), player = useRef<TakePlayer | null>(null), newest = progress.recent[0]?.id;
  useEffect(() => { let live = true; void window.harmonia.call("takesOf", { piece }).then((x) => live && setTakes(x)).catch(() => {}); return () => { live = false; }; }, [piece, newest]);
  useEffect(() => { const p = new TakePlayer(out, () => setOn(null)); player.current = p; return () => p.stop(); }, [piece]);
  useEffect(() => { if (other) { player.current?.stop(); setOn(null); } }, [other]);
  if (!takes?.first || (compact && !takes.last)) return null;
  const { first, last } = takes, play = (k: "first" | "last") => { if (on === k) { player.current?.stop(); setOn(null); return; } listen.pause(); void synth.resume().then(() => { player.current?.play(takes[k]!.notes); setOn(k); }); };
  const better = last ? gains(first, last, t) : [], one = (k: "first" | "last", x: Take) => (
    <div className="take" data-take={k}><p className="label">{k === "first" ? t("La primera vez", "The first time") : t("La última vez", "The latest time")}</p><strong>{points(x.accuracy)}<small> %</small></strong>
      <p className="muted small">{new Date(x.at).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}<br />{x.hands.length > 1 ? t("Dos manos", "Both hands") : x.hands[0] === "R" ? t("Mano derecha", "Right hand") : t("Mano izquierda", "Left hand")} · {x.mode === "wait" ? t("guiado", "guided") : `${Math.round(x.speed * 100)} % ${t("del tempo", "of the tempo")}`}</p>
      <Button aria-pressed={on === k} onClick={() => play(k)}>{on === k ? <Pause size={16} /> : <Play size={16} />}{on === k ? t("Parar", "Stop") : t("Escucharte", "Hear yourself")}</Button></div>);
  return (
    <section className={`before-now ${compact ? "compact" : ""}`}><h2>{t("Antes y ahora", "Then and now")}</h2>
      <div className="takes">{one("first", first)}{last && one("last", last)}</div>
      <p className={better.length ? "good" : "muted"}>{!last ? t("Tu primera vez ya está guardada. Cuando vuelvas a tocarla entera, podrás oír la diferencia.", "Your first time is saved. When you play it through again, you will hear the difference.") : better.length ? `${t("Tu avance:", "Your progress:")} ${new Intl.ListFormat(lang, { type: "conjunction" }).format(better)}.` : t("Aún no hay una mejora clara. Con unos días de práctica se notará.", "No clear improvement yet. A few days of practice will show.")}</p>
    </section>
  );
}
