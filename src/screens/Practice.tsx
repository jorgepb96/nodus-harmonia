import { useMic } from "../mic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { passageOf } from "../music/composer";
import { ArrowDownWideNarrow, Bookmark, Pencil, TriangleAlert, FileMusic, Rows2, Ear, Flag, Hand, Minus, MoveHorizontal, Pause, Play, Plus, Repeat, RotateCcw, SkipForward, SlidersHorizontal, Timer, Volume2, X, ZoomIn, ZoomOut } from "lucide-react";
import { authorOf, titleOf } from "../components/Cover";
import { FallingNotes, type FallingHandle } from "../components/FallingNotes";
import { fitRange, Keyboard, type KeyboardHandle } from "../components/Keyboard";
import { barsText, PencilBar, useNotes, type Target } from "../components/Pencil";
import { ScoreView } from "../components/ScoreView";
import { useMidi } from "../components/Shell";
import { Button, Segmented, Slider, Switch } from "../components/ui";
import { HANDHELD } from "../device";
import { heldOf, spanOf } from "../engine/span";
import { KEY, KeyWindow, useRoom } from "../components/KeyWindow";
import { fitsIn, keysOf, rangeFor } from "../engine/fit";
import type { Hand as HandName, ScoreModel } from "../engine/model";
import type { PracticeResult, Suggestion } from "../engine/practice";
import { arrange, type Arranged, type Room } from "../engine/arrange";
import { Engraver, layoutOptions } from "../engine/score";
import type { Mode } from "../engine/session";
import { countBeats } from "../engine/player";
import { playedRange, type Sheet } from "../engine/sheet";
import { useLanguage, useT } from "../i18n";
import { isStudy, nextInOrder, studyFound } from "../music/studies";
import { startFor } from "../engine/coach";
import { AutoSwitch } from "../components/AutoSwitch";
import { listen, readScore } from "../listen";
import { noteName, points } from "../music/theory";
import { useKeyStart, usePractice } from "../practice";
import { cue } from "../music/coach";
import { useHelp, useTell, voice } from "../voice";
import { lookForPianos } from "../web/midi";
import { useApp, type Route } from "../state";
import { Result } from "./Result";
import { pathState, PathStrip } from "../components/Path";
import { inTime, RHYTHM_TO_PASS } from "../engine/tolerance";
import { meets, nextStep, type Attempt, type PathStep } from "../engine/path";
/** The same few facts that are read back from what is saved. */
const attemptOf = (r: PracticeResult): Attempt => ({ at: Date.now(), mode: r.mode, hands: r.hands.join(""), accuracy: r.accuracy, rhythm: r.rhythm, goodMs: r.goodMs, speed: r.speed, from: r.whole ? 0 : (r.span?.from ?? 0), to: r.whole ? 1e5 : (r.span?.to ?? -1), alone: Boolean(r.alone) });

