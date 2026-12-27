/** Scales, arpeggios, chords, accompaniments, coordination, rhythm and reading: every study is written on the spot and judged like a piece. */
import { MAX_STARS } from "../../shared/stars";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Dices, Eye, Hand, Layers, List, ListMusic, Mountain, Pause, Play, Sparkles, SlidersHorizontal, Split, Timer, TrendingUp } from "lucide-react";
import { drawing } from "../components/ScoreView";
import { useExample } from "../components/Staff";
import { originOf, titleOf } from "../components/Cover";
import { Dropdown } from "../components/Dropdown";
import { Level } from "../components/Pieces";
import { STAGES } from "../music/course";
import { PlateThumb } from "../components/Plate";
import { PLATES, PLATE_OF } from "../plates";
import { Button, Segmented, Stars } from "../components/ui";
import { startFor } from "../engine/coach";
import { useLanguage, useT } from "../i18n";
import { listen, useListen } from "../listen";
import { useLine } from "../following";
import { fitsIn } from "../engine/fit";
import { CHORD_NAMES, COORD_NAMES, FAMILIES, FAMILY_NAMES, FAMILY_WHY, FIVE_NAMES, isMinorLoop, keyName, KEY_ORDER, LOOP_NAMES, nextStudy, OCTAVES, programme, READ_LEVELS, RHYTHM_LEVELS, SCALE_NAMES, studyFound, STYLE_NAMES, type ChordKind, type Family, type FiveKind, type LoopKind, type ScaleKind, type StyleKind } from "../music/studies";
import { durationText } from "../music/theory";
import { useApp } from "../state";
import { Demos } from "../components/Demo";

