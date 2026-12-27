/** A figure of the theory section: always heard and seen, and played only if one wants to. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Hand, Piano, Play, Square } from "lucide-react";
import { out, playSequence, synth } from "../audio";
import { useLanguage, useT } from "../i18n";
import type { Language } from "../../shared/api";
import { ch, CHORD_BANK, CHORD_IDS, ROOTS, stack, symbolText, type ChordId } from "../music/chords";
import type { ExerciseType } from "../music/exercises";
import { toSound, type Example } from "../music/notation";
import { noteName } from "../music/theory";
import { useApp } from "../state";
import { FIGURES, type Figure, type ToolName } from "../theory/figures";
import { Drill } from "./Drill";
import { Hands } from "./Hands";
import { fitRange, Keyboard, type KeyboardHandle } from "./Keyboard";
import { following } from "../following";
import { beatOf, PlayStaff, StaffFigure } from "./Staff";
import { Button, Segmented, Slider } from "./ui";

type Note = { midi: number | number[]; at: number; len: number; vel?: number };
/** Only one example sounds at a time; starting another puts out the first. */
let quiet: (() => void) | null = null;
export const hush = () => quiet?.();
function useSound() {
  const board = useRef<KeyboardHandle>(null), [on, setOn] = useState(false), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = useCallback(() => { timers.current.forEach(clearTimeout); timers.current = []; board.current?.clear("sound"); setOn(false); }, []);
  const play = useCallback((notes: Note[], beat = 0.6) => {
    quiet?.(); out.silence(); quiet = () => { stop(); out.silence(); quiet = null; }; setOn(true);
    const end = playSequence(notes, beat), at = (s: number, f: () => void) => timers.current.push(setTimeout(f, 80 + s * 1000));
    for (const n of notes) for (const m of [n.midi].flat()) { at(n.at * beat, () => board.current?.set(m, "sound", true)); at((n.at + n.len * 0.92) * beat, () => board.current?.set(m, "sound", false)); }
    timers.current.push(setTimeout(() => { stop(); quiet = null; }, end + 60));
  }, [stop]);
  useEffect(() => () => { if (timers.current.length) quiet?.(); }, []);
  return { board, on, play, stop: () => quiet?.() };
}
const Listen = ({ on, onPlay, onStop, label }: { on: boolean; onPlay: () => void; onStop: () => void; label?: string }) => { const t = useT(); return <Button className="listen" data-testid="figure-listen" aria-pressed={on} onClick={on ? onStop : onPlay}>{on ? <Square size={14} fill="currentColor" /> : <Play size={16} fill="currentColor" />}{on ? t("Parar", "Stop") : label ?? t("Escuchar", "Listen")}</Button>; };
/** "Eb4" as this reader names it: mi♭ or E♭. */
export const spoken = (name: string, lang: Language, style: "names" | "letters") => { const m = /^([A-G])([b#]*)/.exec(name)!; return noteName({ C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 }[m[1]]!, lang, style) + m[2].replace(/b/g, "♭").replace(/#/g, "♯"); };
const useSpoken = () => { const lang = useLanguage(), { settings } = useApp(); return useCallback((n: string) => spoken(n, lang, settings.notes), [lang, settings.notes]); };
const marks = (x: { midi: number[]; names: string[] }, say: (n: string) => string) => Object.fromEntries(x.midi.map((m, i) => [m, say(x.names[i])]));

export function TheoryFigure({ id, caption }: { id: string; caption?: string }) {
  const f = FIGURES[id];
  return <figure className="theory-figure" data-figure={id}><Body f={f} label={caption ?? id} />{caption && <figcaption>{caption}</figcaption>}</figure>;
}
function Body({ f, label }: { f: Figure; label: string }) {
  if ("staff" in f) return <StaffExample x={f.staff} label={label} />;
  if ("keys" in f) return <Keys f={f} />;
  if ("hands" in f) return <Hands show={f.hands} />;
  if ("form" in f) return <Form f={f} />;
  const Tool = TOOLS[f.tool]; return <Tool only={f.only} type={f.type} />;
}
function StaffExample({ x, label }: { x: Example; label: string }) {
  const t = useT(), { board, on, play, stop } = useSound(), [keys, setKeys] = useState(false), [practice, setPractice] = useState(false), { settings } = useApp();
  const notes = useMemo(() => toSound(x), [x]), [low, high] = useMemo(() => { const all = notes.flatMap((n) => n.midi); return fitRange(Math.min(...all), Math.max(...all)); }, [notes]);
  return <>{practice ? <PlayStaff example={x} mode="wait" onDone={() => {}} /> : <><StaffFigure tight example={x} label={label} />{keys && <Keyboard ref={board} low={low} high={high} height={132} names={settings.showNames ? "all" : "c"} style={settings.notes} />}</>}
    <div className="row center">{!practice && <Listen on={on} onPlay={() => { play(notes, beatOf(x)); following.begin(x, beatOf(x)); }} onStop={stop} />}{!practice && <Button aria-pressed={keys} data-testid="figure-keys" onClick={() => setKeys(!keys)}><Piano size={17} />{keys ? t("Ocultar el teclado", "Hide the keyboard") : t("Ver en el teclado", "See it on the keyboard")}</Button>}<Button aria-pressed={practice} data-testid="figure-practice" onClick={() => { stop(); setPractice(!practice); }}><Hand size={17} />{practice ? t("Dejar de practicar", "Stop practising") : t("Tocarlo yo", "Play it myself")}</Button></div></>;
}
function Keys({ f }: { f: Extract<Figure, { keys: unknown }> }) {
  const { board, on, play, stop } = useSound(), { settings } = useApp(), lang = useLanguage(), wide = f.keys[1] - f.keys[0] > 40;
  const text = Object.fromEntries(f.mark.map((m, i) => [m, f.text?.[i] ?? noteName(m, lang, settings.notes) + (wide ? Math.floor(m / 12) - 1 : "")]));
  return <><Keyboard ref={board} low={f.keys[0]} high={f.keys[1]} height={wide ? 120 : 150} names="none" marked={text} style={settings.notes} /><div className="row center"><Listen on={on} onPlay={() => play(f.mark.map((midi, at) => ({ midi, at, len: 1 })), 0.45)} onStop={stop} /></div></>;
}
function Form({ f }: { f: Extract<Figure, { form: unknown }> }) {
  const t = useT(), names = [...new Set(f.form.map((x) => x.name[0]))];
  return <ol className="form-scheme">{f.form.map((x, i) => <li key={i} className={`tone-${names.indexOf(x.name[0]) % 3}`} style={{ flexGrow: x.bars }}><b>{x.name}</b><span>{x.key}</span><small>{x.bars} {t("compases", "bars")}</small></li>)}</ol>;
}

// Tools
interface ToolProps { only?: string[]; type?: string }
const HZ = (m: number) => 440 * 2 ** ((m - 69) / 12);
const Pick = <V extends string>({ label, value, options, onChange, id }: { label: string; value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; id?: string }) => <label className="field">{label}<select data-tool={id} value={value} onChange={(e) => onChange(e.target.value as V)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
function useRoots() { const say = useSpoken(); return ROOTS.map((r) => ({ value: r as string, label: say(r) })); }
function Wave() {
  const t = useT(), lang = useLanguage(), { settings } = useApp(), { on, play, stop } = useSound(), [midi, setMidi] = useState(57), [amp, setAmp] = useState(60), hz = HZ(midi), n = hz / 55, d = Array.from({ length: 481 }, (_, x) => `${x ? "L" : "M"}${x},${(70 - Math.sin((x / 480) * n * 2 * Math.PI) * amp * 0.62).toFixed(1)}`).join("");
  return <><svg className="wave" viewBox="0 0 480 140" role="img" aria-label={t("Representación de la onda", "Drawing of the wave")}><path className="axis" d="M0,70H480" /><path d={d} /></svg><div className="tool-row"><Slider label={t("Altura", "Pitch")} value={midi} min={33} max={81} onChange={setMidi} format={(m) => `${noteName(m, lang, settings.notes)}${Math.floor(m / 12) - 1} · ${Math.round(HZ(m))} Hz`} /><Slider label={t("Intensidad", "Loudness")} value={amp} min={10} max={100} onChange={setAmp} format={(v) => `${v} %`} /></div><div className="row center"><Listen on={on} onPlay={() => play([{ midi, at: 0, len: 2, vel: Math.round(24 + amp) }], 0.8)} onStop={stop} /></div></>;
}
const LEVELS = [["pp", 28], ["p", 46], ["mp", 62], ["mf", 78], ["f", 98], ["ff", 120]] as const;
function Velocity() {
  const t = useT(), { play } = useSound(), [vel, setVel] = useState(62), hit = (v: number) => { setVel(v); play([{ midi: [60, 64, 67], at: 0, len: 2, vel: v }], 0.6); };
  return <><div className="velocity-bars">{LEVELS.map(([n, v]) => <button type="button" key={n} aria-pressed={n === LEVELS.reduce((a, b) => (Math.abs(b[1] - vel) < Math.abs(a[1] - vel) ? b : a))[0]} onClick={() => hit(v)}><i style={{ height: `${v * 0.72}px` }} /><b>{n}</b><small>{v}</small></button>)}</div><p className="muted small">{t("Pulsa cada barra para oír el mismo acorde. El número es la velocidad de la tecla en MIDI, de 1 a 127.", "Press each bar to hear the same chord. The number is the speed of the key in MIDI, from 1 to 127.")}</p></>;
}
const PARTIALS = [0, 12, 19, 24, 28, 31, 34, 36, 38, 40, 42, 43, 44, 46, 47, 48];
function Harmonics() {
  const t = useT(), lang = useLanguage(), { settings } = useApp(), { board, on, play, stop } = useSound();
  return <><div className="partials">{PARTIALS.map((p, i) => <button type="button" key={i} onClick={() => play([{ midi: 36 + p, at: 0, len: 2, vel: 84 - i * 2 }], 0.6)}><b>{i + 1}</b><small>{noteName(36 + p, lang, settings.notes)}{Math.floor((36 + p) / 12) - 1}</small></button>)}</div><Keyboard ref={board} low={36} high={84} height={112} names="none" marked={Object.fromEntries(PARTIALS.map((p, i) => [36 + p, String(i + 1)]))} style={settings.notes} /><div className="row center"><Listen on={on} onPlay={() => play(PARTIALS.map((p, at) => ({ midi: 36 + p, at, len: 1, vel: 80 - at })), 0.4)} onStop={stop} /></div><p className="muted small">{t("El piano solo puede aproximar los armónicos 7, 11, 13 y 14, que quedan entre dos teclas.", "The piano can only approximate harmonics 7, 11, 13 and 14, which fall between two keys.")}</p></>;
}
const JUST: [string, string, string, number][] = [["Segunda mayor", "Major second", "9:8", 2], ["Tercera menor", "Minor third", "6:5", 3], ["Tercera mayor", "Major third", "5:4", 4], ["Cuarta justa", "Perfect fourth", "4:3", 5], ["Quinta justa", "Perfect fifth", "3:2", 7], ["Sexta mayor", "Major sixth", "5:3", 9], ["Octava justa", "Perfect octave", "2:1", 12]];
function Tuning() {
  const t = useT(), lang = useLanguage(), { play } = useSound(), f = (n: number) => n.toLocaleString(lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return <div className="table-wrap"><table><thead><tr><th>{t("Intervalo", "Interval")}</th><th>{t("Proporción", "Ratio")}</th><th>{t("Justa (cents)", "Just (cents)")}</th><th>{t("Temperada (cents)", "Equal (cents)")}</th><th>{t("Diferencia", "Difference")}</th><th /></tr></thead><tbody>{JUST.map(([es, en, r, s]) => { const [a, b] = r.split(":").map(Number), c = 1200 * Math.log2(a / b), d = s * 100 - c; return <tr key={r}><td>{t(es, en)}</td><td>{r}</td><td>{f(c)}</td><td>{s * 100}</td><td>{d > 0.05 ? "+" : ""}{f(Math.abs(d) < 0.05 ? 0 : d)}</td><td><Button icon aria-label={`${t("Escuchar", "Listen")}: ${t(es, en)}`} onClick={() => play([{ midi: [60, 60 + s], at: 0, len: 3 }], 0.6)}><Play size={15} /></Button></td></tr>; })}</tbody></table></div>;
}
function Pulse() {
  const t = useT(), [bpm, setBpm] = useState(72), [beats, setBeats] = useState(4), [at, setAt] = useState(-1), on = at >= 0;
  useEffect(() => {
    if (!on) return; let k = 0, next = synth.now() + 0.08; void synth.resume(); const pending: ReturnType<typeof setTimeout>[] = [];
    // Clicks are written a little ahead on the clock of the sound; the lights follow them.
    const tick = () => { while (next < synth.now() + 0.2) { const beat = k++ % beats; out.click(next, beat === 0); pending.push(setTimeout(() => setAt(beat), Math.max(0, (next - synth.now()) * 1000))); next += 60 / bpm; } }, id = setInterval(tick, 50); tick();
    const stop = () => setAt(-1); quiet?.(); quiet = stop;
    return () => { clearInterval(id); pending.forEach(clearTimeout); if (quiet === stop) quiet = null; };
  }, [on, bpm, beats]);
  const name = bpm < 60 ? "Largo" : bpm < 66 ? "Larghetto" : bpm < 76 ? "Adagio" : bpm < 108 ? "Andante" : bpm < 120 ? "Moderato" : bpm < 168 ? "Allegro" : bpm < 200 ? "Presto" : "Prestissimo";
  return <><ol className="pulse">{Array.from({ length: beats }, (_, i) => <li key={i} className={`${i === at ? "on" : ""} ${i === 0 ? "strong" : ""}`}>{i + 1}</li>)}</ol><div className="tool-row"><Slider label="Tempo" value={bpm} min={40} max={208} onChange={setBpm} format={(v) => `${v} · ${name}`} /><Segmented label={t("Pulsos por compás", "Beats per bar")} value={beats} onChange={setBeats} options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))} /></div><div className="row center"><Listen on={on} onPlay={() => { quiet?.(); setAt(0); }} onStop={() => setAt(-1)} /></div></>;
}
export const SCALES: Record<string, [es: string, en: string, degrees: string]> = {
  major: ["Mayor (jónico)", "Major (Ionian)", "1 2 3 4 5 6 7"], minor: ["Menor natural (eólico)", "Natural minor (Aeolian)", "1 2 b3 4 5 b6 b7"], dorian: ["Dórico", "Dorian", "1 2 b3 4 5 6 b7"], phrygian: ["Frigio", "Phrygian", "1 b2 b3 4 5 b6 b7"], lydian: ["Lidio", "Lydian", "1 2 3 #4 5 6 7"], mixolydian: ["Mixolidio", "Mixolydian", "1 2 3 4 5 6 b7"], locrian: ["Locrio", "Locrian", "1 b2 b3 4 b5 b6 b7"],
  penta: ["Pentatónica mayor", "Major pentatonic", "1 2 3 5 6"], pentaMinor: ["Pentatónica menor", "Minor pentatonic", "1 b3 4 5 b7"],
};
const steps = (midi: number[]) => midi.slice(1).map((m, i) => m - midi[i]);
function ScaleTool({ only }: ToolProps) {
  const t = useT(), say = useSpoken(), roots = useRoots(), { settings } = useApp(), { board, on, play, stop } = useSound(), [root, setRoot] = useState("C"), list = only ?? Object.keys(SCALES), [kind, setKind] = useState(list[0]);
  const x = stack(root, `${SCALES[kind][2]} 1`, 60), distance = (n: number) => (n === 1 ? t("semitono", "semitone") : n === 2 ? t("tono", "tone") : t("tono y medio", "tone and a half")), example: Example = { r: x.names.join(" "), time: [x.names.length === 8 ? 4 : 3, 4] };
  return <><div className="tool-row"><Pick id="root" label={t("Tónica", "Tonic")} value={root} options={roots} onChange={setRoot} />{list.length > 1 && <Pick id="scale" label={t("Escala", "Scale")} value={kind} options={list.map((k) => ({ value: k, label: t(SCALES[k][0], SCALES[k][1]) }))} onChange={setKind} />}</div>
    <StaffFigure tight example={example} label={`${say(root)}, ${t(SCALES[kind][0], SCALES[kind][1])}`} /><Keyboard ref={board} low={60} high={84} height={140} names="none" marked={marks(x, say)} style={settings.notes} /><p className="steps-line">{steps(x.midi).map((n, i) => <span key={i} data-step={n}>{distance(n)}</span>)}</p>
    <div className="row center"><Listen on={on} onPlay={() => { const top = x.midi.length - 1; play([...x.midi, ...x.midi.slice(0, -1).reverse()].map((midi, at) => ({ midi, at, len: 1 })), 0.4); following.begin(example, 0.4, (b) => (b <= top ? b : 2 * top - b)); }} onStop={stop} /></div></>;
}
const INTERVALS: [es: string, en: string, degree: string][] = [["Segunda menor", "Minor second", "b2"], ["Segunda mayor", "Major second", "2"], ["Tercera menor", "Minor third", "b3"], ["Tercera mayor", "Major third", "3"], ["Cuarta justa", "Perfect fourth", "4"], ["Cuarta aumentada", "Augmented fourth", "#4"], ["Quinta disminuida", "Diminished fifth", "b5"], ["Quinta justa", "Perfect fifth", "5"], ["Sexta menor", "Minor sixth", "b6"], ["Sexta mayor", "Major sixth", "6"], ["Séptima menor", "Minor seventh", "b7"], ["Séptima mayor", "Major seventh", "7"], ["Octava justa", "Perfect octave", "1"]];
function IntervalTool() {
  const t = useT(), say = useSpoken(), roots = useRoots(), { settings } = useApp(), { board, on, play, stop } = useSound(), [root, setRoot] = useState("C"), [deg, setDeg] = useState("3"), x = stack(root, `1 ${deg}`, 60), size = x.midi[1] - x.midi[0], example: Example = { r: `${x.names[0]} ${x.names[1]} ${x.names.join("+")}:2` };
  return <><div className="tool-row"><Pick id="root" label={t("Nota inferior", "Lower note")} value={root} options={roots} onChange={setRoot} /><Pick id="interval" label={t("Intervalo", "Interval")} value={deg} options={INTERVALS.map(([es, en, d]) => ({ value: d, label: t(es, en) }))} onChange={setDeg} /><output className="big-out">{size} {size === 1 ? t("semitono", "semitone") : t("semitonos", "semitones")}</output></div>
    <StaffFigure tight example={example} label={x.names.map(say).join(", ")} /><Keyboard ref={board} low={60} high={84} height={140} names="none" marked={marks(x, say)} style={settings.notes} /><div className="row center"><Listen on={on} onPlay={() => { play([{ midi: x.midi[0], at: 0, len: 1 }, { midi: x.midi[1], at: 1, len: 1 }, { midi: x.midi, at: 2, len: 2 }], 0.6); following.begin(example, 0.6); }} onStop={stop} /></div></>;
}
function ChordTool() {
  const t = useT(), say = useSpoken(), roots = useRoots(), { settings } = useApp(), { board, on, play, stop } = useSound(), [root, setRoot] = useState("C"), [kind, setKind] = useState<ChordId>(""), [turn, setTurn] = useState(0);
  const d = CHORD_BANK[kind].degrees.split(" "), turns = Math.min(4, d.length), n = Math.min(turn, turns - 1), x = stack(`${root}${kind}`, [...d.slice(n), ...d.slice(0, n)].join(" "), 55), cap = (s: string) => s[0].toUpperCase() + s.slice(1), top = Math.max(84, ...x.midi);
  return <><div className="tool-row"><Pick id="root" label={t("Fundamental", "Root")} value={root} options={roots} onChange={setRoot} /><Pick id="chord" label={t("Tipo", "Type")} value={kind} options={CHORD_IDS.map((k) => ({ value: k, label: `${symbolText(`C${k}`).slice(1) ? `${symbolText(`C${k}`).slice(1)} · ` : ""}${cap(t(...CHORD_BANK[k].name))}` }))} onChange={(k) => { setKind(k); setTurn(0); }} /><Segmented label={t("Inversión", "Inversion")} value={n} onChange={setTurn} options={Array.from({ length: turns }, (_, i) => ({ value: i, label: i ? `${i}.ª`.replace(".ª", t(".ª inv.", " inv.")) : t("Fund.", "Root") }))} /></div>
    <StaffFigure tight example={{ r: `${x.names.join("+")}:4[${root}${kind}]` }} label={symbolText(`${root}${kind}`)} /><Keyboard ref={board} low={53} high={Math.min(96, fitRange(60, top)[1])} height={140} names="none" marked={marks(x, say)} style={settings.notes} /><div className="row center"><Listen on={on} onPlay={() => play([...x.midi.map((midi, i) => ({ midi, at: i, len: 1 })), { midi: x.midi, at: x.midi.length, len: 3 }], 0.45)} onStop={stop} /></div></>;
}
/** From seven flats to seven sharps. */
const MAJOR = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"], MINOR = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
function useKeyName() { const t = useT(), say = useSpoken(); return (k: number, minor = false) => `${say((minor ? MINOR : MAJOR)[k + 7])} ${minor ? t("menor", "minor") : t("mayor", "major")}`; }
function KeyTool() {
  const t = useT(), name = useKeyName(), { on, play, stop } = useSound(), [k, setK] = useState(2), x = stack(MAJOR[k + 7], "1 2 3 4 5 6 7 1", 59), example: Example = { r: x.names.join(" "), key: k };
  return <><div className="tool-row"><Slider label={t("Alteraciones", "Accidentals")} value={k} min={-7} max={7} onChange={setK} format={(v) => (v ? `${Math.abs(v)} ${v > 0 ? "♯" : "♭"}` : "0")} /><output className="big-out">{name(k)}<small>{name(k, true)}</small></output></div><StaffFigure tight example={example} label={name(k)} /><div className="row center"><Listen on={on} onPlay={() => { play(x.midi.map((midi, at) => ({ midi, at, len: 1 })), 0.4); following.begin(example, 0.4); }} onStop={stop} /></div></>;
}
function Circle() {
  const t = useT(), name = useKeyName(), say = useSpoken(), { on, play, stop } = useSound(), [k, setK] = useState(0), around = [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1], pos = (i: number, r: number) => { const a = (i * Math.PI) / 6 - Math.PI / 2; return [160 + r * Math.cos(a), 160 + r * Math.sin(a)]; }, near = (q: number) => q !== k && [1, 11].includes((((q - k) % 12) + 12) % 12), root = MAJOR[k + 7], tri = (r: string, m = "") => stack(r + m, m ? "1 b3 5" : "1 3 5", 57);
  const go = (q: number) => { setK(q); play([{ midi: tri(MAJOR[q + 7]).midi, at: 0, len: 2 }], 0.6); }, five = [MAJOR[k + 6], root, MAJOR[k + 8]].filter(Boolean), minors = [MINOR[k + 6], MINOR[k + 7], MINOR[k + 8]].filter(Boolean);
  return <div className="circle-tool"><svg viewBox="0 0 320 320" role="group" aria-label={t("Círculo de quintas", "Circle of fifths")}><circle cx="160" cy="160" r="122" /><circle cx="160" cy="160" r="78" />{around.map((q, i) => { const [x, y] = pos(i, 122), [u, v] = pos(i, 78); return <g key={q} data-key={q} role="button" tabIndex={0} aria-pressed={q === k} aria-label={name(q)} className={`${q === k ? "now" : near(q) ? "near" : ""}`} onClick={() => go(q)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(q); } }}><circle cx={x} cy={y} r="25" /><text x={x} y={y + 5}>{say(MAJOR[q + 7])}</text><circle className="minor" cx={u} cy={v} r="17" /><text className="minor" x={u} y={v + 4}>{say(MINOR[q + 7])}</text></g>; })}<text x="160" y="157" className="sum">{k ? `${Math.abs(k)} ${k > 0 ? "♯" : "♭"}` : "0"}</text></svg>
    <div><h3>{name(k)}</h3><p>{t("Relativa menor", "Relative minor")}: <b>{name(k, true)}</b></p><p>{t("Acordes mayores, IV, I y V", "Major chords, IV, I and V")}: <b>{five.map(symbolText).join(", ")}</b></p><p>{t("Acordes menores, ii, vi y iii", "Minor chords, ii, vi and iii")}: <b>{minors.map((m) => symbolText(`${m}m`)).join(", ")}</b></p><Listen on={on} label={t("Escuchar I–IV–V–I", "Listen to I–IV–V–I")} onPlay={() => play([root, five[0], five.at(-1)!, root].map((r, at) => ({ midi: tri(r).midi, at: at * 2, len: 2 })), 0.5)} onStop={stop} /></div></div>;
}
const PROGRESSIONS: [name: string, degrees: string][] = [["I–IV–V–I", "1 4 5 1"], ["I–V–vi–IV", "1 5 6m 4"], ["I–vi–IV–V", "1 6m 4 5"], ["vi–IV–I–V", "6m 4 1 5"], ["ii–V–I", "2m7 57 1maj7"], ["I–V–vi–iii–IV–I–IV–V", "1 5 6m 3m 4 1 4 5"], ["i–♭VII–♭VI–V", "1m b7 b6 5"], ["I–IV–vii°–iii–vi–ii–V–I", "1 4 7dim 3m 6m 2m 5 1"]];
function ProgressionTool() {
  const t = useT(), roots = useRoots(), { settings } = useApp(), { board, on, play, stop } = useSound(), [root, setRoot] = useState("C"), [p, setP] = useState(PROGRESSIONS[0][0]);
  const line = PROGRESSIONS.find((x) => x[0] === p)![1].split(" ").map((d) => { const m = /^(b?\d)(.*)$/.exec(d)!; return stack(root, m[1], 60).names[0].replace(/-?\d+$/, "") + m[2]; }).join(" ");
  // Each chord takes the position nearest to the one before.
  const list = useMemo(() => { let was = 64; return line.split(" ").map((s) => { const n = CHORD_BANK[s.replace(/^[A-G](?:##|bb|#|b)?/, "") as ChordId].degrees.split(" ").length, all = Array.from({ length: n * 2 }, (_, i) => ch(s, 2, i < n ? 55 : 58, i % n)).map((text) => ({ text, midi: stackOf(text) })), mean = (m: number[]) => m.reduce((a, b) => a + b, 0) / m.length, best = all.reduce((a, b) => (Math.abs(mean(b.midi) - was) < Math.abs(mean(a.midi) - was) ? b : a)); was = mean(best.midi); return { s, ...best, low: 36 + ((stack(s, "1", 60).midi[0] - 36) % 12) }; }); }, [line]);
  const example: Example = { r: list.map((x) => x.text).join(" ") };
  return <><div className="tool-row"><Pick id="root" label={t("Tonalidad", "Key")} value={root} options={roots} onChange={setRoot} /><Pick id="progression" label={t("Progresión", "Progression")} value={p} options={PROGRESSIONS.map(([n]) => ({ value: n, label: n }))} onChange={setP} /></div><p className="symbols-line">{list.map((x, i) => <button type="button" key={i} onClick={() => play([{ midi: [x.low, ...x.midi], at: 0, len: 2 }], 0.6)}>{symbolText(x.s)}</button>)}</p>
    <StaffFigure tight example={example} label={p} /><Keyboard ref={board} low={36} high={84} height={124} names="c" style={settings.notes} /><div className="row center"><Listen on={on} onPlay={() => { play(list.map((x, i) => ({ midi: [x.low, ...x.midi], at: i * 2, len: 2 })), 0.6); following.begin(example, 0.6); }} onStop={stop} /></div></>;
}
const stackOf = (text: string) => toSound({ r: text })[0].midi;
function DrillTool({ type }: ToolProps) {
  const t = useT(), [run, setRun] = useState(0), [right, setRight] = useState<number | null>(null);
  return run ? <Drill key={run} type={type as ExerciseType} level={1} n={5} onEnd={(n) => { setRight(n); setRun(0); }} /> : <div className="drill-door">{right !== null && <p aria-live="polite"><b>{right}/5</b></p>}<Button data-testid="figure-drill" onClick={() => { hush(); setRun(Date.now()); }}><Play size={16} fill="currentColor" />{right === null ? t("Practicar con cinco preguntas", "Practise with five questions") : t("Otras cinco preguntas", "Five more questions")}</Button></div>;
}
const TOOLS: Record<ToolName, (p: ToolProps) => React.ReactNode> = { wave: Wave, velocity: Velocity, harmonics: Harmonics, tuning: Tuning, pulse: Pulse, scale: ScaleTool, interval: IntervalTool, chord: ChordTool, key: KeyTool, circle: Circle, progression: ProgressionTool, drill: DrillTool };
