/** The way into a piece, step by step: what the piece page and the practice screen show of it. */
import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Ear, EyeOff, Footprints, Hand, Layers, Link2, Timer } from "lucide-react";
import { doneSteps, mastered, masteryOf, nextStep, pathOf, type Attempt, type Best, type PathStep, type StepKind } from "../engine/path";
import { useT, type T } from "../i18n";
import { points } from "../music/theory";
import type { Version } from "../music/library";
import type { Route } from "../state";
import { Button } from "./ui";

const ICON: Record<StepKind, typeof Ear> = { listen: Ear, right: Hand, left: Hand, both: Layers, join: Link2, whole: Timer, alone: EyeOff };
const barsOf = (s: PathStep, t: T) => (s.from === s.to ? t(`compás ${s.from + 1}`, `bar ${s.from + 1}`) : t(`compases ${s.from + 1} a ${s.to + 1}`, `bars ${s.from + 1} to ${s.to + 1}`)), capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What a step is called and how it is done. */
export function stepText(s: PathStep, t: T): [string, string] {
  const bars = barsOf(s, t);
  switch (s.kind) {
    case "listen": return [t("Escúchala entera", "Listen to all of it"), t("Sigue la partitura con la vista. Así sabrás cómo tiene que sonar.", "Follow the score with your eyes. That way you will know how it should sound.")];
    case "right": return [`${capital(bars)}, ${t("mano derecha", "right hand")}`, t("La app te espera en cada nota y toca la otra mano.", "The app waits for you at every note and plays the other hand.")];
    case "left": return [`${capital(bars)}, ${t("mano izquierda", "left hand")}`, t("La app te espera en cada nota y toca la otra mano.", "The app waits for you at every note and plays the other hand.")];
    case "both": return s.hands.length > 1 ? [`${capital(bars)}, ${t("las dos manos", "both hands")}`, t("Sin prisa: la app espera hasta que las dos estén en su sitio.", "No rush: the app waits until both are in place.")] : [capital(bars), t("La app te espera en cada nota.", "The app waits for you at every note.")];
    case "join": return [t(`Une los ${bars}`, `Join ${bars}`), t("Este fragmento con el anterior, de un tirón.", "This section and the one before it, in one go.")];
    case "whole": return [s.speed < 1 ? t(`Entera, al ${Math.round(s.speed * 100)} % del tempo`, `All of it, at ${Math.round(s.speed * 100)} % of the tempo`) : t("Entera, a su tempo", "All of it, at its own tempo"), t("La música ya no espera: sigue el pulso.", "The music no longer waits: keep with the beat.")];
    case "alone": return [t("Entera y sin ayudas", "All of it, without help"), t("Sin teclas encendidas, sin dedos y sin acompañamiento.", "No keys lit, no fingers and no accompaniment.")];
  }
}
export const stepRoute = (version: string, s: PathStep, bars: number): Extract<Route, { at: "practice" }> => ({ at: "practice", version, path: s.id, mode: s.mode, hands: s.hands, speed: s.speed, ...(s.from > 0 || s.to < bars - 1 ? { from: s.from, to: s.to } : {}), ...(s.kind === "alone" ? { alone: true } : {}) });
export function pathState(v: Version, log: Attempt[]) { const path = pathOf(v.bars, v.hands), done = doneSteps(path, log, v.hands); return { path, done, next: nextStep(path, done) }; }

