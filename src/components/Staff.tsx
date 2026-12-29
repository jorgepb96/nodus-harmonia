import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { drawing, ScoreView } from "./ScoreView";
import { Engraver, layoutOptions } from "../engine/score";
import { rangeFor } from "../engine/fit";
import type { ScoreModel } from "../engine/model";
import type { PracticeResult } from "../engine/practice";
import type { Sheet } from "../engine/sheet";
import { HANDHELD } from "../device";
import { parse, toMusicXml, toSound, type Example } from "../music/notation";
import { studyXml } from "../music/studies";
import { keys, playSequence, out } from "../audio";
import { useKeyStart, usePractice } from "../practice";
import { following, useFollowed, useLine, useTune } from "../following";
import { Board } from "./Board";
import { fitRange, type KeyboardHandle } from "./Keyboard";
import { useT } from "../i18n";
import { useApp } from "../state";
import { useHelp, useReading } from "../voice";
import { lookForPianos } from "../web/midi";
import { useMidi } from "./Shell";
import { useRoom } from "./KeyWindow";
import { Button } from "./ui";

let engraver: Engraver | null = null;
const cache = new Map<string, Promise<{ model: ScoreModel; pages: string[] }>>();
/** Lessons and exercises share one engraver and what it has already drawn. */
export function engrave(x: Example | { study: string }, width = 760, range: readonly [number, number] | null = null): Promise<{ model: ScoreModel; pages: string[] }> {
  const k = `${width}:${range}:${JSON.stringify(x)}`; let p = cache.get(k);
  if (!p) { engraver ??= new Engraver(); p = engraver.load(new TextEncoder().encode("study" in x ? studyXml(x.study) : toMusicXml(x)), { ...layoutOptions(width, 62), breaks: "auto", adjustPageWidth: true }, false, range); cache.set(k, p); p.catch(() => cache.delete(k)); if (cache.size > 80) cache.delete(cache.keys().next().value!); }
  return p;
}
export function useExample(x: Example | { study: string }, width: number, range: readonly [number, number] | null = null) {
  const [got, set] = useState<{ model: ScoreModel; pages: string[] } | null>(null), [failed, fail] = useState(false), key = JSON.stringify(x);
  useEffect(() => { let on = true; set(null); fail(false); engrave(JSON.parse(key) as Example | { study: string }, width, range).then((r) => on && set(r), () => on && fail(true)); return () => { on = false; }; }, [key, width, range]);
  return { got, failed };
}
/** Smaller than this, the notes of a passage are hard to read. */
const READABLE = 0.5;
export const beatOf = (x?: Example) => 60 / (x?.bpm ?? 84);
export const hear = (x: Example, from = 0) => { out.silence(); const ms = playSequence(toSound(x), beatOf(x), from); following.begin(x, beatOf(x), undefined, from); return ms; };
/** Leaves only what is drawn on a page, without its margins, and says its size. Safari also measures the moulds of the signs, which are not drawn. */
function trim(svg: SVGSVGElement) {
  const own = svg.style.cssText; svg.style.cssText = `width:${svg.getAttribute("width")}px;height:${svg.getAttribute("height")}px;max-width:none;max-height:none`;
  const all = svg.getBoundingClientRect(), k = Number(svg.getAttribute("width")) / all.width, r = [...svg.querySelectorAll("path,use,polygon,rect,polyline,ellipse,text")].filter((e) => !e.closest(".placeholder,defs")).map((e) => e.getBoundingClientRect()).filter((b) => b.width + b.height > 0); svg.style.cssText = own; if (!r.length || !all.width) return null;
  const x = (Math.min(...r.map((b) => b.left)) - all.left) * k - 6, y = (Math.min(...r.map((b) => b.top)) - all.top) * k - 6, w = (Math.max(...r.map((b) => b.right)) - all.left) * k + 6 - x, h = (Math.max(...r.map((b) => b.bottom)) - all.top) * k + 6 - y;
  // The drawing inside keeps its own size when the window onto it shrinks.
  for (const inner of svg.querySelectorAll("svg")) for (const side of ["width", "height"]) inner.setAttribute(side, svg.getAttribute(side)!);
  svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`); svg.setAttribute("width", String(w)); svg.setAttribute("height", String(h)); return { w, h };
}
export function StaffFigure({ example, label, small, tight }: { example: Example; label: string; small?: boolean; /** On its own page, without the frame of a card. */ tight?: boolean }) {
  const t = useT(), beats = parse(example.r ?? example.l ?? "").reduce((s, e) => s + e.beats, 0), zoom = tight ? 1 : small ? 1.3 : 1.12, width = tight ? 960 : small ? 300 : beats <= 4 ? 380 : 760, { got, failed } = useExample(example, 960), ref = useRef<HTMLDivElement>(null);
  // Cut to what is drawn, at its natural size and centred, however short the passage is.
  useLayoutEffect(() => { if (got) ref.current?.replaceChildren(...got.pages.map(drawing));
    if (got) for (const svg of ref.current?.querySelectorAll<SVGSVGElement>(":scope > svg") ?? []) {
      const cut = trim(svg); if (cut) svg.style.width = `min(100%, ${cut.w * zoom}px)`;
    } }, [got, zoom]);
  const tune = useTune(example), followed = useFollowed(tune); useLine(ref, got?.model ?? null, followed, (m) => following.at(tune, m));
  return <div className={`staff-figure ${tight ? "tight" : ""}`} style={tight ? undefined : { maxWidth: width }} role="img" aria-label={label} data-ready={got !== null}>{failed ? <p>{t("No se pudo dibujar este ejemplo.", "This example could not be drawn.")}</p> : <div ref={ref} className="sheet" />}</div>;
}
/** A short passage to play, judged exactly like a piece. */
export function PlayStaff({ example, mode, guide, eyes, hands, goal = 70, first, onDone }: { example: Example; mode: "wait" | "tempo" | "tap"; guide?: boolean; /** Nothing lights up on the keys unless it is needed. */ eyes?: boolean; hands?: ("R" | "L")[]; goal?: number; /** It is heard once by itself before playing. */ first?: boolean; onDone: (r: PracticeResult, ok: boolean) => void }) {
  const t = useT(), { settings } = useApp(), [card, room] = useRoom<HTMLDivElement>(), width = HANDHELD && room && room < 560 ? Math.max(440, Math.round(room / 15.6) * 20) : 860, { got, failed } = useExample(example, width, rangeFor(settings, "")), sheet = useRef<Sheet | null>(null), board = useRef<KeyboardHandle>(null), [last, setLast] = useState<PracticeResult | null>(null), [passed, setPassed] = useState(false), tune = useTune(example);
  const notes = got?.model.notes.length ? got.model.notes.map((n) => n.midi) : [example.r, example.l].flatMap((s) => (s ? parse(s).flatMap((e) => e.midi) : [])), [low, high] = fitRange(Math.min(...notes), Math.max(...notes)), tap = mode === "tap";
  // Not one key in the whole passage, with a piano there: more likely that it is not heard than that nobody played.
  const piano = Boolean(useMidi().input), pressed = useRef(0), [deaf, setDeaf] = useState(false);
  const judged = (r: PracticeResult) => { if (mode !== "wait" && piano && !pressed.current) { setDeaf(true); p.wipe(); void lookForPianos(); return; } const ok = tap ? 100 * (r.hit / Math.max(1, r.total + r.wrong)) >= goal : mode === "wait" ? true : r.accuracy >= goal; setLast(r); setPassed(ok); onDone(r, ok); };
  const [lost, setLost] = useState(false), slips = useRef(0), help = useHelp(), p = usePractice(got?.model ?? null, { mode: mode === "wait" ? "wait" : "tempo", hands: hands ?? ["R", "L"], speed: 1, range: null, loop: false, countIn: true, adaptive: false, accompany: true, metronome: mode !== "wait" }, { sheet, board, left: !example.r, dim: eyes && !lost, hearing: (m) => following.at(tune, m) }, { onPass: judged, onJudge: (e) => { if (mode !== "wait") return; if (eyes) { if (e.state === "wrong") { if (++slips.current >= 2) setLost(true); } else { slips.current = 0; setLost(false); } } help(e.state === "wrong" ? e.midi : null, p.session.current?.next.map((n) => n.midi)); } }, tap);
  // On a phone or a tablet the passage takes the room there is, without its margins: whole if it can still be read, or else line by line, each one whole.
  const model = got?.model;
  useLayoutEffect(() => {
    const box = card.current, view = box?.querySelector<HTMLElement>(".sheet-scroll"); if (!HANDHELD || !model || !box || !view) return;
    const pages = [...box.querySelectorAll<SVGSVGElement>(".sheet-page > svg")].flatMap((svg) => { const cut = trim(svg); return cut ? [{ svg, ...cut }] : []; }); if (!pages.length) return;
    const scale = pages[0].svg.getBoundingClientRect().height / pages[0].h || 1, line = Math.max(...[...box.querySelectorAll(".system")].map((e) => e.getBoundingClientRect().height)) / scale, w = Math.max(...pages.map((x) => x.w)), h = pages.reduce((n, x) => n + x.h, 0);
    const fit = () => { const wide = Math.min(1.5, (box.clientWidth - 20) / w); box.style.setProperty("--ideal", `${Math.ceil(h * wide) + 14}px`); const whole = Math.min(wide, (box.clientHeight - 12) / h), k = whole >= Math.min(wide, READABLE) ? whole : Math.min(wide, Math.max(0.42, (box.clientHeight - 12) / line)); for (const x of pages) { x.svg.style.width = `${x.w * k}px`; x.svg.style.height = `${x.h * k}px`; } view.style.setProperty("--spare", k === whole ? "0px" : `${Math.max(0, (box.clientHeight - line * k) / 2)}px`); sheet.current?.forget(); };
    fit(); const o = new ResizeObserver(fit); o.observe(box); return () => o.disconnect();
  }, [model, card]);
  // At one's own pace there is nothing to start: the first note is already waiting.
  const { start, live } = p;
  useEffect(() => { if (got && mode === "wait") { const id = setTimeout(() => void start(), 60); return () => clearTimeout(id); } }, [got, mode, start]);
  const begin = () => { offered.current = true; setDeaf(false); setRest(0); out.silence(); setLast(null); setPassed(false); pressed.current = 0; void start(); };
  // It sounds by itself once, when the voice has finished; from then on it is paused, resumed and heard again with its button.
  const reading = useReading(), sounds = useFollowed(tune), [rest, setRest] = useState(0), offered = useRef(!first), busy = live.active && (mode !== "wait" || live.hit > 0);
  const listen = (from = 0) => { offered.current = true; setRest(0); p.reset(); hear(example, from); if (mode === "wait") setTimeout(() => void start(), 40); }, latest = useRef(listen); latest.current = listen;
  useEffect(() => { if (offered.current || !got || reading) return; if (busy || last) { offered.current = true; return; } const id = setTimeout(() => latest.current(), 700); return () => clearTimeout(id); }, [got, reading, busy, last]);
  // Whoever starts to play has heard enough.
  useEffect(() => keys.on((e) => { if (e.type !== "on") return; pressed.current++; setDeaf(false); if (e.source === "mic") return; offered.current = true; setRest(0); if (mode === "wait" && following.tune() === tune) out.silence(); }), [mode, tune]);
  const pause = () => { const at = following.beat; out.silence(); setRest(Math.floor(at)); };
  const word = sounds ? t("Pausar", "Pause") : rest ? t("Seguir oyendo", "Keep listening") : t("Oír cómo suena", "Hear it");
  const astray = deaf ? t("No me ha llegado ninguna nota de tu piano. He vuelto a conectarlo: toca una tecla para empezar. Si no pasa nada, desenchufa el cable y vuelve a enchufarlo.", "Not a single note has reached me from your piano. I have connected to it again: play a key to start. If nothing happens, unplug the cable and plug it in again.") : last && !passed && mode === "tempo" && ((last.loose ?? 0) >= last.total / 3 || (pressed.current >= last.total * 0.7 && last.wrong <= last.total / 3)) ? t("Las notas están bien, pero fuera del pulso. Entra justo después de la cuenta y sigue los golpes del metrónomo.", "The notes are right, but off the beat. Come in right after the count and stay with the clicks of the metronome.") : null;
  useKeyStart(got !== null && mode !== "wait" && !live.active && !passed, begin, last ? 1500 : 400);
  return (
    <div className="play-staff" data-running={live.running} data-ready={got !== null}>
      <div ref={card} className="staff-card">{failed ? <p role="alert">{t("No se pudo dibujar este ejemplo.", "This example could not be drawn.")}</p> : got ? <ScoreView ref={sheet} pages={got.pages} model={got.model} selection={null} onSelect={() => {}} /> : <p className="muted">{t("Preparando…", "Getting ready…")}</p>}
        {live.count > 0 && <strong className="count" aria-live="assertive">{(example.time?.[0] ?? 4) - live.count + 1}</strong>}
        {astray && !live.active && !sounds && <p className="astray" role="status">{astray}</p>}</div>
      <div className="row center">
        <Button className="quiet" data-hear={sounds ? "on" : rest ? "paused" : "off"} aria-label={word} title={word} onClick={() => (sounds ? pause() : listen(rest))} disabled={live.running && mode !== "wait"}>{sounds ? <Pause size={18} /> : <Volume2 size={18} />}<span>{word}</span></Button>
        {mode === "wait" ? <Button className="quiet" aria-label={t("Empezar otra vez", "Start again")} title={t("Empezar otra vez", "Start again")} onClick={() => { p.reset(); setLast(null); void start(); }}><RotateCcw size={17} /><span>{t("Empezar otra vez", "Start again")}</span></Button>
          : live.running ? <Button onClick={() => p.reset()}><Square size={15} fill="currentColor" />{t("Parar", "Stop")}</Button> : <Button primary title={t("O toca cualquier tecla del piano", "Or play any key on the piano")} onClick={begin}><Play size={17} fill="currentColor" />{last ? t("Otra vez", "Again") : t("Empezar", "Start")}</Button>}
      </div>
      <Board ref={board} low={low} high={high} need={notes} height={settings.showNames ? 168 : 160} names={!eyes && (guide || settings.showNames) ? "all" : "none"} style={settings.notes} />
    </div>
  );
}
