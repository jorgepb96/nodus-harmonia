/** The score alone, full screen, as on a music stand: it says nothing while it is played, and everything at the end. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Crosshair, Expand, Pause, Play, RotateCcw, Shrink, SlidersHorizontal, Square, TriangleAlert, X, ZoomIn, ZoomOut } from "lucide-react";
import type { PerformanceFacts } from "../../shared/performances";
import { keys, synth } from "../audio";
import { titleOf, authorOf } from "../components/Cover";
import { useHearing } from "../components/Performances";
import { drawing } from "../components/ScoreView";
import { useMidi } from "../components/Shell";
import { Button, Segmented, Stars, Switch } from "../components/ui";
import { HANDHELD } from "../device";
import { fitsIn, rangeFor } from "../engine/fit";
import { Follower, readPerformance, type Reading } from "../engine/follow";
import type { ScoreModel } from "../engine/model";
import { drawPencil } from "../engine/pencil";
import type { NoteState, PracticeResult } from "../engine/practice";
import { countBeats } from "../engine/player";
import { Engraver, pageOptions } from "../engine/score";
import { Sheet } from "../engine/sheet";
import { Recorder } from "../engine/take";
import { useLanguage, useT } from "../i18n";
import { listen, readScore } from "../listen";
import { useMic } from "../mic";
import { points } from "../music/theory";
import { useKeyStart, usePractice } from "../practice";
import { useApp, type Route } from "../state";

type Kind = "tempo" | "free";
interface Slip { bar: number; missed: number; extra: number; off: number }
interface Report { notes: number[]; accuracy: number; slips: Slip[]; result?: PracticeResult; free?: Reading }
/** A pause longer than this in a performance is somebody looking for their glasses. */
const LONGEST_REST = 8000, QUIET = 4500;
const local = (k: string) => { try { return localStorage.getItem(`harmonia.stage.${k}`); } catch { return null; } }, keep = (k: string, v: string) => { try { localStorage.setItem(`harmonia.stage.${k}`, v); } catch { /* only a memory */ } };

