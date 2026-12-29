import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Ear, Music4, Play, Speech, Square, X } from "lucide-react";
import { keys, out } from "../audio";
import { sawKey } from "../octaves";
import { Board } from "../components/Board";
import type { KeyboardHandle } from "../components/Keyboard";
import { beatOf, hear, PlayStaff, StaffFigure } from "../components/Staff";
import { AutoNext } from "../components/AutoNext";
import { AutoSwitch } from "../components/AutoSwitch";
import { SoundPick } from "../components/SoundPick";
import { Hands } from "../components/Hands";
import { DemoFigure } from "../components/Demo";
import { Drill } from "../components/Drill";
import { PlateFigure } from "../components/Plate";
import { PLATE_IN_LESSON } from "../plates";
import { Button, Stars } from "../components/ui";
import { Cover, titleOf } from "../components/Cover";
import { useLanguage, useT } from "../i18n";
import { COURSE, lessonOf, LESSONS, nextLesson } from "../music/course";
import type { LessonStep, Text } from "../music/lesson";
import type { ExerciseType } from "../music/exercises";
import { shuffle } from "../music/exercises";
import type { PracticeResult } from "../engine/practice";
import { listen } from "../listen";
import { stepText } from "../music/spoken";
import { cue, FREE, named, way } from "../music/coach";
import { hasVoice, useCheer, useReading, useTell, voice } from "../voice";
import { noteName } from "../music/theory";
import { lessonStars } from "../../shared/stars";
import { useApp, type Route } from "../state";
import { useChoiceKeys } from "../choices";

