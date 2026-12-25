import { points } from "../music/theory";
import { useEffect, useRef, useState } from "react";
import { AutoNext } from "../components/AutoNext";
import { ArrowRight, Gauge, Hand, Layers, Repeat, RotateCcw, Trophy, WandSparkles } from "lucide-react";
import { BeforeNow } from "../components/BeforeNow";
import { Button, Stars } from "../components/ui";
import type { ScoreModel } from "../engine/model";
import { recommend, type PracticeResult, type Suggestion } from "../engine/practice";
import { useLanguage, useT, type T } from "../i18n";

const pct = (x: number) => `${Math.round(x * 100)} %`;
export function suggestionText(s: Suggestion, t: T): [string, string] {
  switch (s.kind) {
    case "passage": return s.from === s.to ? [t(`Repite el compás ${s.from! + 1}`, `Repeat bar ${s.from! + 1}`), t(`En bucle, al ${pct(s.speed!)}. Ahí está lo que falla.`, `Looped, at ${pct(s.speed!)}. That is where it slips.`)] : [t(`Repite los compases ${s.from! + 1} a ${s.to! + 1}`, `Repeat bars ${s.from! + 1} to ${s.to! + 1}`), t(`En bucle, al ${pct(s.speed!)}. Ahí está lo que falla.`, `Looped, at ${pct(s.speed!)}. That is where it slips.`)];
    case "hand": return [s.hand === "R" ? t("Solo la mano derecha", "Right hand alone") : t("Solo la mano izquierda", "Left hand alone"), t("La app toca la otra.", "The app plays the other one.")];
    case "slower": return [t(`Más despacio, al ${pct(s.speed!)}`, `Slower, at ${pct(s.speed!)}`), t("Primero limpio, luego rápido.", "Clean first, fast later.")];
    case "faster": return [t(`Súbelo al ${pct(s.speed!)}`, `Take it up to ${pct(s.speed!)}`), t("Ya la tienes: a tempo y un poco más vivo.", "You have it: in time and a little livelier.")];
    case "full": return [t("Ahora las dos manos", "Now both hands"), t("La pieza entera, sin prisa.", "The whole piece, no rush.")];
    default: return [t("Pasa a otra pieza", "Move on to another piece"), t("Esta ya es tuya.", "This one is yours now.")];
  }
}
export function Result({ result: r, piece, model, title, before, best, onPick, onStudy, onClose, onLeave, onNext }: { /** What follows by itself after a pass without slips. */ onNext?: () => void; result: PracticeResult; piece: string; model: ScoreModel; title: string; before: PracticeResult[]; best: number; onPick: (s: Suggestion | "again") => void; /** A study about the written bars that went worst. */ onStudy?: (bars: number[]) => void; onClose: () => void; onLeave: () => void }) {
  const t = useT(), lang = useLanguage(), ref = useRef<HTMLDialogElement>(null), [auto, setAuto] = useState(Boolean(onNext)), close = useRef(onClose); close.current = onClose;
  useEffect(() => { const d = ref.current!, c = (e: Event) => { e.preventDefault(); close.current(); }; d.showModal(); d.addEventListener("cancel", c); return () => { d.removeEventListener("cancel", c); d.close(); }; }, []);
  // Saving is quick but not instant: this result goes first whether or not it is already in the list.
  const all = before.some((x) => x.seconds === r.seconds && x.score === r.score) ? before : [r, ...before], ideas = recommend(all, model.writtenMeasures, model.hands), prev = all[1];
  const head = r.stars === 5 ? t("Cinco estrellas", "Five stars") : r.stars === 4 ? t("Muy cerca", "So close") : r.stars >= 2 ? t("Va cogiendo forma", "It is taking shape") : t("El primer paso está dado", "The first step is taken"), diff = prev ? points(r.accuracy) - points(prev.accuracy) : 0;
  const late = Math.abs(r.biasMs) < 25 ? t("Vas con el pulso.", "You are with the beat.") : r.biasMs > 0 ? t(`Llegas ${Math.round(r.biasMs)} ms tarde de media.`, `You arrive ${Math.round(r.biasMs)} ms late on average.`) : t(`Te adelantas ${Math.round(-r.biasMs)} ms de media.`, `You are ${Math.round(-r.biasMs)} ms early on average.`);
  const dims: { id: string; name: string; v: number | null; why: string }[] = [
    { id: "accuracy", name: t("Notas", "Notes"), v: r.accuracy, why: r.missed + r.wrong === 0 ? t("Ni un fallo.", "Not a single slip.") : [r.missed ? `${r.missed} ${r.missed === 1 ? t("nota perdida", "missed note") : t("notas perdidas", "missed notes")}` : "", r.wrong ? `${r.wrong} ${r.wrong === 1 ? t("nota de más", "extra note") : t("notas de más", "extra notes")}` : ""].filter(Boolean).join(", ") + "." },
    { id: "rhythm", name: t("Ritmo", "Rhythm"), v: r.rhythm, why: r.rhythm === null ? t("Se mide a tempo.", "Measured when playing in time.") : late },
    { id: "dynamics", name: t("Intensidad", "Dynamics"), v: r.dynamics, why: r.dynamics === null ? t("Esta pieza no marca matices.", "This piece has no dynamics marked.") : r.dynamics >= 75 ? t("Se oyen los matices.", "The dynamics come through.") : t("Marca más la diferencia entre fuerte y suave.", "Bring out the contrast between loud and soft.") },
    { id: "pedal", name: "Pedal", v: r.pedal, why: r.pedal === null ? t("Esta pieza no pide pedal.", "This piece does not ask for pedal.") : r.pedal >= 75 ? t("Cambias a tiempo.", "You change it in time.") : t("Cámbialo con cada armonía.", "Change it with each harmony.") }].filter((d) => d.v !== null || d.id === "rhythm");
  const icon = { passage: <Repeat size={19} />, hand: <Hand size={19} />, slower: <Gauge size={19} />, faster: <Gauge size={19} />, full: <Layers size={19} />, next: <Trophy size={19} /> };
  const bars = r.bars.filter((b) => b.total), max = Math.max(1, bars.length), focus = ideas.find((s) => s.kind === "passage"), hard = [...new Set(bars.filter((b) => (b.hit - b.wrong * 0.5) / b.total < 0.8).sort((a, b) => (a.hit - a.wrong * 0.5) / a.total - (b.hit - b.wrong * 0.5) / b.total).map((b) => b.written))].slice(0, 4).sort((a, b) => a - b);
  return (
    <dialog ref={ref} className="result" aria-label={t("Resultado", "Result")} data-stars={r.stars} data-accuracy={r.accuracy}>
      <div className="result-top"><Stars n={r.stars} size={58} /><h1>{head}</h1><p className="muted">{title} · {r.hands.length > 1 ? t("dos manos", "both hands") : r.hands[0] === "R" ? t("mano derecha", "right hand") : t("mano izquierda", "left hand")} · {r.mode === "wait" ? t("guiado", "guided") : `${pct(r.speed)} ${t("del tempo", "of the tempo")}`}{r.to - r.from + 1 < model.measures.length ? ` · ${t("compases", "bars")} ${model.measures[r.from].written + 1}–${model.measures[Math.min(r.to, model.measures.length - 1)].written + 1}` : ""}</p>
        {prev && <p className={`delta ${diff > 0 ? "good" : ""}`}>{diff > 0 ? t(`${diff} puntos más que la vez anterior`, `${diff} points up on last time`) : r.accuracy >= best && best > 0 ? t("Igualas tu mejor marca", "You match your best") : t(`Tu mejor marca es ${points(best)} %`, `Your best is ${points(best)} %`)}</p>}</div>
      <div className="dims">{dims.map((d) => <div key={d.id} data-dim={d.id}><h2>{d.name}</h2><strong>{d.v === null ? "–" : points(d.v)}{d.v !== null && <small> %</small>}</strong><p>{d.why}</p></div>)}</div>
      {bars.length > 1 && <figure className="bars"><figcaption>{t("Compás a compás", "Bar by bar")}</figcaption><div role="img" aria-label={`${t("Aciertos por compás", "Right notes by bar")}: ${bars.map((b) => `${b.written + 1}: ${Math.round((100 * b.hit) / b.total)} %`).join(", ")}`}>{bars.map((b, i) => { const v = Math.max(0, (b.hit - b.wrong * 0.5) / b.total); return <i key={i} className={v >= 0.95 ? "ok" : v >= 0.7 ? "mid" : "bad"} style={{ height: `${12 + 88 * v}%`, width: `${100 / max}%` }} title={`${t("Compás", "Bar")} ${b.written + 1}: ${b.hit}/${b.total}`} />; })}</div><p className="muted small"><span>{bars[0].written + 1}</span><span>{bars[bars.length - 1].written + 1}</span></p></figure>}
      {r.whole && <BeforeNow piece={piece} compact />}
      <section className="ideas"><h2>{t("Lo que más te conviene ahora", "What helps you most now")}</h2><div>{ideas.slice(0, 3).map((s, i) => { const [a, b] = suggestionText(s, t); return <button type="button" key={i} className={i ? "" : "first"} data-suggestion={s.kind} onClick={() => onPick(s)}>{icon[s.kind]}<span><b>{a}</b><small>{b}</small></span><ArrowRight size={18} aria-hidden="true" /></button>; })}{onStudy && hard.length > 0 && <button type="button" data-suggestion="study" onClick={() => onStudy(hard)}><WandSparkles size={19} /><span><b>{t("Un estudio a tu medida", "A study made for you")}</b><small>{t("El Compositor IA escribe uno para los compases que fallan.", "The AI Composer writes one for the bars that slip.")}</small></span><ArrowRight size={18} aria-hidden="true" /></button>}</div>{!focus && !ideas.length && <p>{t("Tócala otra vez para afianzarla.", "Play it once more to settle it.")}</p>}</section>
      {auto && onNext && <p className="row center"><AutoNext seconds={4} onGo={onNext} onStay={() => setAuto(false)} /></p>}
      <div className="row center"><Button onClick={() => onPick("again")} data-testid="again"><RotateCcw size={17} />{t("Tocar otra vez", "Play again")}</Button><Button onClick={onClose}>{t("Ver la partitura", "See the score")}</Button><Button onClick={onLeave}>{t("Salir", "Leave")}</Button></div><span hidden lang={lang} />
    </dialog>
  );
}