/** On the page of the piece. */
export function PathCard({ version: v, log, onOpen }: { version: Version; log: Attempt[]; onOpen: (s: PathStep) => void }) {
  const t = useT(), { path, done, next } = pathState(v, log), [open, setOpen] = useState(false), m = masteryOf(log, v.bars, v.hands), n = path.filter((s) => done.has(s.id)).length;
  const noteOf = (b: Best) => `${t(`Al ${Math.round(b.speed * 100)} % del tempo`, `At ${Math.round(b.speed * 100)} % of the tempo`)}${b.rhythm == null ? "" : ` · ${t("ritmo", "rhythm")} ${points(b.rhythm)} %`}`;
  const marks: { id: string; icon: typeof Ear; name: string; value: string; note: string; ok: boolean }[] = [
    { id: "guided", icon: Hand, name: t("Guiada", "Guided"), value: m.guided === null ? "–" : `${points(m.guided)} %`, note: t("La app espera a cada nota", "The app waits for every note"), ok: (m.guided ?? 0) >= 90 },
    { id: "tempo", icon: Timer, name: t("A tempo", "In time"), value: m.tempo ? `${points(m.tempo.accuracy)} %` : "–", note: m.tempo ? noteOf(m.tempo) : t("La música no espera", "The music does not wait"), ok: mastered(m.tempo) },
    { id: "alone", icon: EyeOff, name: t("Sin ayudas", "Without help"), value: m.alone ? `${points(m.alone.accuracy)} %` : "–", note: m.alone ? noteOf(m.alone) : t("Ni teclas encendidas ni dedos", "No keys lit and no fingers"), ok: mastered(m.alone) }];
  return (
    <section className="path" data-path-done={n} data-path-total={path.length}>
      <div className="section-head"><h2>{t("Paso a paso", "Step by step")}</h2><span className="muted">{t(`${n} de ${path.length} pasos`, `${n} of ${path.length} steps`)}</span></div>
      <i className="track" aria-hidden="true"><i style={{ width: `${(100 * n) / path.length}%` }} /></i>
      {next ? <button type="button" className="path-next" data-testid="path-next" onClick={() => onOpen(next)}><Footprints size={20} /><span><b>{stepText(next, t)[0]}</b><small>{stepText(next, t)[1]}</small></span><ArrowRight size={18} aria-hidden="true" /></button> : <p>{t("Has recorrido todo el camino: la tocas entera, a tempo y sin ayudas.", "You have gone all the way: you play all of it, in time and without help.")}</p>}
      {log.length > 0 && <dl className="marks">{marks.map((x) => <div key={x.id} data-mark={x.id} className={x.ok ? "ok" : ""}><dt><x.icon size={15} />{x.name}</dt><dd><b>{x.value}</b><small>{x.note}</small></dd></div>)}</dl>}
      <button type="button" className="link path-all" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("Ocultar los pasos", "Hide the steps") : t("Ver todos los pasos", "See all the steps")}<ChevronDown size={16} /></button>
      {open && <ol className="path-steps">{path.map((s) => { const I = ICON[s.kind], ok = done.has(s.id); return <li key={s.id}><button type="button" data-step={s.id} className={ok ? "done" : s === next ? "now" : ""} onClick={() => onOpen(s)}>{ok ? <Check size={17} aria-label={t("Hecho", "Done")} /> : <I size={17} aria-hidden="true" />}{stepText(s, t)[0]}</button></li>; })}</ol>}
    </section>
  );
}
/** Above the score while a step is being practised. */
export function PathStrip({ step, n, of, away, silent, onSkip, onBack, onNext }: { step: PathStep; n: number; of: number; /** Something was changed and this is no longer the step. */ away: boolean; silent: boolean; onSkip?: () => void; onBack: () => void; onNext?: () => void }) {
  const t = useT(), [title, how] = stepText(step, t);
  return <div className="path-strip" data-step={step.id}><b>{t(`Paso ${n} de ${of}`, `Step ${n} of ${of}`)}</b><p><strong>{title}</strong><span>{silent ? t("Esta mano descansa en estos compases. Pasa al siguiente.", "This hand rests in these bars. Move on to the next one.") : step.need ? `${how} ${step.beat ? t(`Con un ${step.need} % de notas y un ${step.beat} % de ritmo pasas al siguiente.`, `${step.need} % of the notes and ${step.beat} % of the rhythm take you to the next one.`) : t(`Con un ${step.need} % pasas al siguiente.`, `${step.need} % takes you to the next one.`)}` : how}</span></p>
    {away ? <Button data-testid="path-back" onClick={onBack}>{t("Volver al paso", "Back to the step")}</Button> : onNext && (silent || step.kind === "listen") ? <Button primary data-testid="path-go" onClick={onNext}>{t("Siguiente paso", "Next step")}<ArrowRight size={16} /></Button> : onSkip && <Button data-testid="path-skip" onClick={onSkip}>{t("Saltar", "Skip")}</Button>}</div>;
}