export function Stage({ route }: { route: Extract<Route, { at: "stage" }> }) {
  const { shelf, settings, progress, setProgress, go, back, stay, notify, active } = useApp(), t = useT(), lang = useLanguage(), midi = useMidi(), mic = useMic().on, found = shelf.byVersion.get(route.version), id = found?.version.id;
  const [kind, setKind] = useState<Kind>(route.kind ?? (local("kind") === "free" ? "free" : "tempo")), [phase, setPhase] = useState<"ready" | "playing" | "done">("ready"), [speed, setSpeed] = useState(1), [auto, setAuto] = useState(local("auto") !== "0"), [size, setSize] = useState(() => Number(local("size")) || Math.min(settings.scoreSize, HANDHELD ? 38 : 60)), [options, setOptions] = useState(false);
  const [model, setModel] = useState<ScoreModel | null>(null), [pages, setPages] = useState<string[]>([]), [failed, setFailed] = useState(""), [first, setFirst] = useState(0), [wide, setWide] = useState(false), [report, setReport] = useState<Report | null>(null), [bar, setBar] = useState<number | null>(null), [folded, setFolded] = useState(false), [full, setFull] = useState(false);
  const top = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), sheet = useRef<Sheet | null>(null), engraver = useRef<Engraver | null>(null), laid = useRef(""), blind = useRef<Sheet | null>(null), board = useRef(null), hear = useHearing();
  const small = Boolean(found && settings.piano && !fitsIn(found.version, settings.piano)), fit = id && small ? rangeFor(settings, id) : null, notes = useMemo(() => progress.notes.filter((n) => n.piece === id), [progress.notes, id]);
  const now = useRef({ kind, phase, auto, first, wide, pages, model, notes }); now.current = { kind, phase, auto, first, wide, pages, model, notes };
  /** All of it fits on one page: there is nothing to put beside it. */
  const solo = useRef(false);
  const layout = useCallback(() => { const a = area.current!, w = a.clientWidth, h = a.clientHeight, two = !solo.current && w >= 1000 && w > h * 1.25; return { two, o: pageOptions(two ? Math.floor((w - 28) / 2) : w, h, size) }; }, [size]);
  useEffect(() => { listen.close(); }, []);
  useEffect(() => {
    if (!id) return; let on = true; setModel(null); setPages([]); setFailed(""); setFirst(0); setReport(null); setPhase("ready"); solo.current = false; const e = new Engraver(), { two, o } = layout(); engraver.current = e; laid.current = JSON.stringify(o); setWide(two);
    readScore({ id }).then((d) => e.load(d, o, false, fit, now.current.notes)).then((r) => { if (!on) return; if (!r.model.notes.length) throw new Error("empty"); if (two && r.pages.length === 1) solo.current = true; setPages(r.pages); setModel(r.model); }).catch((x: Error) => { if (on) setFailed(x.message); });
    return () => { on = false; engraver.current = null; e.close(); };
  }, [id, fit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!model || !area.current) return; let timer: ReturnType<typeof setTimeout>;
    const again = () => { const e = engraver.current; if (!e || !area.current) return; const { two, o } = layout(), k = JSON.stringify(o); if (k === laid.current) return; laid.current = k; void e.layout(o).then((r) => { if (laid.current !== k) return; setWide(two); setPages(r.pages); setFirst((f) => Math.min(f, r.pages.length - 1)); }).catch((x: Error) => { if (engraver.current === e) notify(x.message, true); }); };
    again(); const w = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(again, 160); }); w.observe(area.current); return () => { clearTimeout(timer); w.disconnect(); };
  }, [model, layout, notify]);
  const states = useRef<Map<{ id: string }, NoteState>>(new Map());
  const paint = useCallback(() => { const s = sheet.current; if (!s) return; s.clear(); for (const [n, x] of states.current) if (x === "missed" || x === "early" || x === "late") s.mark(n.id, x); }, []);
  useEffect(() => {
    const el = root.current; if (!el || !model || !pages.length) return;
    el.replaceChildren(...pages.map((p, i) => { const d = document.createElement("div"); d.className = "stage-page"; d.dataset.page = String(i); d.append(drawing(p)); return d; }));
    sheet.current = new Sheet(el, scroller.current!, model); sheet.current.hideCursor(); drawPencil(el, model, now.current.notes); paint();
  }, [pages, model, paint]);
  /** Which page each bar is on, in the order they are played. */
  const pageOf = useMemo(() => (model ? model.measures.map((m) => Math.max(0, pages.findIndex((p) => p.includes(`id="${m.id}"`)))) : []), [model, pages]), where = useRef(pageOf); where.current = pageOf;
  // In a spread, the page that comes next takes the place of the one that has been played: nothing changes under the eyes.
  const seen = useMemo(() => { const n = pages.length, f = Math.min(first, Math.max(0, n - 1)); if (!wide || n < 2) return [f]; const other = f + 1 < n ? f + 1 : f - 1; return f % 2 ? [other, f] : [f, other]; }, [first, wide, pages.length]);
  useEffect(() => { for (const d of root.current?.querySelectorAll<HTMLElement>(".stage-page") ?? []) { const i = seen.indexOf(Number(d.dataset.page)); d.classList.toggle("on", i >= 0); d.style.left = wide && seen.length > 1 ? `calc(${i === 1 ? "50% + 14px" : "0px"})` : ""; } sheet.current?.forget(); sheet.current?.select(bar, bar); }, [seen, wide, pages, model, bar]);
  const aim = useRef(-1), turn = useCallback((d: number) => { setFirst((f) => { const n = now.current.pages.length, step = now.current.wide ? 2 : 1, base = now.current.wide ? f - (f % 2) : f; return Math.max(0, Math.min(n - 1, base + d * step)); }); }, []);
  /** Goes where the music goes, but only when that changes: whoever turns the page by hand is left alone. */
  const follow = useCallback((m: number) => { const p = where.current[m]; if (p === undefined || p === aim.current) return; aim.current = p; if (now.current.auto) setFirst(p); }, []);

  const finishWith = useCallback((r: Report, marks: Map<{ id: string }, NoteState>, facts: PerformanceFacts) => {
    states.current = marks; setReport(r); setPhase("done"); setFolded(false); setBar(null); setFirst(0); paint();
    void window.harmonia.call("performanceAdd", { piece: id!, kind: now.current.kind === "free" ? "free" : "stage", notes: r.notes, facts }).catch((e: Error) => notify(e.message, true));
  }, [id, notify, paint]);
  const judge = useRef<ReadonlyMap<{ id: string }, NoteState>>(new Map());
  const p = usePractice(kind === "tempo" ? model : null, { mode: "tempo", hands: ["R", "L"], speed, range: null, loop: false, metronome: false, accompany: false, adaptive: false, countIn: true }, { sheet: blind, board, dark: true }, {
    onJudge() { judge.current = p.session.current?.judge?.states ?? judge.current; },
    onPass(got, _last, played) {
      const r: PracticeResult = { ...got, alone: true }; if (!r.total || r.hit + r.wrong === 0) { setPhase("ready"); notify(t("Aún no habías tocado nada", "You had not played anything yet")); return; }
      void window.harmonia.call("sessionAdd", { piece: id!, result: r, notes: r.whole && played.length ? played : undefined }).then(setProgress).catch((e: Error) => notify(e.message, true));
      const marks = new Map(judge.current); for (const [n, s] of marks) if (s === "pending") marks.delete(n);
      const slips = new Map<number, Slip>(); for (const b of r.bars) { const s = slips.get(b.written) ?? { bar: b.written, missed: 0, extra: 0, off: 0 }; s.missed += b.total - b.hit; s.extra += b.wrong; s.off += b.off ?? 0; slips.set(b.written, s); }
      finishWith({ notes: played, accuracy: r.accuracy, slips: [...slips.values()].filter((s) => s.missed || s.extra || s.off), result: r }, marks, { seconds: r.seconds, notes: played.length / 4, accuracy: r.accuracy, bpm: Math.round((model?.tempo[0]?.bpm ?? 100) * r.speed) });
    },
  });
  const free = useRef<{ rec: Recorder; f: Follower; last: number; down: Set<number>; begun: boolean } | null>(null);
  const endFree = useCallback(() => {
    const x = free.current, m = now.current.model; free.current = null; keys.expect([]); if (!x || !m) return; const played = x.rec.end(performance.now(), LONGEST_REST);
    if (!played.length) { setPhase("ready"); notify(t("Aún no habías tocado nada", "You had not played anything yet")); return; }
    const r = readPerformance(m, m.hands, played), slips = new Map<number, Slip>(); for (const b of r.bars) { const s = slips.get(b.written) ?? { bar: b.written, missed: 0, extra: 0, off: 0 }; s.missed += b.total - b.hit; s.extra += b.wrong; slips.set(b.written, s); }
    finishWith({ notes: played, accuracy: r.accuracy, slips: [...slips.values()].filter((s) => s.missed || s.extra), free: r }, r.states, { seconds: r.seconds, notes: played.length / 4, accuracy: r.accuracy, ...(r.bpm ? { bpm: r.bpm } : {}) });
  }, [finishWith, notify, t]);
  useEffect(() => {
    if (phase !== "playing" || kind !== "free" || !model) return;
    const x = free.current = { rec: new Recorder(), f: new Follower(model), last: performance.now(), down: new Set<number>(), begun: false as boolean }; let raf = 0;
    const off = keys.on((e) => { if (free.current !== x) return; active(); x.last = performance.now(); if (e.type === "off") { x.down.delete(e.midi); x.rec.off(e.time, e.midi); return; } x.down.add(e.midi); x.begun = true; x.rec.on(e.time, e.midi, e.vel); x.f.on(e.midi); });
    const offPedal = keys.onPedal((down, time) => x.rec.pedal(time, down));
    const loop = () => {
      raf = requestAnimationFrame(loop); if (free.current !== x) return; const s = x.f.steps, i = x.f.at, here = s[i]; if (!here) return;
      if (mic) keys.expect(here.notes.concat(s[i + 1]?.notes ?? []).map((n) => n.midi), (s[i + 2]?.notes ?? []).map((n) => n.midi));
      if (x.begun) { let j = i; while (s[j + 1] && s[j + 1].q <= here.q + 1) j++; follow(s[j].m); }
      // The last chord has been left to die away.
      if (x.begun && i >= s.length - 1 && !x.down.size && performance.now() - x.last > QUIET) endFree();
    };
    raf = requestAnimationFrame(loop); return () => { cancelAnimationFrame(raf); off(); offPedal(); keys.expect([]); free.current = null; };
  }, [phase, kind, model, mic, active, follow, endFree]);
  useEffect(() => {
    if (phase !== "playing" || kind !== "tempo" || !model) return; let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); const s = p.session.current; if (!s?.running || s.player.countdown) return; judge.current = s.judge?.states ?? judge.current; const at = s.position + 700 * s.options.speed; let m = 0; while (model.measures[m + 1] && model.measures[m + 1].ms <= at) m++; follow(m); };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [phase, kind, model, p.session, follow]);
  const start = useCallback(async () => { if (!model || phase === "playing") return; hear.stop(); setOptions(false); setReport(null); setBar(null); states.current = new Map(); paint(); aim.current = -1; setFirst(0); judge.current = new Map(); keep("kind", kind); await synth.resume(); setPhase("playing"); if (kind === "tempo") void p.start(); }, [model, phase, kind, p, hear, paint]);
  useKeyStart(phase === "ready" && kind === "tempo" && model !== null && !options, () => void start());
  const stop = useCallback(() => { if (kind === "free") endFree(); else if (!p.finish()) setPhase("ready"); }, [kind, p, endFree]);
  const leave = useCallback(() => { p.reset(); free.current = null; back(); }, [p, back]);
  const spread = useCallback((on: boolean) => { if (HANDHELD) return; if (on) void top.current?.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }, []);
  useEffect(() => { const f = () => setFull(document.fullscreenElement !== null); document.addEventListener("fullscreenchange", f); spread(true); return () => { document.removeEventListener("fullscreenchange", f); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }; }, [spread]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || (e.target as HTMLElement).closest("input,select,textarea")) return;
      if (/^(ArrowRight|ArrowDown|PageDown)$/.test(e.key)) { e.preventDefault(); turn(1); } else if (/^(ArrowLeft|ArrowUp|PageUp)$/.test(e.key)) { e.preventDefault(); turn(-1); }
      else if (e.code === "Space") { e.preventDefault(); if (e.repeat) return; if (phase === "playing") turn(1); else void start(); }
      else if (e.key === "Escape") { if (phase === "playing") stop(); else if (options) setOptions(false); else leave(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [phase, options, start, stop, leave, turn]);
  if (!found) return <main className="page"><div className="empty"><h2>{t("Esta partitura ya no está", "This score is no longer here")}</h2><Button primary onClick={() => go({ at: "library" })}>{t("Ir a la biblioteca", "Go to the library")}</Button></div></main>;
  const title = titleOf(found.work, lang), count = p.live.count, n = pages.length, shownPages = seen.map((x) => x + 1).sort((a, b) => a - b).join("–"), playing = phase === "playing", begin = model?.measures[0], beats = begin ? countBeats(begin.beats, begin.unit).count : 4;
  const show = (b: number) => { setBar(b === bar ? null : b); const m = model?.measures.findIndex((x) => x.written === b) ?? -1; if (m >= 0 && pageOf[m] !== undefined && !seen.includes(pageOf[m])) setFirst(pageOf[m]); };
  const work = (b: number) => { const last = (model?.writtenMeasures ?? 1) - 1; go({ at: "practice", version: found.version.id, mode: "wait", from: Math.max(0, b - 1), to: Math.min(last, b + 1), loop: true }); };
  const hard = (b: number) => void window.harmonia.call("noteSave", { piece: found.version.id, kind: "hard", from: b, to: b }).then((x) => { setProgress(x.progress); if (root.current && model) drawPencil(root.current, model, x.progress.notes.filter((y) => y.piece === id)); notify(t("Compás marcado como difícil", "Bar marked as hard")); }).catch((e: Error) => notify(e.message, true));
  return (
    <div className="stage" ref={top} data-ready={model !== null && n > 0} data-phase={phase} data-kind={kind} data-pages={n} data-page={first} data-wide={wide} data-version={found.version.id}>
      <header><Button icon className="leave" aria-label={playing ? t("Terminar", "Finish") : t("Salir", "Leave")} title={playing ? t("Terminar", "Finish") : t("Salir", "Leave")} data-testid="stage-stop" onClick={playing ? stop : leave}>{playing ? <Square size={15} fill="currentColor" /> : <X size={20} />}</Button>
        <p><b>{title}</b><span>{authorOf(found.work, lang)}</span></p><span className="stage-page-n" aria-label={t(`Página ${shownPages} de ${n}`, `Page ${shownPages} of ${n}`)}>{n > 0 && `${shownPages} / ${n}`}</span>{!HANDHELD && !playing && <Button icon aria-label={full ? t("Salir de pantalla completa", "Leave full screen") : t("Pantalla completa", "Full screen")} title={full ? t("Salir de pantalla completa", "Leave full screen") : t("Pantalla completa", "Full screen")} onClick={() => spread(!full)}>{full ? <Shrink size={18} /> : <Expand size={18} />}</Button>}</header>
      <div className="stage-area" ref={scroller}><div className="stage-pages" ref={area}><div className="sheet" ref={root} /></div>
        {failed ? <div className="empty" role="alert"><h2>{t("No se pudo abrir la partitura", "The score could not be opened")}</h2><p>{failed}</p></div> : !n && <p className="pr-loading muted" aria-live="polite">{t("Abriendo la partitura…", "Opening the score…")}</p>}
        {n > 1 && !options && <><button type="button" className="stage-turn prev" disabled={Math.min(...seen) === 0} aria-label={t("Página anterior", "Previous page")} onClick={() => turn(-1)}><ChevronLeft size={26} /></button><button type="button" className="stage-turn next" disabled={Math.max(...seen) >= n - 1} aria-label={t("Página siguiente", "Next page")} onClick={() => turn(1)}><ChevronRight size={26} /></button></>}
        {count > 0 && <strong className="count" aria-live="assertive">{((beats - count) % beats + beats) % beats + 1}</strong>}</div>
      {phase === "ready" && model && <section className="stage-bar" aria-label={t("Antes de tocar", "Before you play")}>
        {options && <div className="stage-options card"><Switch label={t("Pasar la página sola", "Turn the page by itself")} hint={t("Con dos páginas a la vista, la siguiente ocupa el sitio de la que ya has tocado.", "With two pages in view, the next one takes the place of the one you have played.")} checked={auto} onChange={(v) => { setAuto(v); keep("auto", v ? "1" : "0"); }} />
          <div className="row"><span>{t("Tamaño de la partitura", "Score size")}</span><Button icon aria-label={t("Más pequeña", "Smaller")} disabled={size <= 25} onClick={() => { const v = Math.max(25, size - 5); setSize(v); keep("size", String(v)); }}><ZoomOut size={18} /></Button><Button icon aria-label={t("Más grande", "Larger")} disabled={size >= 90} onClick={() => { const v = Math.min(90, size + 5); setSize(v); keep("size", String(v)); }}><ZoomIn size={18} /></Button></div>
          {kind === "tempo" && <div className="row"><span>Tempo</span><Button icon aria-label={t("Más lento", "Slower")} disabled={speed <= 0.5} onClick={() => setSpeed(Math.round((speed - 0.05) * 20) / 20)}><ChevronDown size={18} /></Button><b>{Math.round(speed * 100)} %</b><Button icon aria-label={t("Más rápido", "Faster")} disabled={speed >= 1.3} onClick={() => setSpeed(Math.round((speed + 0.05) * 20) / 20)}><ChevronUp size={18} /></Button></div>}
          <p className="muted small">{HANDHELD ? t("Toca los bordes para pasar la página. Un pedal Bluetooth para partituras también vale.", "Touch the edges to turn the page. A Bluetooth page-turning pedal works too.") : t("Pasa la página con las flechas, la barra espaciadora o un pedal para partituras.", "Turn the page with the arrows, the space bar or a page-turning pedal.")}</p></div>}
        <Segmented label={t("Cómo tocarla", "How to play it")} value={kind} onChange={(k) => { setKind(k); stay({ ...route, kind: k }); }} options={[{ value: "tempo", label: t("A tempo", "In time") }, { value: "free", label: t("Libre", "Free") }]} />
        <p>{!midi.input && !mic ? t("Conecta un piano o activa el micrófono para que la app pueda oírte.", "Connect a piano or switch the microphone on so that the app can hear you.") : kind === "tempo" ? t("Toca cualquier tecla: un compás de entrada y a tocar. Los errores, al final.", "Play any key: one bar of count-in and off you go. Mistakes, at the end.") : t("Con tu tempo y tu rubato. Nada te corrige, y luego puedes escucharte.", "Your own tempo and rubato. Nothing corrects you, and you can hear yourself afterwards.")}</p>
        <div className="row"><Button icon aria-expanded={options} aria-label={t("Más opciones", "More options")} onClick={() => setOptions(!options)}><SlidersHorizontal size={18} /></Button><Button primary className="big" data-testid="stage-start" onClick={() => void start()}><Play size={17} fill="currentColor" />{t("Empezar", "Start")}</Button></div></section>}
      {phase === "done" && report && <section className={`stage-report ${folded ? "folded" : ""}`} data-testid="stage-report" data-accuracy={report.accuracy} data-missed={report.free?.missed ?? report.result?.missed} data-extra={report.free?.wrong ?? report.result?.wrong} aria-live="polite">
        <button type="button" className="stage-fold" aria-expanded={!folded} aria-label={folded ? t("Mostrar el resumen", "Show the summary") : t("Ocultar el resumen", "Hide the summary")} onClick={() => setFolded(!folded)}>{folded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}<b>{points(report.accuracy)} %</b><span>{t("de las notas", "of the notes")}</span>{report.result && <Stars n={report.result.stars} />}</button>
        {!folded && <><dl className="stage-facts">
          {report.result && <div><dt>{t("Ritmo", "Rhythm")}</dt><dd>{report.result.rhythm === null ? "–" : `${points(report.result.rhythm)} %`}</dd></div>}
          {report.free?.bpm && <div><dt>Tempo</dt><dd>♩ = {report.free.bpm}{report.free.sway !== null && <small> ± {report.free.sway} %</small>}</dd></div>}
          {report.free && report.free.loud > 0 && <div><dt>{t("Intensidad", "Dynamics")}</dt><dd>{report.free.soft}–{report.free.loud}<small> / 127</small></dd></div>}
          {report.free && report.free.again > 0 && <div><dt>{t("Vueltas atrás", "Going back")}</dt><dd>{report.free.again}</dd></div>}
          {report.free && report.free.stops.length > 0 && <div><dt>{t("Paradas", "Stops")}</dt><dd><small>{t("compases", "bars")} </small>{report.free.stops.slice(0, 5).map((x) => x + 1).join(", ")}</dd></div>}</dl>
          {report.free && <Curve bars={report.free.bars} written={found.version.bpm} />}
          {report.slips.length ? <><p className="muted small">{report.result ? t("En rojo, las notas que faltaron; en ámbar, las que llegaron a destiempo. Toca un compás para verlo.", "In red, the notes that were missing; in amber, those off the beat. Touch a bar to see it.") : t("En rojo, las notas que faltaron. Toca un compás para verlo.", "In red, the notes that were missing. Touch a bar to see it.")}</p>
            <div className="stage-slips">{report.slips.slice(0, 40).map((s) => <button type="button" key={s.bar} aria-pressed={bar === s.bar} data-slip={s.bar} className={s.missed || s.extra ? "" : "soft"} title={[s.missed ? t(`${s.missed} sin tocar`, `${s.missed} not played`) : "", s.extra ? t(`${s.extra} de más`, `${s.extra} extra`) : "", s.off ? t(`${s.off} a destiempo`, `${s.off} off the beat`) : ""].filter(Boolean).join(" · ")} onClick={() => show(s.bar)}>{s.bar + 1}</button>)}</div>
            {bar !== null && (() => { const s = report.slips.find((x) => x.bar === bar); return s && <div className="stage-slip"><p>{t(`Compás ${bar + 1}`, `Bar ${bar + 1}`)}: {[s.missed ? t(`${s.missed} sin tocar`, `${s.missed} not played`) : "", s.extra ? t(`${s.extra} de más`, `${s.extra} extra`) : "", s.off ? t(`${s.off} a destiempo`, `${s.off} off the beat`) : ""].filter(Boolean).join(" · ")}</p><div className="row"><Button onClick={() => work(bar)}><Crosshair size={16} />{t("Practicarlo", "Practise it")}</Button><Button onClick={() => hard(bar)}><TriangleAlert size={16} />{t("Marcar como difícil", "Mark as hard")}</Button></div></div>; })()}</> : <p className="good">{t("Ni una nota fuera de su sitio.", "Not one note out of place.")}</p>}
          <div className="row end"><Button aria-pressed={hear.on === "now"} data-testid="stage-hear" onClick={() => (hear.on ? hear.stop() : void hear.play("now", report.notes))}>{hear.on ? <Pause size={16} /> : <Play size={16} />}{hear.on ? t("Parar", "Stop") : t("Escucharte", "Hear yourself")}</Button><Button onClick={leave}>{t("Salir", "Leave")}</Button><Button primary data-testid="stage-again" onClick={() => { setReport(null); setBar(null); states.current = new Map(); paint(); setFirst(0); setPhase("ready"); }}><RotateCcw size={16} />{t("Otra vez", "Again")}</Button></div>
          <p className="muted small">{t("Guardada en la ficha de la pieza, para volver a escucharla.", "Kept on the page of the piece, to hear it again.")}</p></>}</section>}
    </div>
  );
}
/** How the tempo moved from bar to bar. Not a mark: something to look at while listening. */
function Curve({ bars, written }: { bars: Reading["bars"]; written: number }) {
  const t = useT(), l = bars.flatMap((b, i) => (b.bpm ? [{ i, v: b.bpm, w: b.written }] : [])); if (l.length < 4) return null;
  const W = 520, H = 84, lo = Math.min(...l.map((x) => x.v), written) * 0.95, hi = Math.max(...l.map((x) => x.v), written) * 1.05, x = (i: number) => 4 + ((W - 8) * i) / Math.max(1, bars.length - 1), y = (v: number) => H - 6 - ((H - 12) * (v - lo)) / Math.max(1, hi - lo);
  return <figure className="stage-curve"><figcaption>{t("Tu tempo, compás a compás", "Your tempo, bar by bar")}</figcaption><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t("Tu tempo, compás a compás", "Your tempo, bar by bar")}: ${l.map((b) => `${b.w + 1}: ${b.v}`).join(", ")}`} preserveAspectRatio="none"><path className="grid" d={`M0 ${y(written)}H${W}`} /><path className="line" d={"M" + l.map((b) => `${x(b.i).toFixed(1)} ${y(b.v).toFixed(1)}`).join("L")} /></svg></figure>;
}
