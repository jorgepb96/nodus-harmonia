import { HANDHELD, NATIVE } from "../device";
/** The first minutes: language, what one already knows, a goal, the piano and whether to use AI. Everything can be changed later. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Ear, Laptop, Leaf, Sparkles } from "lucide-react";
import { LANGUAGES, LANGUAGE_CODES, say } from "../../shared/i18n";
import type { Language } from "../../shared/api";
import { out, playSequence, synth } from "../audio";
import { AiQuickSetup } from "../components/AiQuickSetup";
import { Flag } from "../components/Flag";
import { HarmoniaMark } from "../components/HarmoniaMark";
import { LivingMark, type LivingMarkHandle } from "../components/LivingMark";
import { KnownLessons } from "../components/KnownLessons";
import { useChoiceKeys } from "../choices";
import { hear, StaffFigure } from "../components/Staff";
import { Button, Segmented } from "../components/ui";
import { useLanguage, useT } from "../i18n";
import { LESSON_COUNT, LESSONS, lessonOf, nextLesson } from "../music/course";
import { shuffle } from "../music/exercises";
import { experienceOf, knownLessons, knownLevel, nextQuestion, PLAYING, SUBJECTS, type Answers } from "../music/known";
import { Profiles } from "../components/Profiles";
import { PianoSize } from "../components/PianoSize";
import { SyncCard } from "../components/SyncCard";
import { TheoryChoice } from "../components/TheoryChoice";
import { THEORY_COUNT } from "../theory/theory";
import { useApp } from "../state";
import { GOALS } from "./goals";
import { PianoTab } from "./Settings";

type Page = "language" | "link" | "playing" | "quiz" | "known" | "theory" | "goal" | "keys" | "piano" | "ai" | "model" | "end";
export function Onboarding() {
  const { settings, setSettings, setProgress, progress, people, go, info, notify } = useApp(), t = useT(), lang = useLanguage();
  const [page, setPage] = useState<Page>("language"), [playing, setPlaying] = useState<string | null>(null), [answers, setAnswers] = useState<Answers>([]), [edited, setEdited] = useState<Set<string> | null>(null), [ai, setAi] = useState<boolean | null>(null), top = useRef<HTMLDivElement>(null), [looking, setLooking] = useState(false), [linked, setLinked] = useState(false);
  // Whoever already plays on a computer brings everything from there, and only this device's own things are left to ask.
  useEffect(() => { if (!NATIVE) return; let on = true; const see = () => void window.harmonia.call("syncStatus").then((s) => { if (on) setLinked(s.peers.some((p) => p.at > 0)); }).catch(() => {}); see(); const off = window.harmonia.onChange((k) => { if (k === "sync") see(); }); return () => { on = false; off(); }; }, []);
  const plays = PLAYING.find((p) => p.id === playing)?.plays ?? 0, asks = playing !== null && playing !== "never", question = asks ? nextQuestion(answers, plays) : null, found = useMemo(() => knownLessons(playing ?? "never", answers), [playing, answers]), known = edited ?? new Set(found);
  const pages: Page[] = linked ? ["language", "link", "keys", "piano", "end"] : ["language", ...(NATIVE ? ["link"] as Page[] : []), "playing", ...(asks ? ["quiz", "known"] as Page[] : []), "theory", "goal", "keys", "piano", ...(info.platform !== "web" ? ["ai"] as Page[] : []), ...(ai && info.platform !== "web" ? ["model"] as Page[] : []), "end"], i = pages.indexOf(page);
  const next = () => setPage(pages[i + 1]), done = useMemo(() => new Set(progress.lessons.filter((l) => l.stars > 0).map((l) => l.id)), [progress.lessons]);
  const back = () => { out.silence(); if (page === "quiz" && answers.length) setAnswers(answers.slice(0, -1)); else if (page === "known") { setEdited(null); setAnswers(answers.slice(0, -1)); setPage("quiz"); } else setPage(pages[i - 1]); };
  const level = knownLevel(playing ?? "never", [...known]), first = nextLesson([...known, ...done]) ?? LESSONS[0];
  // The last answer opens the list by itself.
  useEffect(() => { if (page === "quiz" && asks && !question) setPage("known"); }, [page, asks, question]);
  useEffect(() => { top.current?.scrollTo({ top: 0 }); }, [page, answers.length]);
  const answer = (ok: boolean) => { out.silence(); if (question) setAnswers([...answers, { ...question, ok }]); };
  const finish = async () => {
    out.silence(); if (linked) { setSettings({ onboarded: true }); go({ at: "home" }); return; }
    const ids = asks ? [...known] : [];
    try { setProgress(await window.harmonia.call("lessonsKnown", { ids })); } catch (e) { notify(e instanceof Error ? e.message : String(e), true); return; }
    setSettings({ onboarded: true, experience: experienceOf(playing ?? "never"), placed: asks && ids.length ? { level, lesson: first.id, at: Date.now() } : { level: 0, lesson: "", at: 0 } }); go({ at: "home" }); if (settings.theory === "only") go({ at: "theory" }); else go({ at: "lesson", id: first.id });
  };
  if (page === "end") return <Overture title={t("Tu aventura empieza aquí", "Your adventure begins here")} text={t(`${settings.piano || 88} teclas por delante. La primera ya te está esperando.`, `${settings.piano || 88} keys ahead of you. The first one is already waiting.`)} lesson={linked ? t("Tu progreso ya está aquí", "Your progress is already here") : settings.theory === "only" ? t("Teoría musical y del piano", "Music and piano theory") : `${t("Primera lección", "First lesson")}: ${t(first.es, first.en)}`} onStart={() => void finish()} onBack={() => setPage(pages[pages.length - 2])} />;
  const nav = (o: { go?: () => void; label?: string; off?: boolean; none?: boolean; skip?: [string, () => void] } = {}) => <div className="row spread">{i > 0 ? <Button data-testid="back" onClick={back}><ArrowLeft size={17} />{t("Atrás", "Back")}</Button> : <span />}<div className="row">{o.skip && <Button data-testid="skip" onClick={o.skip[1]}>{o.skip[0]}</Button>}{!o.none && <Button primary data-testid="next" disabled={o.off} onClick={o.go ?? next}>{o.label ?? t("Continuar", "Continue")}<ArrowRight size={17} /></Button>}</div></div>;
  const foot: Record<Exclude<Page, "end">, () => React.ReactNode> = { language: () => nav(), link: () => nav(linked ? {} : { none: true, skip: [t("Seguir sin conectar", "Continue without connecting"), next] }), playing: () => nav({ off: !playing }), quiz: () => nav({ none: true, skip: [t("Terminar las preguntas", "Finish the questions"), () => { out.silence(); setPage("known"); }] }), known: () => nav(), theory: () => nav(), goal: () => nav(), keys: () => nav(), piano: () => nav(), ai: () => nav({ off: ai === null }), model: () => nav({ off: !settings.ai.composer, ...(settings.ai.composer ? {} : { skip: [t("Ahora no", "Not now"), next] as [string, () => void] }) }) };
  return (
    <main className="onboarding" data-page={page}><div className="card">
      <header>{people.list.length > 1 && <Profiles welcome />}<HarmoniaMark size={64} /><ol className="steps" aria-label={`${i + 1} / ${pages.length}`}>{pages.map((k, n) => <li key={k} className={n < i ? "ok" : n === i ? "now" : ""} />)}</ol></header>
      <div className="onboarding-body" ref={top}><div>
      {page === "language" && <><h1>{t("Aprende piano, a tu ritmo", "Learn piano, at your own pace")}</h1><p className="lead">{t("Elige tu idioma", "Choose your language")}</p>
        <div className="languages" role="radiogroup" aria-label={t("Idioma", "Language")}>{(["en", ...LANGUAGE_CODES.filter((l) => l !== "en")] as Language[]).map((l) => <button type="button" role="radio" key={l} lang={l} data-language={l} aria-checked={settings.language === l} onClick={() => setSettings({ language: l, notes: l === "en" ? "letters" : "names" })}><Flag of={l} /><b>{LANGUAGES[l]}</b><small>{say(l, "Aprende piano", "Learn piano")}</small>{settings.language === l && <Check size={18} />}</button>)}</div></>}
      {page === "link" && <><h1>{linked ? t("Ya está todo aquí", "Everything is here now") : t("¿Ya usas Harmonia en tu Mac o PC?", "Do you already use Harmonia on your Mac or PC?")}</h1><p className="lead">{linked ? t("Tu progreso, tus estrellas y tus partituras ya están en este dispositivo.", "Your progress, your stars and your scores are now on this device.") : t("Conéctalos y tendrás aquí tu progreso, sin repetir las preguntas. También puedes hacerlo después, en Ajustes.", "Connect them and your progress will be here, without answering the questions again. You can also do it later, in Settings.")}</p>
        {looking || linked ? <SyncCard welcome /> : <Button primary className="big" data-testid="link-look" onClick={() => setLooking(true)}><Laptop size={19} />{t("Conectar con mi Mac o PC", "Connect with my Mac or PC")}</Button>}</>}
      {page === "playing" && <><h1>{t("¿Qué tocas hoy?", "What can you play today?")}</h1><p className="lead">{t("Elige lo más difícil que te sale con comodidad. Después, unas preguntas rápidas afinarán el resto.", "Choose the hardest thing you play comfortably. A few quick questions will then fine-tune the rest.")}</p>
        <div className="choices levels">{PLAYING.map((p) => <button type="button" key={p.id} data-playing={p.id} aria-pressed={playing === p.id} onClick={() => { if (p.id !== playing) { setPlaying(p.id); setAnswers([]); setEdited(null); } }}><span><b>{t(p.es, p.en)}</b>{p.hintEs && <small>{t(p.hintEs, p.hintEn)}</small>}</span>{playing === p.id && <Check size={18} />}</button>)}</div></>}
      {page === "quiz" && question && <Ask key={`${question.subject}.${question.rung}`} at={question} n={answers.length} onAnswer={answer} />}
      {page === "known" && <><h1>{known.size ? t("Esto ya te lo sabes", "You already know this") : t("Empiezas por el principio", "You begin at the beginning")}</h1><p className="lead">{t(`Nivel aproximado: ${level.toLocaleString(lang)} de 10. Hemos marcado ${known.size} de ${LESSON_COUNT} lecciones.`, `Approximate level: ${level.toLocaleString(lang)} of 10. ${known.size} of ${LESSON_COUNT} lessons are ticked.`)}</p><p className="muted">{HANDHELD ? t("Desmarca lo que quieras repasar.", "Untick whatever you want to go over.") : t("Desmarca lo que quieras repasar. Con Mayús pulsada, cambias varias a la vez: haz clic en la primera y después en la última.", "Untick whatever you want to go over. Hold Shift to change several at once: click the first one, then the last.")}</p>
        <KnownLessons known={known} done={done} onChange={setEdited} /><p className="muted">{t("Empezarás por", "You will begin with")}: <b>{t(first.es, first.en)}</b></p></>}
      {page === "theory" && <><h1>{t("¿Cómo quieres estudiar la teoría?", "How do you want to study theory?")}</h1><p className="lead">{t(`Hay una sección completa de teoría musical y del piano, con ${THEORY_COUNT} temas y ejemplos que se escuchan y se tocan.`, `There is a complete section on music and piano theory, with ${THEORY_COUNT} topics and examples to hear and play.`)}</p>
        <TheoryChoice value={settings.theory} onChange={(theory) => setSettings({ theory })} /><p className="muted">{t("Todo está siempre disponible, y puedes cambiarlo en Ajustes.", "Everything is always available, and you can change this in Settings.")}</p></>}
      {page === "goal" && <><h1>{t("¿Cuánto al día?", "How much a day?")}</h1><p className="lead">{t("Poco y a menudo funciona mejor que mucho de golpe.", "Little and often beats a lot at once.")}</p><Segmented label={t("Objetivo diario", "Daily goal")} value={settings.goalMinutes} onChange={(goalMinutes) => setSettings({ goalMinutes })} options={GOALS.slice(0, 6).map((n) => ({ value: n, label: `${n} min` }))} /></>}
      {page === "keys" && <><h1>{t("¿Cuántas teclas tiene tu piano?", "How many keys does your piano have?")}</h1><p className="lead">{t("Si una partitura no cabe, la app la adapta a tu teclado. La original estará siempre a mano.", "If a score does not fit, the app fits it to your keyboard. The original is always at hand.")}</p>
        <PianoSize value={settings.piano} onChange={(piano) => setSettings({ piano })} /><p className="muted">{t("Se cuentan las blancas y las negras. Puedes cambiarlo en Ajustes.", "Count the white and the black ones. You can change this in Settings.")}</p></>}
      {page === "piano" && <><h1>{t("Conecta tu piano", "Connect your piano")}</h1><p className="lead">{HANDHELD ? t("Si aún no tienes, sigue adelante: puedes tocar en la pantalla.", "If you do not have one yet, carry on: you can play on the screen.") : t("Si aún no tienes, sigue adelante: puedes tocar en la pantalla o con el teclado del ordenador.", "If you do not have one yet, carry on: you can play on screen or with the computer keyboard.")}</p><PianoTab brief /></>}
      {page === "ai" && <><h1>{t("¿Quieres usar inteligencia artificial?", "Do you want to use artificial intelligence?")}</h1><p className="lead">{t("El curso, la biblioteca y la práctica son iguales con y sin ella.", "The course, the library and practice are the same with and without it.")}</p>
        <div className="ai-choice" role="radiogroup" aria-label={t("Inteligencia artificial", "Artificial intelligence")}>
          <button type="button" role="radio" data-ai="yes" aria-checked={ai === true} onClick={() => { setAi(true); setSettings({ ai: { ...settings.ai, wanted: true } }); }}><Sparkles size={26} /><b>{t("Con IA", "With AI")}</b><span><strong>{t("Compositor", "Composer")}</strong> {t("Escribe piezas nuevas a partir de tu idea, tu nivel y los estilos que elijas.", "Writes new pieces from your idea, your level and the styles you choose.")}</span><span><strong>{t("Tutor", "Tutor")}</strong> {t("Prepara sesiones de ejercicios para lo que más te cuesta.", "Prepares exercise sessions for what you find hardest.")}</span><small>{t("Necesita una clave de un proveedor, que cobra por uso, o un modelo gratuito en tu ordenador.", "It needs a key from a provider, which charges for use, or a free model on your computer.")}</small></button>
          <button type="button" role="radio" data-ai="no" aria-checked={ai === false} onClick={() => { setAi(false); setSettings({ ai: { ...settings.ai, wanted: false } }); }}><Leaf size={26} /><b>{t("Sin IA", "Without AI")}</b><span>{t(`Todo lo demás: ${LESSON_COUNT} lecciones, más de mil obras, técnica, ejercicios y tu progreso. Sin claves, sin costes y sin necesitar internet.`, `Everything else: ${LESSON_COUNT} lessons, over a thousand works, technique, exercises and your progress. No keys, no costs, no internet needed.`)}</span><small>{t("El Compositor y el Tutor no aparecerán en el menú.", "The Composer and the Tutor will not appear in the menu.")}</small></button></div>
        <p className="muted" aria-live="polite">{ai === false ? t("Hecho. Si cambias de idea, actívala en Ajustes › IA.", "Done. If you change your mind, turn it on in Settings › AI.") : ""}</p></>}
      {page === "model" && <><h1>{t("Conecta un modelo", "Connect a model")}</h1><p className="lead">{t("Pega la clave de tu proveedor y elige un modelo. También puedes hacerlo después, en Ajustes.", "Paste your provider’s key and choose a model. You can also do it later, in Settings.")}</p><AiQuickSetup /></>}
      </div></div>
      <footer>{foot[page]()}</footer>
    </div></main>
  );
}
function Ask({ at, n, onAnswer }: { at: { subject: number; rung: number }; n: number; onAnswer: (ok: boolean) => void}) {
  const t = useT(), s = SUBJECTS[at.subject], q = s.rungs[at.rung], order = useMemo(() => { const all = q.options.map((_, k) => k); return s.own ? all : shuffle(all); }, [q, s]);
  const onKey = useChoiceKeys(q, order.length + (s.own ? 0 : 1), true, (i) => onAnswer(order[i] === 0));
  return <><p className="label">{t(...s.name)}<small>{t(`Pregunta ${n + 1}`, `Question ${n + 1}`)}</small></p><ol className="subjects" aria-hidden="true">{SUBJECTS.map((x, k) => <li key={x.id} className={k < at.subject ? "ok" : k === at.subject ? "now" : ""} />)}</ol><h1>{t(q.es, q.en)}</h1>
    {q.staff && <StaffFigure example={q.staff} small label={t("Una nota en el pentagrama", "A note on the staff")} />}{q.hear && <Button className="hear" data-testid="hear" onClick={() => hear(q.hear!)}><Ear size={19} />{t("Escuchar", "Listen")}</Button>}
    <div className="choices quiz">{order.map((k, i) => <button type="button" key={k} data-key={onKey(i)} data-right={k === 0} onClick={() => onAnswer(k === 0)}>{t(...q.options[k])}</button>)}{!s.own && <button type="button" className="unsure" data-key={onKey(order.length)} data-testid="unsure" onClick={() => onAnswer(false)}>{t("No lo sé", "I do not know")}</button>}</div></>;
}
const RUN = [48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84], STEP = 0.062, /** What the sound takes to come out, in milliseconds. */ LAG = 80;
/** A quick scale up the keyboard: every note pulls its own tile of the circle, and the last chord sets all of it turning. */
function Overture({ title, text, lesson, onStart, onBack }: { title: string; text: string; lesson: string; onStart: () => void; onBack: () => void }) {
  const t = useT(), mark = useRef<LivingMarkHandle>(null), [lit, setLit] = useState(false);
  useEffect(() => {
    let on = true; const timers: ReturnType<typeof setTimeout>[] = [], end = RUN.length * STEP + 0.06;
    const begin = () => {
      if (!on) return; setLit(true); playSequence([...RUN.map((midi, k) => ({ midi, at: k * STEP, len: 0.16, vel: 58 + k * 2 })), { midi: [36, 48, 55, 64, 72, 79, 84], at: end, len: 2.8, vel: 88 }], 1);
      RUN.forEach((m, k) => timers.push(setTimeout(() => mark.current?.strike(m, 0.7 + (0.6 * k) / RUN.length), LAG + k * STEP * 1000))); timers.push(setTimeout(() => mark.current?.burst(), LAG + end * 1000));
    };
    // The sound may still be loading; the picture does not wait for it for long.
    void Promise.race([synth.load().catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]).then(begin); return () => { on = false; timers.forEach(clearTimeout); out.silence(); };
  }, []);
  return (
    <main className="onboarding" data-page="end"><div className={`card overture ${lit ? "lit" : ""}`}>
      <LivingMark size={190} handle={mark} /><h1>{title}</h1><p className="lead">{text}</p>
      <div className="row center"><Button data-testid="back" onClick={onBack}><ArrowLeft size={17} />{t("Atrás", "Back")}</Button><Button primary className="big" data-testid="begin" onClick={onStart}>{t("Empezar", "Begin")}<ArrowRight size={18} /></Button></div><p className="muted small">{lesson}</p>
      <div className="overture-keys" aria-hidden="true">{RUN.map((m, k) => <i key={m} style={{ animationDelay: `${LAG + k * STEP * 1000}ms` }}>{![4, 11].includes(m % 12) && k < RUN.length - 1 && <b />}</i>)}</div>
    </div></main>
  );
}
