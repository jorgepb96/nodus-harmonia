/** Accompaniments to make music over: choose one, see what suits each chord, and play whatever comes to mind. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Circle, Lightbulb, Minus, Play, Plus, Square, Timer } from "lucide-react";
import type { Performance } from "../../shared/performances";
import { keys, out, synth } from "../audio";
import { Keyboard, type KeyboardHandle } from "../components/Keyboard";
import { KEY, KeyWindow, useRoom } from "../components/KeyWindow";
import { PerformanceRow } from "../components/Performances";
import { Button, Segmented } from "../components/ui";
import { HANDHELD } from "../device";
import { JamPlayer, type JamPart } from "../engine/jam";
import { spanOf } from "../engine/span";
import { Recorder, TakePlayer } from "../engine/take";
import { useT } from "../i18n";
import { listen, useListen } from "../listen";
import { backing, beatsOf, chordsOf, JAMS, jamOf, LEVELS, type Jam } from "../music/jams";
import { KEY_ORDER, keyName, SCALE_NAMES } from "../music/studies";
import { useApp } from "../state";

type Hint = "chord" | "scale" | "none";
const LEFT_OUT = 2 * 60 * 60 * 1000;
export function Improvise({ id }: { id?: string }) { const j = id ? jamOf(id) : undefined; return j ? <One jam={j} key={j.id} /> : <All />; }

function All() {
  const t = useT(), { go, profile } = useApp(), mine = Math.max(1, Math.min(5, Math.ceil(profile.overall / 2)));
  return (
    <main className="page improvise"><header><h1>{t("Improvisar", "Improvise")}</h1><p className="muted">{t("La app toca los acordes y tú inventas encima. Aquí no hay notas equivocadas: se iluminan las que mejor encajan y puedes grabarte.", "The app plays the chords and you make something up on top. There are no wrong notes here: those that fit best light up, and you can record yourself.")}</p></header>
      {([1, 2, 3, 4, 5] as const).map((l) => <section key={l} data-jam-level={l}><div className="section-head"><h2>{l}. {t(...LEVELS[l])}</h2>{l === mine && <span className="muted">{t("A tu nivel", "At your level")}</span>}</div>
        <ul className="jams">{JAMS.filter((j) => j.level === l).map((j) => <li key={j.id}><button type="button" data-jam={j.id} onClick={() => go({ at: "improvise", id: j.id })}><b>{t(...j.name)}</b><span className="chords">{chordsOf(j, j.key).slice(0, 8).map((c, i) => <i key={i}>{c.symbol}</i>)}</span><small>{t(...j.about)}</small></button></li>)}</ul></section>)}
    </main>
  );
}
function One({ jam: j }: { jam: Jam }) {
  const t = useT(), { go, back, settings, active, notify } = useApp(), other = useListen().playing, [pc, setPc] = useState(j.key), [bpm, setBpm] = useState(j.bpm), [part, setPart] = useState<JamPart>("all"), [click, setClick] = useState(false), [hint, setHint] = useState<Hint>("chord"), [trying, setTrying] = useState(0);
  const [state, setState] = useState<"idle" | "playing" | "recording">("idle"), [beat, setBeat] = useState(-99), [list, setList] = useState<Performance[]>([]), [on, setOn] = useState(""), board = useRef<KeyboardHandle>(null), piece = `jam.${j.id}`;
  const chords = useMemo(() => chordsOf(j, pc), [j, pc]), set = useMemo(() => ({ beats: beatsOf(j), bar: j.beats, sounds: backing(j, pc) }), [j, pc]), total = set.beats, player = useRef<JamPlayer | null>(null), take = useRef<TakePlayer | null>(null), rec = useRef<{ r: Recorder; first: number } | null>(null), live = useRef(state); live.current = state;
  const halt = useCallback(() => { player.current?.stop(); take.current?.stop(); setOn(""); setBeat(-99); setState("idle"); }, []);
  useEffect(() => { listen.close(); const p = player.current = new JamPlayer(out), k = take.current = new TakePlayer(out, () => { p.stop(); setOn(""); setBeat(-99); }); return () => { p.stop(); k.stop(); }; }, []);
  useEffect(() => { if (other) halt(); }, [other, halt]);
  useEffect(() => { let here = true; void window.harmonia.call("performancesOf", { piece }).then((x) => here && setList(x)).catch(() => {}); return () => { here = false; }; }, [piece]);
  useEffect(() => { const p = player.current; if (p) { p.part = part; p.click = click; } }, [part, click]);
  useEffect(() => { if (live.current !== "idle") player.current?.change(set, bpm); }, [set, bpm]);
  useEffect(() => {
    if (state === "idle" && !on) return; let raf = 0, was = -99;
    const loop = () => { raf = requestAnimationFrame(loop); const p = player.current; if (!p?.playing) return; const b = Math.floor(p.beat - (out.latencyMs / 1000) * (bpm / 60)); if (b !== was) { was = b; setBeat(b); } }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [state, on, bpm]);
  useEffect(() => { const off = keys.on((e) => { if (live.current === "idle") return; active(); const x = rec.current; if (!x) return; if (e.type === "on") { if (!x.first) x.first = e.time; x.r.on(e.time, e.midi, e.vel); } else x.r.off(e.time, e.midi); }), offPedal = keys.onPedal((down, time) => rec.current?.r.pedal(time, down)); return () => { off(); offPedal(); }; }, [active]);
  const start = async (record: boolean) => {
    take.current?.stop(); setOn(""); await synth.resume(); const p = player.current!; p.part = part; p.click = click; rec.current = record ? { r: new Recorder(), first: 0 } : null; p.start(set, bpm, { countIn: true }); setState(record ? "recording" : "playing");
  };
  const stop = () => {
    const x = rec.current, p = player.current!; rec.current = null;
    // Where the first note fell, counted from the first beat as it was heard.
    const zero = performance.now() + (p.zero - out.now()) * 1000 + out.latencyMs; halt(); if (!x) return;
    const notes = x.r.end(performance.now(), LEFT_OUT); if (!notes.length) { notify(t("Aún no habías tocado nada", "You had not played anything yet")); return; }
    const at = Math.round(x.first - zero), end = notes.length - 4;
    void window.harmonia.call("performanceAdd", { piece, kind: "jam", notes, facts: { seconds: Math.round((notes[end] + notes[end + 3]) / 1000), notes: notes.length / 4, bpm, jam: { id: j.id, pc, bpm, part, at } } }).then(setList).catch((e: Error) => notify(e.message, true));
  };
  // A recording is heard with its accompaniment, in the key and at the tempo it was made.
  const hear = { on, stop: halt, play: async (pid: string, read: number[] | (() => Promise<number[]>)) => {
    halt(); setOn(pid); const f = list.find((x) => x.id === pid)?.facts.jam;
    try { const [n] = await Promise.all([typeof read === "function" ? read() : read, synth.resume()]); if (!f) { take.current!.play(n); return; } setPc(f.pc); setBpm(f.bpm); const early = f.at < 0 ? Math.ceil((-f.at * f.bpm) / 60000 / j.beats) : 0, lead = (early * j.beats * 60000) / f.bpm, p = player.current!; p.part = f.part as JamPart; p.click = false; p.start({ beats: beatsOf(j), bar: j.beats, sounds: backing(j, f.pc) }, f.bpm, { countIn: early > 0 }); take.current!.play(n.map((x, i) => (i % 4 ? x : Math.max(0, x + f.at + lead)))); } catch (e) { setOn(""); throw e; }
  } };
  const running = state !== "idle" || on !== "", place = beat < 0 ? -1 : beat % total, now = place < 0 ? 0 : chords.findIndex((c) => place >= c.at && place < c.at + c.beats), chord = chords[now], after = chords[(now + 1) % chords.length], tones = chord.tones.join(), scale = chord.scale.join();
  const [strip, room] = useRoom<HTMLDivElement>(), span = useMemo(() => (HANDHELD && room ? spanOf([60, 84], room, KEY.good, KEY.least, [21, 108]) : null), [room]), [low, high] = HANDHELD ? [21, 108] : [36, 95];
  useEffect(() => {
    const b = board.current; if (!b) return; const chordal = new Set(tones.split(",").map(Number)), fits = new Set(scale.split(",").map(Number));
    // Below middle C it is the app's; on a piano, of course, every key is free.
    for (let m = 21; m <= 108; m++) { const mine = m >= 60 && hint !== "none"; b.set(m, "tone", mine && chordal.has(m % 12)); b.set(m, "fits", mine && hint === "scale" && fits.has(m % 12) && !chordal.has(m % 12)); }
  }, [tones, scale, hint, span]);
  const count = running && beat < 0 && beat > -90 ? beat + j.beats + 1 : 0, scaleName = `${t(...keyName(pc, Boolean(j.minor)))} ${t(...SCALE_NAMES[j.scale])}`, busy = state === "recording" || on !== "";
  return (
    <main className="page improvise one" data-jam-open={j.id} data-state={state} data-beat={beat} data-chord={chord.symbol}>
      <Button className="back" onClick={() => { halt(); back(); }}><ArrowLeft size={17} />{t("Volver", "Back")}</Button>
      <header><h1>{t(...j.name)}</h1><p className="muted">{t(...j.about)}</p></header>
      <section className="jam-stage"><div className="jam-now" aria-live="off"><strong>{count > 0 ? count : chord.symbol}</strong><span>{t("Después", "Next")}<b>{after.symbol}</b></span></div>
        <ol className={`jam-chart in-${j.beats}`}>{chords.map((c, i) => <li key={i} className={running && beat >= 0 && i === now ? "on" : ""} style={{ gridColumn: `span ${Math.min(4, c.bars)}` }}><b>{c.symbol}</b>{running && beat >= 0 && i === now ? <i style={{ width: `${(100 * (place - c.at + 1)) / c.beats}%` }} /> : null}</li>)}</ol></section>
      <div className="jam-controls">
        <div className="row">{state === "idle" ? <><Button primary className="big" data-testid="jam-play" onClick={() => void start(false)}><Play size={17} fill="currentColor" />{t("Tocar", "Play")}</Button><Button className="big" data-testid="jam-record" onClick={() => void start(true)}><Circle size={14} fill="#D2372C" color="#D2372C" />{t("Grabar", "Record")}</Button></> : <Button primary className="big" data-testid="jam-stop" onClick={stop}><Square size={15} fill="currentColor" />{state === "recording" ? t("Terminar y guardar", "Finish and keep") : t("Parar", "Stop")}</Button>}</div>
        <div className="tempo" role="group" aria-label="Tempo"><Button icon aria-label={t("Más lento", "Slower")} disabled={busy || bpm <= 40} onClick={() => setBpm(bpm - 4)}><Minus size={17} /></Button><span><b>{bpm}</b><small>{t("ppm", "bpm")}</small></span><Button icon aria-label={t("Más rápido", "Faster")} disabled={busy || bpm >= 200} onClick={() => setBpm(bpm + 4)}><Plus size={17} /></Button></div>
        <label className="field"><span>{t("Tono", "Key")}</span><select value={pc} disabled={busy} data-testid="jam-key" onChange={(e) => setPc(Number(e.target.value))}>{KEY_ORDER.map((k) => <option key={k} value={k}>{t(...keyName(k, Boolean(j.minor)))} {j.minor ? t("menor", "minor") : t("mayor", "major")}</option>)}</select></label>
        <Segmented small label={t("La app toca", "The app plays")} value={part} onChange={setPart} options={[{ value: "all", label: t("Bajo y acordes", "Bass and chords"), disabled: busy }, { value: "bass", label: t("Solo el bajo", "Bass only"), disabled: busy }, { value: "pulse", label: t("Solo el pulso", "Beat only"), disabled: busy }]} />
        <Button icon aria-pressed={click} aria-label={t("Metrónomo", "Metronome")} title={t("Metrónomo", "Metronome")} onClick={() => setClick(!click)}><Timer size={18} /></Button></div>
      <section className="jam-keys"><div className="jam-hint"><Segmented small label={t("Teclas iluminadas", "Lit keys")} value={hint} onChange={setHint} options={[{ value: "chord", label: t("El acorde", "The chord") }, { value: "scale", label: t("Y la escala", "And the scale") }, { value: "none", label: t("Ninguna", "None") }]} /><p className="muted small">{hint === "none" ? t("De oído, sin mirar.", "By ear, without looking.") : hint === "chord" ? t("Las notas del acorde que suena. Nunca chocan.", "The notes of the chord that is sounding. They never clash.") : `${t("Con puntos, el resto de la escala", "With dots, the rest of the scale")}: ${scaleName}.`}</p></div>
        <div ref={strip} className="jam-board">{span ? <KeyWindow span={span} focus={72}><Keyboard ref={board} low={span.low} high={span.high} names={settings.showNames ? "all" : "c"} style={settings.notes} /></KeyWindow> : !HANDHELD && <Keyboard ref={board} low={low} high={high} names={settings.showNames ? "all" : "c"} style={settings.notes} height={150} />}</div></section>
      <section className="jam-try"><Lightbulb size={20} aria-hidden="true" /><p><b>{t("Prueba esto", "Try this")}</b>{t(...j.tries[trying])}</p><Button onClick={() => setTrying((trying + 1) % j.tries.length)}>{t("Otra idea", "Another idea")}</Button></section>
      {j.study && <section className="jam-try"><p><b>{t("¿Prefieres llevar tú los acordes?", "Would you rather play the chords yourself?")}</b>{t("Practícalos con las dos manos y la app te dice cómo van.", "Practise them with both hands and the app tells you how they are going.")}</p><Button data-testid="jam-study" onClick={() => { halt(); go({ at: "practice", version: `st.prog.${j.study![0]}.${j.study![1]}.${pc}`, mode: "wait" }); }}>{t("Practicar los acordes", "Practise the chords")}<ArrowRight size={16} /></Button></section>}
      {list.length > 0 && <section className="performances"><div className="section-head"><h2>{t("Tus grabaciones", "Your recordings")}</h2></div><ul>{list.map((p) => <PerformanceRow key={p.id} p={p} title={t(...j.name)} hear={hear} onGone={setList} />)}</ul></section>}
    </main>
  );
}