type StepOf<K extends LessonStep["do"]> = Extract<LessonStep, { do: K }>;
interface StepProps<K extends LessonStep["do"]> { step: StepOf<K>; done: boolean; finish: (clean: boolean, /** Without a single slip. */ perfect?: boolean) => void }
export function Lesson({ id, step: from = 0, done: before }: { id: string; step?: number; done?: Record<number, boolean> }) {
  const lesson = lessonOf(id)!, { go, stay, settings, setSettings, setProgress, progress, notify, active, shelf } = useApp(), t = useT(), lang = useLanguage();
  const [i, setI] = useState(from), [done, setDone] = useState<Record<number, boolean>>(before ?? {}), saved = useRef(false), top = useRef<HTMLHeadingElement>(null), last = i >= lesson.steps.length, step = lesson.steps[i], mod = COURSE[lesson.module];
  const [auto, setAuto] = useState(false), autoNext = settings.autoNext;
  // Done is done: with a slip on the way, a question or some keys that end well move on too.
  const kindOf = step?.do;
  const finish = useCallback((clean: boolean, perfect = clean) => { setDone((d) => ({ ...d, [i]: d[i] || clean })); if (autoNext && (clean || perfect || kindOf === "press" || kindOf === "ask")) setAuto(true); }, [i, autoNext, kindOf]);
  const isDone = i in done, passive = step?.do === "read", asked = lesson.steps.filter((s) => s.do !== "read").length, clean = Object.entries(done).filter(([k, v]) => v && lesson.steps[Number(k)]?.do !== "read").length;
  const stars = lessonStars(asked ? clean / asked : 1);
  const move = useCallback((d: 1 | -1) => { out.silence(); active(); setAuto(false); setI((x) => Math.max(0, Math.min(lesson.steps.length, x + d))); }, [active, lesson.steps.length]);
  useEffect(() => { top.current?.focus({ preventScroll: true }); document.querySelector(".lesson-main")?.scrollTo({ top: 0 }); return () => out.silence(); }, [i]);
  useEffect(() => { if (!last || saved.current) return; saved.current = true; void window.harmonia.call("lessonDone", { id, stars }).then(setProgress).catch((e: Error) => notify(e.message, true)); }, [last, id, stars, setProgress, notify]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") go({ at: "course" }); if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !last && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !(e.target as HTMLElement).closest("input:not([type=checkbox]),textarea,select,.keyboard,dialog")) {
    // Among questions, the arrow goes to the next question, not to the next step.
    if (e.key === "ArrowLeft") { e.preventDefault(); if (i > 0) move(-1); } else if (step.do !== "drill") { e.preventDefault(); move(1); }
    return;
  } if (e.key === "Enter" && (isDone || passive) && !(e.target as HTMLElement).closest("button")) move(1); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [isDone, passive, move, go, last, i, step]);
  const tell = useTell();
  // Each step is read when it appears; the drills write their own questions.
  const reading = useReading(), speaks = hasVoice(lang) && settings.voice, [heard, setHeard] = useState(-1), read = useCallback(() => { setHeard(-1); if (hasVoice(lang) && step && step.do !== "drill") void voice.say(stepText(step[lang]), lang).then((all) => { if (all) setHeard(i); }); }, [step, lang, i]);
  useEffect(() => { if (speaks) read(); return () => voice.stop(); }, [speaks, read]);
  // An explanation asks for nothing: once it has been read to the end, the next step comes, unless they are looking at or trying something in it.
  useEffect(() => { if (autoNext && passive && heard === i) setAuto(true); }, [autoNext, passive, heard, i]);
  useEffect(() => { if (passive && auto) return keys.on((e) => { if (e.type === "on") setAuto(false); }); }, [passive, auto]);
  const ending = useCheer(last, () => "end");
  const got = [...progress.lessons.map((l) => l.id), id], after = LESSONS[lesson.index + 1], next = after && !COURSE[after.module].extra ? after : nextLesson(got, id), pieces = (lesson.n === mod.lessons.length - 1 ? mod.pieces : []).flatMap((k) => { const w = shelf.works.find((x) => x.work === k); return w ? [w] : []; });
  // C goes on and D goes back to the course. The last notes of the lesson are not an answer.
  const endKey = useChoiceKeys(last, 2, last, (k) => { if (k === 1) go({ at: "course" }); else if (next) go({ at: "lesson", id: next.id }); }, 1200);
  return (
    <div className="lesson">
      <header><div><strong>{t(lesson.es, lesson.en)}</strong><small>{t("Módulo", "Module")} {lesson.module + 1}, {t("lección", "lesson")} {lesson.n + 1}</small></div>
        <ol className="steps" aria-label={`${t("Paso", "Step")} ${Math.min(i + 1, lesson.steps.length)} / ${lesson.steps.length}`}>{lesson.steps.map((_, k) => <li key={k} className={k < i ? "ok" : k === i ? "now" : ""} />)}</ol><span className="lesson-tools">{hasVoice(lang) && !last && <>{speaks && step.do !== "drill" && <Button icon data-testid="voice-again" data-reading={reading} title={reading ? t("Parar", "Stop") : t("Oír otra vez la explicación", "Hear the explanation again")} aria-label={reading ? t("Parar", "Stop") : t("Oír otra vez la explicación", "Hear the explanation again")} onClick={() => { if (reading) { voice.stop(); return; } out.silence(); setAuto(false); read(); }}>{reading ? <Square size={15} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</Button>}<Button icon data-testid="voice" aria-pressed={settings.voice} title={settings.voice ? t("No leer en voz alta", "Do not read aloud") : t("Leer en voz alta", "Read aloud")} aria-label={t("Leer en voz alta", "Read aloud")} onClick={() => setSettings({ voice: !settings.voice })}><Speech size={20} /></Button></>}<Button icon className="leave" title={t("Salir", "Leave")} aria-label={t("Salir de la lección", "Leave the lesson")} onClick={() => go({ at: "course" })}><X size={20} /></Button></span></header>
      <main className="lesson-main">
        {last ? <div className="lesson-end"><Stars n={stars} size={54} /><h1 ref={top} tabIndex={-1}>{t("Lección completada", "Lesson complete")}</h1><p>{t(lesson.es, lesson.en)}</p>{ending && <p className="muted">{t(...ending)}</p>}
          <ul>{lesson.steps.filter((s) => s.do === "read").slice(0, 4).map((s, k) => <li key={k}><Check size={20} />{t(s.es[0], s.en[0])}</li>)}</ul>
          <div className="row center">{next ? <Button primary className="big" data-key={endKey(0)} onClick={() => go({ at: "lesson", id: next.id })}>{t("Siguiente lección", "Next lesson")}: {t(next.es, next.en)}<ArrowRight size={18} /></Button> : null}<Button data-key={endKey(1)} onClick={() => go({ at: "course" })}>{t("Volver al curso", "Back to the course")}</Button></div>
          {pieces.length > 0 && <div className="module-pieces"><small>{t("Ya puedes probar con", "You can now try")}</small>{pieces.map((w) => <button type="button" key={w.id} onClick={() => go({ at: "piece", work: w.id })}><Cover work={w} size="s" />{titleOf(w, lang)}</button>)}</div>}</div>
          : <section key={i} className={`step step-${step.do}`} data-step={i} data-do={step.do} data-done={isDone} onPointerDownCapture={passive ? () => setAuto(false) : undefined}>
            {(step.do !== "drill" || step.fingers || step.demo) && <div className="step-head">{step.do !== "drill" && <div className="step-say"><h1 ref={top} tabIndex={-1}>{t(step.es[0], step.en[0])}</h1>{step.es[1] && <p className="lead">{t(step.es[1], step.en[1])}</p>}</div>}
            {step.fingers && <Hands show={step.fingers} small={step.do !== "read"} />}{step.demo && <DemoFigure id={step.demo} />}{PLATE_IN_LESSON[id]?.[i] && <PlateFigure id={PLATE_IN_LESSON[id][i]} />}</div>}
            {step.do === "read" && <ReadStep step={step} done={isDone} finish={finish} />}
            {step.do === "press" && <PressStep step={step} done={isDone} finish={finish} />}
            {step.do === "play" && <PlayStaff example={step.staff!} mode={step.mode ?? "wait"} guide={step.guide} eyes={step.eyes} hands={step.hands} goal={step.goal} first onDone={(r, ok) => { tell([cue(ok ? "passage" : "again")], 600); if (ok) finish(r.accuracy >= 70 || step.mode === "tap", r.hit === r.total && r.wrong === 0); }} />}
            {step.do === "ask" && <AskStep step={step} done={isDone} finish={finish} />}
            {step.do === "drill" && <Drill type={step.type as ExerciseType} level={step.level} n={step.n} kinds={step.kinds} roots={step.roots} card={step.card} notes={step.notes} onEnd={(right) => { finish(right / step.n >= 0.6); move(1); }} />}
            {step.do === "piece" && <PieceStep step={step} done={isDone} finish={finish} onOpen={(to) => { stay({ at: "lesson", id, step: i, done }); go(to); }} />}
            {step.do === "free" && <FreeStep step={step} done={isDone} finish={finish} />}
          </section>}
      </main>
      {!last && <footer><Button onClick={() => move(-1)} disabled={i === 0} aria-keyshortcuts="ArrowLeft" title={t("Flecha izquierda", "Left arrow")}><ArrowLeft size={17} />{t("Atrás", "Back")}</Button><div className="lesson-mid">{auto && (isDone || passive) ? <AutoNext key={i} onGo={() => move(1)} onStay={() => setAuto(false)} /> : <><span className="muted">{i + 1}/{lesson.steps.length}</span><AutoSwitch /><SoundPick live /></>}</div><Button primary={isDone || passive} data-testid="lesson-next" aria-keyshortcuts="ArrowRight" title={step.do === "drill" ? undefined : t("Flecha derecha", "Right arrow")} onClick={() => move(1)}>{isDone || passive ? t("Continuar", "Continue") : t("Saltar", "Skip")}<ArrowRight size={17} /></Button></footer>}
      <span hidden data-lessons-done={progress.lessons.length} data-notes={settings.notes} />
    </div>
  );
}
function Hear({ step }: { step: LessonStep }) { const t = useT(); return step.hear ? <Button className="hear" onClick={() => hear(step.hear!)}><Ear size={19} />{t("Escuchar", "Listen")}</Button> : null; }
const Figure = ({ step }: { step: LessonStep }) => { const t = useT(); return step.staff ? <StaffFigure example={step.staff} label={t("Ejemplo en el pentagrama", "Example on the staff")} /> : null; };
function useMarks({ mark, unnamed }: LessonStep) { const { settings } = useApp(), lang = useLanguage(); return useMemo(() => mark && Object.fromEntries(mark.map((m) => [m, unnamed ? "" : noteName(m, lang, settings.notes)])), [mark, unnamed, lang, settings.notes]); }
function ReadStep({ step }: StepProps<"read">) {
  const marks = useMarks(step), { settings } = useApp(), board = useRef<KeyboardHandle>(null);
  return <><Figure step={step} /><Hear step={step} />{step.keys && <Board ref={board} low={step.keys[0]} high={step.keys[1]} height={180} names="none" marked={marks} digits={step.digits} need={marks && Object.keys(marks).map(Number)} style={settings.notes} />}</>;
}
function PressStep({ step, done, finish }: StepProps<"press">) {
  const t = useT(), lang = useLanguage(), { settings, active } = useApp(), board = useRef<KeyboardHandle>(null), [hits, setHits] = useState<number[]>([]), [bad, setBad] = useState<number | null>(null), slips = useRef(0), marks = useMarks(step), tell = useTell(), [help, setHelp] = useState<Text | null>(null), cheer = useCheer(done, () => (slips.current ? "fixed" : "right"));
  const need = step.exact?.length ?? step.count ?? 1, [low, high] = step.keys ?? [48, 84], nm = (m: number) => noteName(m, lang, settings.notes);
  useEffect(() => keys.on((e) => {
    if (e.type !== "on" || done) return; active();
    const ok = (step.exact ? step.exact.includes(e.midi) : step.any!.includes(e.midi % 12)) && e.midi >= (step.low ?? 0) && e.midi <= (step.high ?? 127);
    if (step.exact) sawKey(e, ok ? [e.midi] : step.exact.filter((m) => !hits.includes(m)));
    if (!ok) {
      // The first time, the hint of the lesson; after that, which way to go.
      const right = Array.from({ length: high - low + 1 }, (_, k) => low + k).filter((m) => (step.exact ? step.exact.includes(m) : step.any!.includes(m % 12)) && m >= (step.low ?? 0) && m <= (step.high ?? 127) && !hits.includes(m)), x = slips.current++ || !step.hint ? way(e.midi, right) : step.hint;
      setHelp(x); tell([named(e.midi), x], 200); setBad(e.midi); board.current?.flash(e.midi, "bad", 600); return; }
    setBad(null); board.current?.set(e.midi, "ok", true);
    setHits((h) => { if (h.includes(e.midi)) return h; const n = [...h, e.midi]; if (n.length >= need) queueMicrotask(() => finish(slips.current <= Math.max(1, need / 3), slips.current === 0)); return n; });
  }), [step, done, need, finish, active, hits, low, high, tell]);
  // Any of several keys will do: the octave in the middle is enough, unless more than one is asked for.
  const wanted = step.exact ? [...step.exact, ...Object.keys(marks ?? {}).map(Number)] : need === 1 && !marks ? (([a, b]) => [a, Math.max(a, b)])([Math.max(low, step.low ?? 60), Math.min(high, step.high ?? 127, Math.max(low, step.low ?? 60) + 11)]) : undefined;
  const say = done ? (cheer ? t(...cheer) : t("Eso es.", "That’s it.")) : bad !== null ? `${t("Eso es", "That’s")} ${nm(bad)}. ${help ? t(...help) : ""}` : need > 1 && hits.length ? `${hits.length}/${need}` : "";
  return <><Figure step={step} /><Hear step={step} /><p className={`say ${done ? "good" : bad !== null ? "bad" : ""}`} aria-live="polite">{say}</p><Board ref={board} low={low} high={high} height={190} names="none" marked={marks} digits={step.digits} need={wanted} style={settings.notes} /><span hidden className="want">{JSON.stringify((step.exact ?? Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((m) => step.any!.includes(m % 12) && m >= (step.low ?? 0) && m <= (step.high ?? 127))).slice(0, need))}</span></>;
}
function AskStep({ step, done, finish }: StepProps<"ask">) {
  const t = useT(), order = useMemo(() => shuffle(step.options.map((_, i) => i)), [step]), [tried, setTried] = useState<number[]>([]), { active } = useApp(), marks = useMarks(step), { settings } = useApp();
  useEffect(() => { if (!step.hear) return; let on = true; const id = setTimeout(() => void voice.quiet().then(() => { if (on) hear(step.hear!); }), 400); return () => { on = false; clearTimeout(id); }; }, [step]);
  // Why it is right, once it is found.
  const tell = useTell(), [no, setNo] = useState<Text | null>(null), cheer = useCheer(done, () => (tried.length > 1 ? "fixed" : "right"), step.why);
  const wrong = tried.length > 0 && !tried.includes(0);
  const choose = (k: number) => { if (done || tried.includes(k)) return; active(); setTried((x) => [...x, k]); if (k === 0) { finish(tried.length === 0); return; } const x = cue(step.hear ? "listen" : "no"); setNo(x); tell([x], 200); };
  const onKey = useChoiceKeys(step, order.length, !done, (i) => choose(order[i]));
  return <><Figure step={step} />{step.keys && <Board low={step.keys[0]} high={step.keys[1]} height={150} names="none" marked={marks} digits={step.digits} need={marks && Object.keys(marks).map(Number)} style={settings.notes} />}<Hear step={step} /><div className="choices">{order.map((k, i) => <button type="button" key={k} data-key={onKey(i)} data-right={k === 0} disabled={done || tried.includes(k)} className={tried.includes(k) ? (k === 0 ? "ok" : "bad") : ""} onClick={() => choose(k)}>{t(...step.options[k])}</button>)}</div>
    <p className={`say ${done ? "good" : wrong ? "bad" : ""}`} aria-live="polite">{done ? `${cheer ? `${t(...cheer)} ` : ""}${step.why ? t(...step.why) : cheer ? "" : t("Correcto.", "Correct.")}` : wrong && no ? t(...no) : ""}</p></>;
}
function FreeStep({ step, done, finish }: StepProps<"free">) {
  const t = useT(), { settings, active } = useApp(), board = useRef<KeyboardHandle>(null), heard = useRef<{ midi: number; vel: number }[]>([]), pedal = useRef(false), [n, setN] = useState(0), [say, setSay] = useState<Text | null>(null), marks = useMarks(step), [low, high] = step.keys ?? WIDE, tell = useTell(), cheer = useCheer(done, () => "right"), told = useRef<Text | null>(null);
  const ask = useCallback((x: Text) => { setSay(x); if (told.current !== x) tell([x], 200); told.current = x; }, [tell]);
  useEffect(() => {
    const down = (e: KeyboardEvent) => { if (e.key === "Shift" && !e.repeat) keys.pedal(true, e.timeStamp); }, up = (e: KeyboardEvent) => { if (e.key === "Shift") keys.pedal(false, e.timeStamp); };
    if (step.check === "pedal") { window.addEventListener("keydown", down); window.addEventListener("keyup", up); }
    const a = keys.onPedal((d) => { if (d) pedal.current = true; });
    const b = keys.on((e) => {
      if (e.type !== "on" || done) return; active();
      if (step.only && !step.only.includes(e.midi % 12)) { board.current?.flash(e.midi, "bad", 500); return; }
      heard.current.push(e); setN(heard.current.length); board.current?.flash(e.midi, "ok", 500);
      if (heard.current.length < step.notes) return;
      const last = heard.current.slice(-step.notes), mean = last.reduce((s, x) => s + x.vel, 0) / last.length, hi = last.filter((x) => x.midi >= 60), lo = last.filter((x) => x.midi < 60), av = (x: typeof last) => x.reduce((s, y) => s + y.vel, 0) / Math.max(1, x.length);
      if (step.check === "soft" && mean > 72) { ask(FREE.soft); return; }
      if (step.check === "loud" && mean < 80) { ask(FREE.loud); return; }
      if (step.check === "pedal" && !pedal.current) { ask(FREE.pedal); return; }
      if (step.check === "hands" && !(hi.length > 2 && lo.length > 2 && av(hi) > av(lo) + 6)) { ask(FREE.hands); return; }
      setSay(null); finish(true);
    });
    return () => { a(); b(); window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); keys.pedal(false, performance.now()); };
  }, [step, done, finish, active, ask]);
  return <><Hear step={step} /><p className={`say ${done ? "good" : ""}`} aria-live="polite">{done ? (cheer ? t(...cheer) : t("Muy bien.", "Very good.")) : say ? t(...say) : (n ? `${Math.min(n, step.notes)}/${step.notes}` : "")}</p><Board ref={board} low={low} high={high} height={190} names={settings.showNames ? "all" : "none"} marked={marks} digits={step.digits} style={settings.notes} /><span hidden className="want">{JSON.stringify({ check: step.check, keys: Array.from({ length: step.notes }, (_, i) => { const k = Array.from({ length: high - low + 1 }, (_, j) => low + j).filter((m) => !step.only || step.only.includes(m % 12)); return k[Math.floor((i * 7) % k.length)]; }) })}</span></>;
}
/** A passage of a real work, on the practice screen. The lesson looks at what was played there. */
export const cleared = (step: StepOf<"piece">, r: PracticeResult, bars: number) => (r.span ?? r).from <= step.from - 1 && (r.span ?? r).to >= Math.min(step.to, bars) - 1 && r.accuracy >= (step.goal ?? 70) && (step.hands ?? ["R", "L"]).every((h) => r.hands.includes(h)) && (step.mode !== "tempo" || (r.mode === "tempo" && r.speed >= (step.speed ?? 1) - 0.011));
function PieceStep({ step, done, finish, onOpen }: StepProps<"piece"> & { onOpen: (r: Route) => void }) {
  const t = useT(), lang = useLanguage(), { shelf, progress } = useApp(), f = shelf.byVersion.get(step.version), v = f?.version, whole = v && step.from === 1 && step.to >= v.bars, tries = progress.recent.filter((s) => s.piece === step.version && v), ok = tries.some((s) => cleared(step, s.result, v!.bars)), last = tries[0]?.result;
  useEffect(() => { if (ok && !done) finish(true, last !== undefined && last.accuracy === 100); }, [ok, done, finish, last]);
  useCheer(done, () => "passage");
  if (!f || !v) return <p role="alert">{t("Esta obra no está en la biblioteca.", "This work is not in the library.")}</p>;
  const range = whole ? {} : { from: step.from - 1, to: step.to - 1 }, hands = step.hands ?? ["R", "L"];
  return <div className="card lesson-piece" data-version={step.version} data-from={step.from} data-to={step.to}><Cover work={f.work} size="m" eager /><div><h2>{titleOf(f.work, lang)}</h2><p>{whole ? t("Entera", "Whole") : t(`Compases ${step.from} a ${step.to}`, `Bars ${step.from} to ${step.to}`)} · {hands.length > 1 ? t("dos manos", "both hands") : hands[0] === "R" ? t("mano derecha", "right hand") : t("mano izquierda", "left hand")} · {step.mode === "tempo" ? `${t("a tempo", "in time")}, ${Math.round((step.speed ?? 1) * 100)} %` : t("guiado, la app espera", "guided, the app waits")}</p>
    <div className="row"><Button primary={!done} data-testid="open-piece" onClick={() => onOpen({ at: "practice", lesson: true, version: step.version, ...range, hands: step.hands, mode: step.mode ?? "wait", speed: step.speed })}><Play size={17} fill="currentColor" />{tries.length ? t("Tocar otra vez", "Play again") : t("Tocar", "Play")}</Button><Button onClick={() => void listen.open(f, "full", [f])}><Music4 size={17} />{t("Escuchar la obra", "Listen to the work")}</Button></div>
    <p className={done ? "say good" : "muted"} aria-live="polite">{done ? t("Fragmento superado.", "Passage done.") : last ? t(`Llevas un ${Math.round(last.accuracy)} %. Aquí hace falta un ${step.goal ?? 70} % en todos sus compases.`, `You are at ${Math.round(last.accuracy)}%. This needs ${step.goal ?? 70}% over all its bars.`) : t(`Se da por hecho con un ${step.goal ?? 70} % de aciertos. Puedes volver las veces que quieras.`, `It counts as done at ${step.goal ?? 70}% accuracy. Come back as often as you like.`)}</p></div></div>;
}
const WIDE: [number, number] = [36, 84];
export type { Text }; void beatOf;