type Range = { from: number; to: number } | null;
export function Practice({ route }: { route: Extract<Route, { at: "practice" }> }) {
  const { shelf, settings, setSettings, setProgress, go, back, stay, notify, progress, profile, info } = useApp(), t = useT(), lang = useLanguage(), midi = useMidi(), ear = useMic().on, found = shelf.byVersion.get(route.version);
  const [model, setModel] = useState<ScoreModel | null>(null), [pages, setPages] = useState<string[]>([]), [zoom, setZoom] = useState(1), [failed, setFailed] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(route.mode ?? "wait"), [hands, setHands] = useState<HandName[]>(route.hands ?? ["R", "L"]), [speed, setSpeed] = useState(route.speed ?? 1), [range, setRange] = useState<Range>(route.from !== undefined ? { from: route.from, to: route.to ?? route.from } : null);
  const [loop, setLoop] = useState(route.loop ?? false), [metronome, setMetronome] = useState(false), [accompany, setAccompany] = useState(true), [adaptive, setAdaptive] = useState(!route.path && !route.sight), [alone, setAlone] = useState(Boolean(route.alone || route.sight)), [stepId, setStepId] = useState(route.path), [log, setLog] = useState<Attempt[]>([]), [read, setRead] = useState(false), [panel, setPanel] = useState(false), [result, setResult] = useState<PracticeResult | null>(null), [turn, setTurn] = useState<PracticeResult | null>(null);
  const sheet = useRef<Sheet | null>(null), board = useRef<KeyboardHandle>(null), falling = useRef<FallingHandle>(null), engraver = useRef<Engraver | null>(null), pane = useRef<HTMLDivElement>(null), id = found?.version.id, small = Boolean(found && settings.piano && !fitsIn(found.version, settings.piano)), fit = id && small ? rangeFor(settings, id) : null;
  const { notes } = useNotes(id), [pencil, setPencil] = useState(false), [target, setTarget] = useState<Target | null>(null), written = useRef(notes); written.current = notes;
  const view = alone || pencil ? "score" : settings.view, fingers = alone ? "off" : settings.fingers, showScore = view !== "falling", showFall = view !== "score", width = useCallback(() => Math.max(320, (pane.current?.clientWidth ?? 1000) - 66), []);
  useEffect(() => { listen.close(); }, []);
  // Notices under the keys come and go: a few pixels are no reason to lay the score out again.
  const kept = useRef<Room>({ width: 0, height: 0 }), roomNow = useCallback((): Room => { const now = { width: width(), height: Math.max(160, (pane.current?.clientHeight ?? 700) - 96) }, k = kept.current; return now.width === k.width && Math.abs(now.height - k.height) < 60 ? k : (kept.current = now); }, [width]);
  const line = settings.scroll === "horizontal", asked = useRef(0), wanted = useRef(""), show = useCallback((a: Arranged) => { setPages(a.pages); setZoom(a.zoom); }, []);
  useEffect(() => {
    if (!id) return; let on = true; setModel(null); setPages([]); setFailed(null); const e = new Engraver(), n = ++asked.current; engraver.current = e;
    const r = roomNow(), o = layoutOptions(r.width, settings.scoreSize, line);
    readScore({ id }).then((d) => e.load(d, o, fingers === "score", fit, written.current)).then(async (x) => { if (!on) return; if (!x.model.notes.length) throw new Error("empty"); const a = await arrange((q) => e.layout(q), x.model.writtenMeasures, r, settings.scoreSize, line, { key: JSON.stringify(o), pages: x.pages, zoom: 1 }); if (!on || !a) return; wanted.current = JSON.stringify([r, settings.scoreSize, line, id, fit]); if (n === asked.current) show(a); setModel(x.model); setHands((h) => { const k = h.filter((y) => x.model.hands.includes(y)); return k.length ? k : [...x.model.hands]; }); }).catch((x: Error) => { if (on) setFailed(x.message); });
    return () => { on = false; engraver.current = null; e.close(); };
  }, [id, fit]); // eslint-disable-line react-hooks/exhaustive-deps
  const size = (by: number) => setSettings({ scoreSize: Math.max(25, Math.min(90, settings.scoreSize + by)) });
  const relay = useCallback(() => { const e = engraver.current; if (!e || !model || !pane.current) return; const r = roomNow(), k = JSON.stringify([r, settings.scoreSize, line, id, fit]); if (wanted.current === k) return; wanted.current = k; const n = ++asked.current; void arrange((o) => e.layout(o), model.writtenMeasures, r, settings.scoreSize, line, null, () => n !== asked.current || engraver.current !== e).then((a) => { if (a && n === asked.current) show(a); }).catch((x: Error) => { if (engraver.current === e) notify(x.message, true); }); }, [model, id, fit, settings.scoreSize, line, roomNow, show, notify]);
  const inked = useRef(fingers === "score");
  useEffect(() => { const e = engraver.current, on = fingers === "score"; if (!model || !e || inked.current === on) return; inked.current = on; void e.fingers(on).then((r) => { if (inked.current === on) setPages(r.pages); }).catch((x: Error) => { if (engraver.current === e) notify(x.message, true); }); }, [model, fingers, notify]);
  // Another finger is engraved like the printed ones, and those around it are worked out again.
  const own = JSON.stringify(notes.filter((n) => n.kind === "finger").map((n) => [n.note, n.finger])), inkedOwn = useRef(own);
  useEffect(() => { if (!model) inkedOwn.current = own; const e = engraver.current; if (!model || !e || inkedOwn.current === own) return; inkedOwn.current = own; void e.own(written.current).then((r) => { if (inkedOwn.current !== own) return; model.notes.forEach((n, i) => { n.finger = r.fingers[i] || undefined; }); setPages(r.pages); }).catch((x: Error) => { if (engraver.current === e) notify(x.message, true); }); }, [model, own, notify]);
  useEffect(() => { if (stepId === undefined || !id) return; let on = true; void window.harmonia.call("pathOf", { piece: id }).then((x) => on && setLog((l) => (l.length > x.length ? l : x))).catch(() => {}); return () => { on = false; }; }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!model || !pane.current) return; relay(); let timer: ReturnType<typeof setTimeout>; const o = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(relay, 180); }); o.observe(pane.current); return () => { clearTimeout(timer); o.disconnect(); }; }, [model, relay, showScore]);
  const played = useMemo(() => (model && range ? playedRange(model, range.from, range.to) : null), [model, range]);
  const help = useHelp(), tell = useTell(), p = usePractice(model, { mode, hands, speed, range: played, loop, metronome, accompany: accompany && !alone, adaptive, countIn: settings.countIn || Boolean(route.sight) }, { sheet, board, falling, dark: alone }, {
    // Guided: a word of help when the same place goes wrong again. Not when they asked for no help.
    onJudge(e) { if (mode === "wait" && !alone && !route.sight) help(e.state === "wrong" ? e.midi : null, p.session.current?.next.map((n) => n.midi)); },
    onPass(got, last, notes) {
      const r: PracticeResult = { ...got, ...(alone ? { alone: true } : {}), ...(route.sight ? { sight: route.sight } : {}) };
      if (!r.total || r.hit + r.wrong + (r.loose ?? 0) === 0) { // Nobody was playing, or nobody was heard: nothing to learn from it.
        if (last && mode === "tempo" && midi.input) { p.wipe(); void lookForPianos(); notify(t("No me ha llegado ninguna nota de tu piano. He vuelto a conectarlo: prueba otra vez. Si sigue igual, desenchufa el cable y vuelve a enchufarlo.", "Not a single note has reached me from your piano. I have connected to it again: try once more. If it is still the same, unplug the cable and plug it in again."), true); }
        return;
      }
      void window.harmonia.call("sessionAdd", { piece: id!, result: r, notes: r.whole && notes.length ? notes : undefined }).then(setProgress).catch((e: Error) => notify(e.message, true));
      if (stepId !== undefined) setLog((l) => [...l, attemptOf(r)]);
      if (route.sight) setRead(true);
      if (last) { setResult(r); if (!route.sight) tell([cue(r.stars >= 4 ? "passage" : "again")], 500); } else setTurn(r);
    },
  }), { live } = p;
  useEffect(() => () => voice.stop(), []);
  // Whoever starts to play is listened to: what was being said about the last time ends there.
  useEffect(() => { if (live.running) voice.stop(); }, [live.running]);
  useEffect(() => { p.repaint(); }, [pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const [low, high] = useMemo(() => {
    const [first, last] = small && !fit ? [21, 108] : keysOf(settings.piano); if (!model || settings.keyboardRange !== "fit") return [first, last];
    const m = model.notes.map((n) => n.midi), [a, b] = fitRange(Math.min(...m), Math.max(...m)); return [Math.max(first, a), Math.min(last, b)];
  }, [model, settings.keyboardRange, settings.piano, small, fit]);
  const [strip, room] = useRoom<HTMLDivElement>(), span = useMemo(() => {
    if (!HANDHELD || !model || !room) return null; const mine = model.notes.filter((n) => !played || (n.ms >= model.measures[played.from].ms && n.ms < (model.measures[played.to + 1]?.ms ?? Infinity))), notes = mine.length ? mine : model.notes;
const chords = new Map<number, number[]>(); for (const n of notes) chords.set(n.ms, [...(chords.get(n.ms) ?? []), n.midi]);
    return spanOf(notes.map((n) => n.midi), room, KEY.good, KEY.least, [21, 108], heldOf([...chords.values()]));
  }, [model, room, played]);
  const toggle = useCallback(() => { if (route.sight && (read || p.session.current?.running)) return; setPanel(false); setTurn(null); setPencil(false); setTarget(null); p.toggle(); }, [p, route.sight, read]), leave = useCallback(() => { p.reset(); back(); }, [p, back]);
  const counted = settings.countIn || Boolean(route.sight);
  useKeyStart(model !== null && mode === "tempo" && counted && !live.active && !result && !panel && !pencil && !(route.sight && read), () => { setTurn(null); void p.start(); });
  const draw = useCallback((on: boolean) => { setTarget(null); setPencil(on); if (on) { setPanel(false); if (p.session.current?.running) p.session.current.pause(); } }, [p]);
  const tempo = useCallback((d: number) => !route.sight && setSpeed((v) => Math.max(0.3, Math.min(1.5, Math.round((v + d) * 20) / 20))), [route.sight]);
  // The tempo that moved by itself is where the buttons carry on from.
  useEffect(() => { if (live.speed !== speed && adaptive && live.running) setSpeed(live.speed); }, [live.speed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (result || document.querySelector("dialog[open]")) return; const field = (e.target as HTMLElement).closest("input,select,textarea");
      if (e.code === "Space" && !field) { e.preventDefault(); if (!e.repeat) toggle(); }
      else if (e.key === "Escape") { if (panel) setPanel(false); else if (pencil) { if (target) setTarget(null); else draw(false); } else if (live.active) p.reset(); else leave(); }
      else if (e.key === "ArrowUp" && !field) { e.preventDefault(); tempo(0.05); } else if (e.key === "ArrowDown" && !field) { e.preventDefault(); tempo(-0.05); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [result, toggle, panel, live.active, p, leave, tempo, pencil, target, draw]);
  const pick = useCallback((from: number, to: number) => {
    const s = p.session.current; if (!s || !model || route.sight) return;
    if (pencil) { setTarget({ from, to }); return; }
    if (s.options.mode === "listen" && from === to) { const m = model.measures.find((x) => x.written === from); if (m) s.seek(m.ms); return; }
    if (s.running && s.options.mode === "tempo") return;
    setRange({ from, to }); if (to > from) setLoop(true);
  }, [p, model, route.sight, pencil]);
  useEffect(() => { sheet.current?.point(target && "note" in target ? target.note : null); }, [target, pages]);
  // Turning the help on or off half way through would mix two things that are told apart.
  const lone = useRef(alone); useEffect(() => { if (lone.current === alone) return; lone.current = alone; p.reset(); }, [alone, p]);
  const enter = useCallback((s: PathStep) => { setResult(null); setTurn(null); p.reset(); setStepId(s.id); setMode(s.mode); setHands(s.hands.filter((h) => !model || model.hands.includes(h)).length ? s.hands.filter((h) => !model || model.hands.includes(h)) : [...model!.hands]); setSpeed(s.speed); setRange(s.kind === "listen" || s.kind === "whole" || s.kind === "alone" ? null : { from: s.from, to: s.to }); setLoop(false); setAdaptive(false); setAlone(s.kind === "alone"); }, [p, model]);
  const apply = useCallback((s: Suggestion | "again") => {
    setResult(null); setTurn(null);
    if (s !== "again") {
      if (s.kind === "next") { go({ at: isStudy(id!) ? "technique" : "home" }); return; }
      if (s.speed !== undefined) setSpeed(s.speed);
      if (s.kind === "passage") { setRange({ from: s.from!, to: s.to! }); setLoop(true); }
      if (s.kind === "beat") { setMetronome(true); setAdaptive(false); }
      if (s.kind === "hand") setHands([s.hand!]);
      if (s.kind === "full") { setHands([...model!.hands]); setRange(null); setLoop(false); }
      if (s.kind === "faster" && mode === "wait") setMode("tempo");
    }
    setTimeout(() => void p.start(), 250);
  }, [go, model, mode, p, id]);
  if (!found) return <main className="page"><div className="empty"><h2>{t("Esta partitura ya no está", "This score is no longer here")}</h2><Button primary onClick={() => go({ at: "library" })}>{t("Ir a la biblioteca", "Go to the library")}</Button></div></main>;
  const title = titleOf(found.work, lang), follows = nextInOrder(found.version.id), after = route.lesson ? leave : follows ? () => { const s = startFor(profile, studyFound(follows)!.version, progress.recent.find((x) => x.piece === follows)?.result); stay({ at: "practice", version: follows, mode: s.mode, hands: s.hands, speed: s.speed }); } : undefined, nm = (m: number) => noteName(m, lang, settings.notes), next = p.session.current?.next ?? [], bpm = Math.round((model?.tempo[0]?.bpm ?? found.version.bpm) * live.speed), last = live.last, total = p.session.current?.judge?.expected.length ?? 0;
  const way = stepId === undefined ? null : pathState(found.version, log), at = way ? way.path.findIndex((s) => s.id === stepId) : -1, step = way?.path[at], done = new Set(way?.done).add("listen"), ahead = way?.path.slice(at + 1).find((s) => !done.has(s.id)), upNext = way && nextStep(way.path, done), wide = step && ["listen", "whole", "alone"].includes(step.kind);
  const away = Boolean(step && model && (mode !== step.mode || alone !== (step.kind === "alone") || (step.mode === "tempo" && speed < step.speed - 0.011) || (wide ? range !== null : range?.from !== step.from || range.to !== step.to) || (step.mode !== "listen" && model.hands.length > 1 && !step.hands.every((h) => hands.includes(h)))));
  const silent = Boolean(step && model && step.mode === "wait" && played && !model.notes.some((n) => n.m >= played.from && n.m <= played.to && step.hands.includes(n.hand)) && model.hands.length > 1);
  const hint = live.count > 0 ? "" : mode === "listen" ? (live.running ? t("Escucha y sigue la partitura con la vista.", "Listen and follow the score with your eyes.") : t("Pulsa para escuchar. Toca un compás para empezar desde ahí.", "Press play to listen. Click a bar to start from there."))
    : !live.active ? (mode === "wait" ? t("Pulsa empezar y toca la primera nota: la app te espera.", "Press start and play the first note: the app waits for you.") : counted ? t("Toca cualquier tecla o pulsa empezar: sonará un compás de entrada.", "Play any key or press start: you will hear one bar of count-in.") : t("Pulsa empezar y toca a tempo.", "Press start and play in time."))
    : alone && mode === "wait" ? (last?.state === "wrong" ? t("Esa no era", "Not that one") : t("Toca lo que sigue", "Play what comes next")) : last?.state === "wrong" && alone ? "" : last?.state === "wrong" ? `${t("Tocaste", "You played")} ${nm(last.midi)}${next.length ? `. ${t("Busca", "Look for")} ${next.map((n) => nm(n.midi)).join(" + ")}` : ""}`
    : mode === "wait" ? `${t("Toca", "Play")} ${next.map((n) => nm(n.midi)).join(" + ")}` : last?.state === "early" ? t("Un poco pronto", "A little early") : last?.state === "late" ? t("Un poco tarde", "A little late") : live.streak >= 8 ? t(`${live.streak} notas seguidas`, `${live.streak} notes in a row`) : last ? t("A tiempo", "In time") : "";
  const names = alone ? "none" : settings.showNames ? "all" : "c";
  const legend: [string, string][] = [["good", t("Bien", "Right")], ["off", t("A destiempo", "Off the beat")], ["missed", t("Se te pasó", "Missed")]];
  return (
    <div className={`practice view-${view} scroll-${settings.scroll}`} data-version={found.version.id} data-ready={model !== null} data-running={live.running} data-active={live.active} data-mode={mode} data-alone={alone} data-path={stepId} data-speed={live.speed} data-hit={live.hit} data-wrong={live.wrong} data-total={total} data-next={next.map((n) => n.midi).join(",")} data-bars={model?.writtenMeasures} data-fit={fit ? settings.piano : ""}>
      <header>
        <div className="pr-title"><div><h1>{title}</h1><p>{authorOf(found.work, lang)}{range ? ` · ${t("compases", "bars")} ${range.from + 1}–${range.to + 1}` : ""}{fit ? ` · ${t(`adaptada a ${settings.piano} teclas`, `fitted to ${settings.piano} keys`)}` : ""}</p></div></div>
        {!route.sight && <Segmented label={t("Modo", "Mode")} value={mode} onChange={(m) => { setTurn(null); setMode(m); }} options={[{ value: "listen", label: <><Ear size={16} />{t("Escuchar", "Listen")}</> }, { value: "wait", label: <><Hand size={16} />{t("Guiado", "Guided")}</>, title: t("Espera a que toques la nota correcta", "Waits until you play the right note") }, { value: "tempo", label: <><Timer size={16} />{t("A tempo", "In time")}</>, title: t("La música avanza y se evalúa el ritmo", "The music moves on and your rhythm is judged") }]} />}
        <div className="pr-right">{!alone && <Segmented small label={t("Vista", "View")} value={settings.view} onChange={(view) => setSettings({ view })} options={[{ value: "score", title: t("Partitura", "Score"), label: <><FileMusic size={16} /><span>{t("Partitura", "Score")}</span></> }, { value: "falling", title: t("Notas que caen", "Falling notes"), label: <><ArrowDownWideNarrow size={16} /><span>{t("Notas que caen", "Falling notes")}</span></> }, { value: "both", title: t("Ambas", "Both"), label: <><Rows2 size={16} /><span>{t("Ambas", "Both")}</span></> }]} />}{!route.sight && <Button className="finish" disabled={!live.active || mode === "listen"} onClick={() => { const r = p.finish(); if (r && r.hit + r.wrong === 0) notify(t("Aún no habías tocado nada", "You had not played anything yet")); }}><Flag size={16} /><span>{t("Terminar", "Finish")}</span></Button>}<Button icon className="leave" title={t("Salir", "Leave")} aria-label={t("Salir de la práctica", "Leave practice")} onClick={leave}><X size={20} /></Button></div>
      </header>
      {way && step && model && <PathStrip step={step} n={at + 1} of={way.path.length} away={away} silent={silent} onBack={() => enter(step)} onSkip={ahead ? () => enter(ahead) : undefined} onNext={ahead ? () => enter(ahead) : undefined} />}
      {route.sight && <div className="path-strip"><b>{t(`Fragmento ${route.sight.n} de 3`, `Passage ${route.sight.n} of 3`)}</b><p><strong>{t("Lectura a primera vista", "Sight-reading")}</strong><span>{t("Mírala con calma antes de empezar: el compás, la tonalidad y dónde van las manos. Solo hay un intento, y no te pares aunque falles.", "Look it over calmly before you start: the metre, the key and where your hands go. There is only one try, and keep going even if you slip.")}</span></p></div>}
      <div className="pr-stage" ref={pane}>
        {failed ? <div className="empty" role="alert"><h2>{t("No se pudo abrir la partitura", "The score could not be opened")}</h2><p>{failed}</p><Button primary onClick={leave}>{t("Volver", "Back")}</Button></div> : !model ? <p className="pr-loading muted" aria-live="polite">{t("Abriendo la partitura…", "Opening the score…")}</p> : <>
          {showScore && <ScoreView ref={sheet} pages={pages} zoom={zoom} model={model} selection={pencil ? (target && "from" in target ? target : null) : range} onSelect={pick} onReady={() => p.repaint()} notes={notes} onNote={pencil ? (note) => setTarget({ note }) : undefined} />}
          {showScore && !pencil && <div className="score-tools" role="group" aria-label={t("Cómo se ve la partitura", "How the score looks")}><Button icon aria-label={t("Más pequeña", "Smaller")} title={t("Más pequeña", "Smaller")} disabled={settings.scoreSize <= 25} onClick={() => size(-5)}><ZoomOut size={18} /></Button><Button icon aria-label={t("Más grande", "Larger")} title={t("Más grande", "Larger")} disabled={settings.scoreSize >= 90} onClick={() => size(5)}><ZoomIn size={18} /></Button><Button icon data-testid="one-line" aria-pressed={line} aria-label={t("En una sola línea que avanza", "On one line that moves along")} title={t("En una sola línea que avanza", "On one line that moves along")} onClick={() => setSettings({ scroll: line ? "vertical" : "horizontal" })}><MoveHorizontal size={18} /></Button></div>}
          {live.count > 0 && <strong className="count" aria-live="assertive">{countOf(model, played?.from ?? 0, live.count)}</strong>}
          {pencil ? <PencilBar piece={id!} model={model} target={target} onClear={() => setTarget(null)} onClose={() => draw(false)} /> : <p className={`pr-hint ${last?.state === "wrong" && live.active ? "bad" : ""}`} aria-live="polite">{turn && live.active && !last ? `${t("Vuelta anterior", "Last time round")}: ${points(turn.accuracy)} %` : hint}</p>}</>}
      </div>
      <div className="pr-controls" role="group" aria-label={t("Controles", "Controls")}>
        <div className="row"><button type="button" className="play" data-testid="play" disabled={!model || (Boolean(route.sight) && (read || live.running))} aria-label={live.running ? t("Pausa", "Pause") : t("Empezar", "Start")} onClick={toggle}>{live.running ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>{!route.sight && <Button icon aria-label={t("Volver al principio", "Back to the start")} disabled={!model} onClick={() => { setTurn(null); p.reset(); }}><RotateCcw size={18} /></Button>}{mode === "wait" && live.active && <Button icon aria-label={t("Saltar esta nota", "Skip this note")} onClick={() => p.skip()}><SkipForward size={18} /></Button>}</div>
        {model && model.hands.length > 1 && mode !== "listen" && !route.sight && <Segmented label={t("Manos", "Hands")} value={hands.join("")} onChange={(v) => setHands(v.split("") as HandName[])} options={[{ value: "L", label: t("Izquierda", "Left") }, { value: "RL", label: t("Ambas", "Both") }, { value: "R", label: t("Derecha", "Right") }]} />}
        <div className="tempo" role="group" aria-label="Tempo"><Button icon aria-label={t("Más lento", "Slower")} onClick={() => tempo(-0.05)} disabled={mode === "wait" || Boolean(route.sight)}><Minus size={17} /></Button><span title={adaptive && mode === "tempo" ? t("El tempo se adapta a cómo vas", "The tempo follows how you are doing") : undefined}><b>{mode === "wait" ? t("A tu ritmo", "Your pace") : `${Math.round(live.speed * 100)} %`}</b><small>{mode === "wait" ? "" : `${bpm} ${t("ppm", "bpm")}`}</small></span><Button icon aria-label={t("Más rápido", "Faster")} onClick={() => tempo(0.05)} disabled={mode === "wait" || Boolean(route.sight)}><Plus size={17} /></Button></div>
        <div className="row"><Button icon aria-pressed={metronome} aria-label={t("Metrónomo", "Metronome")} title={t("Metrónomo", "Metronome")} disabled={mode === "wait"} onClick={() => setMetronome(!metronome)}><Timer size={18} /></Button>{!route.sight && <><Button icon aria-pressed={loop} aria-label={t("Repetir", "Loop")} title={t("Repetir", "Loop")} onClick={() => setLoop(!loop)}><Repeat size={18} /></Button>
          {range && <span className="range-chip">{t("Compases", "Bars")} {range.from + 1}–{range.to + 1}<button type="button" aria-label={t("Quitar el fragmento", "Clear the passage")} onClick={() => { setRange(null); setLoop(false); }}><X size={15} /></button></span>}
          <Button icon aria-pressed={pencil} data-testid="pencil" aria-label={t("Anotar", "Annotate")} title={t("Anotar", "Annotate")} disabled={!model} onClick={() => draw(!pencil)}><Pencil size={18} /></Button><Button icon aria-expanded={panel} aria-label={t("Más opciones", "More options")} onClick={() => setPanel(!panel)}><SlidersHorizontal size={18} /></Button></>}</div>
        {mode !== "listen" && live.active ? <p className="pr-score" aria-label={t("Marcador", "Score so far")}><b>{live.hit}</b>/{total}{live.wrong > 0 && <em>{live.wrong} {live.wrong === 1 ? t("error", "slip") : t("errores", "slips")}</em>}</p> : <ul className="legend">{legend.map(([c, n]) => <li key={c}><i className={c} />{n}</li>)}</ul>}
        {panel && <div className="pr-panel card">
          <h2>{t("Fragmento", "Passage")}</h2><div className="row">{(["from", "to"] as const).map((k) => <label className="field" key={k}><span>{k === "from" ? t("Desde el compás", "From bar") : t("Hasta el compás", "To bar")}</span><input type="number" min={1} max={model?.writtenMeasures ?? 1} value={(range?.[k] ?? (k === "from" ? 0 : (model?.writtenMeasures ?? 1) - 1)) + 1} onChange={(e) => { const v = Math.max(0, Math.min((model?.writtenMeasures ?? 1) - 1, Number(e.target.value) - 1)), r = range ?? { from: 0, to: (model?.writtenMeasures ?? 1) - 1 }; if (Number.isFinite(v) && e.target.value) setRange(k === "from" ? { from: v, to: Math.max(v, r.to) } : { from: Math.min(v, r.from), to: v }); }} /></label>)}</div>
          {notes.some((n) => n.kind === "passage" || n.kind === "hard") && <div className="saved-passages">{notes.filter((n) => n.kind === "passage" || n.kind === "hard").map((n) => <button type="button" key={n.id} aria-pressed={range?.from === n.from && range.to === n.to} onClick={() => { setRange({ from: n.from, to: n.to }); setLoop(true); setPanel(false); sheet.current?.reveal(n.from); }}>{n.kind === "hard" ? <TriangleAlert size={14} /> : <Bookmark size={14} />}{n.text || barsText(n, t)}</button>)}</div>}
          {mode !== "listen" && <Switch id="alone" label={t("Sin ayudas", "Without help")} hint={t("Ni teclas encendidas, ni dedos, ni acompañamiento: solo la partitura.", "No keys lit, no fingers, no accompaniment: just the score.")} checked={alone} onChange={setAlone} />}
          {!alone && <Switch label={t("La app toca la otra mano", "The app plays the other hand")} checked={accompany} onChange={setAccompany} />}<Switch label={t("Tempo que se adapta", "Tempo that adapts")} hint={t("Baja si te atascas y sube cuando vas seguro.", "It eases off when you struggle and picks up when you are sure.")} checked={adaptive} onChange={setAdaptive} />
          {(isStudy(found.version.id) || route.lesson) && <AutoSwitch hint />}
          <Switch label={t("Compás de entrada", "Count-in")} checked={settings.countIn} onChange={(countIn) => setSettings({ countIn })} /><Switch label={t("Nombres en las teclas", "Names on the keys")} checked={settings.showNames} onChange={(showNames) => setSettings({ showNames })} />
          {!HANDHELD && <Switch label={settings.piano && settings.piano !== 88 ? t(`Las ${settings.piano} teclas`, `All ${settings.piano} keys`) : t("Las 88 teclas", "All 88 keys")} hint={t("Si no, solo la zona que usa la pieza.", "Otherwise, only the part the piece uses.")} checked={settings.keyboardRange === "full"} onChange={(v) => setSettings({ keyboardRange: v ? "full" : "fit" })} />}
          {small && settings.piano !== 88 && <Switch id="fit" label={t("Adaptar a mi teclado", "Fit to my keyboard")} hint={t("Las notas que no tienes pasan a otra octava.", "The notes you do not have move to another octave.")} checked={fit !== null} onChange={(on) => setSettings({ asWritten: on ? settings.asWritten.filter((x) => x !== id) : [...settings.asWritten, id!] })} />}
          <Segmented small label={t("Dedos", "Fingers")} value={settings.fingers} onChange={(fingers) => setSettings({ fingers })} options={[{ value: "off", label: t("Sin dedos", "No fingers") }, { value: "keys", label: t("En las teclas", "On the keys") }, { value: "score", label: t("Y en la partitura", "On the score too") }]} /><p className="muted small">{t("Los dedos impresos se respetan; el resto es una sugerencia calculada para una mano media.", "Printed fingers are kept; the rest is a suggestion worked out for an average hand.")}</p>
          <h2><Volume2 size={16} />{t("Volumen", "Volume")}</h2>{([["performance", t("Lo que tocas", "What you play")], ["accompaniment", t("Acompañamiento", "Accompaniment")], ["metronome", t("Metrónomo", "Metronome")]] as const).map(([k, n]) => <Slider key={k} label={n} value={Math.round(settings.volumes[k] * 100)} onChange={(v) => setSettings({ volumes: { ...settings.volumes, [k]: v / 100 } })} format={(v) => `${v} %`} />)}
          <h2>{t("Partitura", "Score")}</h2><Segmented small label={t("Desplazamiento", "Scrolling")} value={settings.scroll} onChange={(scroll) => setSettings({ scroll })} options={[{ value: "vertical", label: t("Vertical", "Vertical") }, { value: "horizontal", label: t("Horizontal continuo", "Continuous horizontal") }]} /><p className="muted small">{t("La partitura avanza sola con la música: línea a línea hacia abajo, o en una sola línea hacia la derecha.", "The score moves by itself with the music: line by line down the page, or on a single line to the right.")}</p>
          <h2>{t("Tamaño de la partitura", "Score size")}</h2><div className="row"><Button icon aria-label={t("Más pequeña", "Smaller")} onClick={() => size(-5)}><ZoomOut size={18} /></Button><Button icon aria-label={t("Más grande", "Larger")} onClick={() => size(5)}><ZoomIn size={18} /></Button></div>
        </div>}
      </div>
      <div className="pr-keys" ref={strip}>{span ? <KeyWindow span={span}>{showFall && model && <FallingNotes ref={falling} model={model} low={span.low} high={span.high} />}<Keyboard ref={board} low={span.low} high={span.high} names={names} style={settings.notes} /></KeyWindow> : <>{showFall && model && <FallingNotes ref={falling} model={model} low={low} high={high} />}<Keyboard ref={board} low={low} high={high} height={showFall && !showScore ? 132 : 146} names={names} style={settings.notes} /></>}
        {!midi.input && !ear && !live.active && mode !== "listen" && <p className="no-piano">{HANDHELD ? t("Sin piano conectado. Puedes tocar en la pantalla.", "No piano connected. You can play on the screen.") : t("Sin piano conectado. Puedes tocar con el ratón o con las letras A a Ñ del ordenador; Z y X cambian de octava.", "No piano connected. You can play with the mouse or the computer keys A to L; Z and X change octave.")} <button type="button" className="link" onClick={() => go({ at: "settings", tab: "piano" })}>{t("Conectar piano o micrófono", "Connect a piano or microphone")}</button></p>}</div>
      {result && model && <Result exam={route.sight !== undefined} path={step && { passed: meets(step, attemptOf(result), found.version.hands), need: step.need, beat: step.beat, next: upNext ?? undefined, onNext: () => (upNext ? enter(upNext) : leave()) }} onNext={step ? (settings.autoNext && upNext && meets(step, attemptOf(result), found.version.hands) ? () => enter(upNext) : undefined) : settings.autoNext && !route.sight && (route.lesson || result.whole) && result.hit === result.total && result.wrong === 0 && inTime(result, RHYTHM_TO_PASS) ? after : undefined} result={result} piece={id!} model={model} title={title} before={progress.recent.filter((s) => s.piece === id).map((s) => s.result)} best={progress.pieces.find((x) => x.piece === id)?.best ?? 0} onPick={apply} onStudy={info.platform === "web" || !settings.ai.wanted ? undefined : (bars) => { setResult(null); go({ at: "composer", preset: { kind: "study", idea: `${t("Los pasajes difíciles de", "The hard passages of")} «${title}»`, level: Math.max(1, Math.min(10, found.version.level)), hands: hands.length > 1 ? "both" : hands[0], seconds: 30, passage: passageOf(model, bars) } }); }} onClose={() => { setResult(null); p.wipe(); }} onLeave={() => { setResult(null); leave(); }} />}
    </div>
  );
}
/** Counts one, two, three… up to the beats of the bar that comes next. */
function countOf(model: ScoreModel, from: number, left: number) { const m = model.measures[from], n = countBeats(m.beats, m.unit).count; return (((n - left) % n) + n) % n + 1; }