type Pair = [string, string];
const ICON: Record<Family, typeof Hand> = { five: Hand, scale: TrendingUp, arp: Mountain, chord: Layers, prog: ListMusic, coord: Split, rhythm: Timer, read: Eye };
interface Pick { pc: number; scale: ScaleKind; oct: number; move: "p" | "c"; fig: number; arp: ChordKind; arpOct: number; arpFig: number; five: FiveKind; mode: "M" | "m"; fiveFig: number; chord: ChordKind; how: "block" | "broken"; loop: LoopKind; style: StyleKind; coord: number; level: { read: number; rhythm: number }; seed: number }
const seed = () => Math.floor(Math.random() * 1e6);
// What was chosen is still there on coming back from the score.
let kept: { family: Family | null; p: Pick } = { family: null, p: { pc: 0, scale: "major", oct: 1, move: "p", fig: 1, arp: "", arpOct: 1, arpFig: 1, five: "step", mode: "M", fiveFig: 1, chord: "", how: "block", loop: "pop", style: "whole", coord: 0, level: { read: 0, rhythm: 0 }, seed: seed() } };
const idOf = (f: Family, p: Pick) => ({ five: `st.five.${p.five}.${p.pc}.${p.mode}.${p.move}.${p.fiveFig}`, scale: `st.scale.${p.scale}.${p.pc}.${p.oct}.${p.oct > 2 ? "p" : p.move}.${p.fig}`, arp: `st.arp.${p.arp}.${p.pc}.${p.arpOct}.${p.arpFig}`, chord: `st.chord.${p.chord}.${p.pc}.${p.how}`, prog: `st.prog.${p.loop}.${p.style}.${p.pc}`, coord: `st.coord.${p.coord}.${p.pc}`, rhythm: `st.rhythm.${p.level.rhythm}.${p.seed}`, read: `st.read.${p.level.read}.${p.seed}` })[f];
/** The controls that lead to a study, to open it from the programme. */
function pickOf(id: string, p: Pick): Pick {
  const [, f, a, b, c, d, e] = id.split(".");
  switch (f) {
    case "five": return { ...p, five: a as FiveKind, pc: Number(b), mode: c as "M", move: d as "p", fiveFig: Number(e) }; case "scale": return { ...p, scale: a as ScaleKind, pc: Number(b), oct: Number(c), move: d as "p", fig: Number(e) }; case "arp": return { ...p, arp: a as ChordKind, pc: Number(b), arpOct: Number(c), arpFig: Number(d) };
    case "chord": return { ...p, chord: a as ChordKind, pc: Number(b), how: c as "block" }; case "prog": return { ...p, loop: a as LoopKind, style: b as StyleKind, pc: Number(c) }; case "coord": return { ...p, coord: Number(a), pc: Number(b) }; case "rhythm": return { ...p, level: { ...p.level, rhythm: Number(a) }, seed: Number(b) }; case "read": return { ...p, level: { ...p.level, read: Number(a) }, seed: Number(b) }; default: return p;
  }
}
const tones = (k: ChordKind) => (["7", "maj7", "m7", "dim7", "m7b5"].includes(k) ? 4 : 3);

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
/** The list of what there is, or one study: the same two steps as the theory. */
export function Technique({ family, study }: { family?: Family; study?: string }) {
  return study && studyFound(study) ? <Study id={study} /> : <Index family={family} key={family} />;
}
/** Starts a study as suits the player's level. */
function useOpen() {
  const { profile, go } = useApp();
  return (x: string, o: { listen?: boolean } = {}) => { const g = studyFound(x)!, s = startFor(profile, g.version); go({ at: "practice", version: x, ...(o.listen ? { mode: "listen" as const, speed: 1 } : { mode: s.mode, hands: s.hands, speed: s.speed }) }); };
}
function Index({ family }: { family?: Family }) {
  const { profile, marks, go } = useApp(), t = useT(), lang = useLanguage(), stars = marks.stars, open = useOpen(), plan = useMemo(() => programme(), []), next = useMemo(() => studyFound(nextStudy(stars, profile.overall, Math.floor(Date.now() / 864e5)))!, [stars, profile.overall]), due = next.version.id;
  const [f, setF] = useState<Family>(family ?? kept.family ?? (due.split(".")[1] as Family)); useEffect(() => { kept = { ...kept, family: f }; }, [f]);
  const of = (x: Family) => plan.filter((y) => y.split(".")[1] === x), full = (l: string[]) => l.filter((y) => stars.get(y) === MAX_STARS).length, got = full(plan), made = f === "read" || f === "rhythm", own = f === "read" ? Math.min(READ_LEVELS, Math.max(1, Math.round(profile.reading?.level ?? profile.overall))) : Math.min(RHYTHM_LEVELS, Math.max(1, Math.round(profile.rhythm.level)));
  // In the order of the programme, under the same stages as the course.
  const steps = STAGES.map((s, i) => ({ s, list: made ? [] : of(f).filter((x) => { const l = studyFound(x)!.version.level; return l <= s.levels[1] && l > (STAGES[i - 1]?.levels[1] ?? 0); }) })).filter((x) => x.list.length);
  const range = (l: string[]) => { const n = l.map((x) => studyFound(x)!.version.level), a = Math.min(...n), b = Math.max(...n); return a === b ? `${t("Nivel", "Level")} ${a}` : `${t("Niveles", "Levels")} ${a}–${b}`; };
  const best = (n: number) => { let m: number | undefined; for (const [k, v] of stars) if (k.startsWith(`st.${f}.${n}.`)) m = Math.max(m ?? 0, v); return m; };
  const row = (x: string, name: string, small: string, n: number | undefined, level?: number, tag = x === due ? t("Te toca", "Up next") : "") => <li key={x}><button type="button" data-open={x} className={tag ? "next" : ""} onClick={() => go({ at: "technique", study: x })}><span className={`tick ${n === MAX_STARS ? "on" : ""}`} aria-hidden="true">{n === MAX_STARS && <Check size={14} />}</span><span className="two-lines"><b>{name}</b><small>{small}</small></span>{tag ? <small className="due">{tag}</small> : level ? <Level n={level} /> : null}{n !== undefined && <Stars n={n} size={13} />}</button></li>;
  return (
    <main className="page technique">
      <header className="page-head"><div><h1>{t("Técnica y lectura", "Technique and reading")}</h1><p className="muted">{t("Escalas, arpegios, acordes, ritmo y lectura en todas las tonalidades. La app escribe cada estudio, marca los dedos y corrige lo que tocas.", "Scales, arpeggios, chords, rhythm and reading in every key. The app writes each study, marks the fingers and corrects what you play.")}</p></div>
        <div className="course-sum"><strong>{got}<small>/{plan.length}</small></strong><div className="bar"><i style={{ width: `${(100 * got) / plan.length}%` }} /></div><Button primary data-testid="warm-up" title={`${titleOf(next.work, lang)} · ${originOf(next.work, lang)}`} onClick={() => open(due)}>{t("Calentamiento de hoy", "Today’s warm-up")}<ArrowRight size={17} /></Button></div></header>
      <div className="stages families" role="tablist" aria-label={t("Tipos de estudio", "Kinds of study")}>{FAMILIES.map((x) => { const I = ICON[x], all = of(x), n = full(all); return <button type="button" role="tab" key={x} data-family={x} aria-selected={x === f} onClick={() => setF(x)}><img src={`plates/${PLATE_OF.technique[x]}.webp`} alt="" loading="lazy" decoding="async" style={{ objectPosition: PLATES[PLATE_OF.technique[x]].at }} /><b><I size={17} aria-hidden="true" />{t(...FAMILY_NAMES[x])}</b>{all.length > 0 ? <><i className="track"><i style={{ width: `${(100 * n) / all.length}%` }} /></i><small>{n}/{all.length} {t("estudios", "studies")}</small></> : <small className="always">{t("Siempre nuevos", "Always new")}</small>}</button>; })}</div>
      <div className="row spread lead-row"><PlateThumb of="technique" id={f} /><p className="lead">{t(...FAMILY_WHY[f])}</p>{!made && <Button data-testid="own-study" onClick={() => go({ at: "technique", study: idOf(f, kept.p) })}><SlidersHorizontal size={16} />{t("Hazte uno a medida", "Make one to order")}</Button>}</div>
      <div className="theory-parts">{made ? <section className="theory-part"><header><span className="module-n">1</span><div><h2>{t("Por niveles", "By level")}</h2><p>{t("Cada vez que entras hay música distinta.", "There is different music every time you come in.")}</p></div></header><ol>{Array.from({ length: f === "read" ? READ_LEVELS : RHYTHM_LEVELS }, (_, i) => { const id = `st.${f}.${i + 1}.${kept.p.seed}`; return row(id, `${t("Nivel", "Level")} ${i + 1}`, originOf(studyFound(id)!.work, lang), best(i + 1), undefined, i + 1 === own ? t("Tu nivel", "Your level") : ""); })}</ol></section>
        : steps.map(({ s, list }, i) => { const n = full(list); return <section className="theory-part" key={s.n} data-part={s.n}><header><span className="module-n">{n === list.length ? <Check size={19} /> : i + 1}</span><div><h2>{t(s.es, s.en)}</h2><p>{range(list)}</p></div><small>{n}/{list.length}</small></header><ol>{list.map((x) => { const g = studyFound(x)!; return row(x, titleOf(g.work, lang), originOf(g.work, lang), stars.get(x), g.version.level); })}</ol></section>; })}</div>
      <Demos first={f === "scale" || f === "arp" ? "thumb" : f === "chord" ? "relax" : f === "prog" ? "pedal" : "hand"} key={f} />
    </main>
  );
}
function Study({ id }: { id: string }) {
  const { marks, go, stay, notify, settings } = useApp(), t = useT(), lang = useLanguage(), playing = useListen(), open = useOpen(), f = id.split(".")[1] as Family, p = pickOf(id, kept.p), stars = marks.stars, top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { kept = { family: f, p }; }); useEffect(() => { top.current?.focus({ preventScroll: true }); }, []);
  // Another choice is another study in the same place, and going back leaves for the list.
  const set = (x: Partial<Pick>) => stay({ at: "technique", study: idOf(f, { ...p, ...x }) }), turn = (study: string) => { stay({ at: "technique", study }); document.querySelector(".content")?.scrollTo({ top: 0 }); };
  const found = studyFound(id)!, v = found.version, mine = useMemo(() => programme().filter((x) => x.split(".")[1] === f), [f]), at = mine.indexOf(id), before = at > 0 ? mine[at - 1] : undefined, after = at < 0 ? undefined : mine[at + 1], name = (x: string) => titleOf(studyFound(x)!.work, lang);
  const minor = f === "five" ? p.mode === "m" : f === "scale" ? ["minor", "harmonic", "melodic", "pentaminor", "blues"].includes(p.scale) : f === "prog" ? isMinorLoop(p.loop) : f === "arp" ? p.arp[0] === "m" && p.arp !== "maj7" : f === "chord" ? p.chord[0] === "m" && p.chord !== "maj7" : false;
  const choose = <K extends string>(label: Pair, value: K, names: Record<K, Pair>, on: (k: K) => void, name: string) => <Dropdown id={name} label={t(...label)} value={value} onChange={on} options={(Object.keys(names) as K[]).map((k) => ({ value: k, name: capital(t(...(names[k] as Pair))) }))} />;
  const levels = (n: number, value: number, on: (v: number) => void) => <Segmented label={t("Nivel", "Level")} value={value} onChange={on} options={Array.from({ length: n }, (_, i) => ({ value: i + 1, label: String(i + 1) }))} />;
  const move = <Segmented label={t("Dirección de las manos", "Direction of the hands")} value={p.move} onChange={(x) => set({ move: x })} options={[{ value: "p", label: t("En paralelo", "Parallel") }, { value: "c", label: t("En espejo", "Mirrored"), disabled: f === "scale" && p.oct > 2 }] as { value: "p" | "c"; label: string }[]} />;
  const octs = (list: number[], value: number, on: (n: number) => void) => <Segmented label={t("Octavas", "Octaves")} value={value} onChange={on} options={list.map((n) => { const x = studyFound(idOf(f, f === "arp" ? { ...p, arpOct: n } : { ...p, oct: n }))?.version; return { value: n, disabled: Boolean(x && n > list[0] && !fitsIn(x, settings.piano)), label: n === 1 ? t("1 octava", "1 octave") : t(`${n} octavas`, `${n} octaves`) }; })} />;
  const FIG: Record<number, string> = { 1: t("Negras", "Quarters"), 2: t("Corcheas", "Eighths"), 3: t("Tresillos", "Triplets"), 4: t("Semicorcheas", "Sixteenths") }, figs = (list: number[], value: number, on: (n: number) => void) => <Segmented label={t("Figuras", "Note lengths")} value={value} onChange={on} options={list.map((n) => ({ value: n, label: FIG[n] }))} />;
  const hear = playing.found?.version.id === id && playing.playing, best = stars.get(id), label = (x: string, y: ReactNode) => <div className="field"><span>{x}</span>{y}</div>;
  return (
    <main className="page technique study-page">
      <nav className="row spread"><button type="button" className="link" data-testid="technique-index" onClick={() => go({ at: "technique", family: f })}><List size={17} />{t("Todos los estudios", "All studies")}</button><span className="muted small">{t(...FAMILY_NAMES[f])}{at >= 0 ? ` · ${at + 1}/${mine.length}` : ""}</span></nav>
        <section className="tech-card" aria-label={t(...FAMILY_NAMES[f])} data-study={id}>
          <div className="tech-head"><div className="tech-title"><h1 ref={top} tabIndex={-1}>{titleOf(found.work, lang)}</h1><p className="muted">{originOf(found.work, lang)}</p><p className="row"><Level n={v.level} /><span className="muted">{durationText(v.seconds)} · {v.bars} {t("compases", "bars")}</span>{best !== undefined && <Stars n={best} />}</p></div>
            <div className="row wrap"><Button primary className="big" data-testid="study" onClick={() => open(id)}><Play size={17} fill="currentColor" />{t("Practicar", "Practise")}</Button>{f !== "read" && <Button onClick={() => { if (hear) listen.pause(); else void listen.open(found, "full", [found]).catch((e: Error) => notify(e.message, true)); }}>{hear ? <Pause size={17} /> : <Play size={17} />}{t("Escuchar", "Listen")}</Button>}
              {(f === "read" || f === "rhythm") && <Button data-testid="another" onClick={() => set({ seed: seed() })}><Dices size={17} />{t("Otra distinta", "A different one")}</Button>}{f === "prog" && <Button data-testid="jam" title={t("La app toca los acordes en bucle y tú inventas encima", "The app loops the chords and you make something up on top")} onClick={() => open(id.replace("st.prog", "st.jam"), { listen: true })}><Sparkles size={17} />{t("Improvisar encima", "Improvise over it")}</Button>}</div></div>
          <StudyFigure id={id} label={titleOf(found.work, lang)} hidden={f === "read"} />
            {f === "prog" && <p className="muted small">{p.loop === "blues" ? t(`Para improvisar: la escala de blues de ${keyName(p.pc)[0]}. Empieza con tres notas y deja huecos.`, `To improvise: the ${keyName(p.pc)[1]} blues scale. Start with three notes and leave gaps.`) : minor ? t(`Para improvisar: la pentatónica menor de ${keyName(p.pc, true)[0]}. Empieza con tres notas y deja huecos.`, `To improvise: the ${keyName(p.pc, true)[1]} minor pentatonic. Start with three notes and leave gaps.`) : t(`Para improvisar: la pentatónica mayor de ${keyName(p.pc)[0]}. Empieza con tres notas y deja huecos.`, `To improvise: the ${keyName(p.pc)[1]} major pentatonic. Start with three notes and leave gaps.`)}</p>}
          <div className="panel tech-options"><h2>{f === "read" || f === "rhythm" ? t("Elige el nivel", "Choose the level") : t("Hazlo a tu medida", "Make it your own")}</h2><div className="tech-pick">
            {f === "scale" && choose(["Escala", "Scale"], p.scale, SCALE_NAMES, (scale) => set({ scale }), "scale")}{f === "arp" && choose(["Acorde", "Chord"], p.arp, CHORD_NAMES, (arp) => set({ arp, arpFig: p.arpFig > 2 ? (tones(arp) === 4 ? 4 : 3) : p.arpFig }), "arp")}{f === "chord" && choose(["Acorde", "Chord"], p.chord, CHORD_NAMES, (chord) => set({ chord }), "chord")}
            {f === "five" && choose(["Dibujo", "Pattern"], p.five, FIVE_NAMES, (five) => set({ five }), "five")}{f === "prog" && <>{choose(["Acordes", "Chords"], p.loop, LOOP_NAMES, (loop) => set({ loop }), "loop")}{choose(["Estilo", "Style"], p.style, STYLE_NAMES, (style) => set({ style }), "style")}</>}{f === "coord" && choose(["Ejercicio", "Exercise"], String(p.coord), Object.fromEntries(COORD_NAMES.map((n, i) => [String(i), n])) as Record<string, Pair>, (x) => set({ coord: Number(x) }), "coord")}
            {f === "read" && label(t("Nivel", "Level"), levels(READ_LEVELS, p.level.read, (read) => set({ level: { ...p.level, read }, seed: seed() })))}{f === "rhythm" && label(t("Nivel", "Level"), levels(RHYTHM_LEVELS, p.level.rhythm, (rhythm) => set({ level: { ...p.level, rhythm }, seed: seed() })))}
          </div>
          {f !== "read" && f !== "rhythm" && <div className="keys-row" role="radiogroup" aria-label={t("Tonalidad", "Key")}>{KEY_ORDER.map((pc) => { const s = stars.get(idOf(f, { ...p, pc })); return <button type="button" role="radio" key={pc} aria-checked={pc === p.pc} data-pc={pc} className={s === MAX_STARS ? "done" : s ? "some" : ""} onClick={() => set({ pc })}>{t(...keyName(pc, minor))}{s !== undefined && <i aria-label={t(`${s} de 5 estrellas`, `${s} of 5 stars`)} />}</button>; })}</div>}
          <div className="row wrap">{f === "five" && <><Segmented label={t("Modo de la tonalidad", "Major or minor")} value={p.mode} onChange={(mode) => set({ mode })} options={[{ value: "M", label: t("Mayor", "Major") }, { value: "m", label: t("Menor", "Minor") }] as { value: "M" | "m"; label: string }[]} />{move}{figs([1, 2], p.fiveFig, (fiveFig) => set({ fiveFig }))}</>}
            {f === "scale" && <>{figs([1, 2, 3, 4], p.fig, (fig) => set({ fig, oct: OCTAVES[fig].includes(p.oct) ? p.oct : OCTAVES[fig][0] }))}{octs(OCTAVES[p.fig], p.oct, (oct) => set({ oct }))}{move}</>}{f === "arp" && <>{figs([1, 2, tones(p.arp) === 4 ? 4 : 3], p.arpFig, (arpFig) => set({ arpFig }))}{octs([1, 2], p.arpOct, (arpOct) => set({ arpOct }))}</>}
            {f === "chord" && <Segmented label={t("Forma de tocarlo", "How to play it")} value={p.how} onChange={(how) => set({ how })} options={[{ value: "block", label: t("Notas a la vez", "Together") }, { value: "broken", label: t("Nota a nota", "Note by note") }] as { value: "block" | "broken"; label: string }[]} />}</div></div>
        </section>
      {(before || after) && <footer className="theory-foot">{before ? <Button data-testid="study-before" onClick={() => turn(before)}><ArrowLeft size={17} /><span className="clip">{name(before)}</span></Button> : <span />}{after ? <Button data-testid="study-after" onClick={() => turn(after)}><span className="clip">{name(after)}</span><ArrowRight size={17} /></Button> : <span />}</footer>}
    </main>
  );
}
/** The study itself. New music to read stays covered until it is time to play it. */
function StudyFigure({ id, label, hidden }: { id: string; label: string; hidden: boolean }) {
  const t = useT(), { got, failed } = useExample({ study: id }, 900), ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (got && !hidden) ref.current?.replaceChildren(...got.pages.map(drawing)); }, [got, hidden]);
  const { found, playing } = useListen(); useLine(ref, got?.model ?? null, playing && !hidden && found?.version.id === id, () => listen.player.position);
  if (hidden) return <p className="covered"><Eye size={20} />{t("La partitura se descubre al empezar, para que la leas de verdad por primera vez.", "The score is uncovered when you start, so that you really read it for the first time.")}</p>;
  return <div className="staff-figure study-figure" role="img" aria-label={label} data-ready={got !== null}>{failed ? <p role="alert">{t("No se pudo dibujar este estudio.", "This study could not be drawn.")}</p> : <div ref={ref} className="sheet" />}</div>;
}
