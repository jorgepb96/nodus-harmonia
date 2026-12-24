/** Asks a model for a piece made to order. What comes back is checked, measured and kept in a collection. */
import { useEffect, useRef, useState } from "react";
import { FileMusic, Music4, Play, Square, WandSparkles } from "lucide-react";
import { AI_COLLECTION, STUDY_COLLECTION, type ImportedPiece } from "../../shared/api";
import { LONG, METERS, MOODS, NEW_PIECE, SECONDS, SPEEDS, STYLES, TONICS, type ComposeRequest } from "../../shared/ai/music";
import { composePiece, composing, failure, forgetHalf, halfDone, useJob } from "../ai";
import { collectionName, NameDialog } from "../components/Collections";
import { Cover } from "../components/Cover";
import { ModelPicker } from "../components/ModelPicker";
import { Level, PieceCard } from "../components/Pieces";
import { Button, Segmented } from "../components/ui";
import { useLanguage, useT, type T } from "../i18n";
import { listen } from "../listen";
import type { At } from "../music/composer";
import { durationText } from "../music/theory";
import { useApp } from "../state";
import { TECHNIQUES } from "./Library";

type Pair = [string, string];
export const STYLE_NAMES: Record<ComposeRequest["style"], Pair> = { free: ["Libre", "Free"], classical: ["Clásico", "Classical"], romantic: ["Romántico", "Romantic"], cinematic: ["Cinematográfico", "Cinematic"], jazz: ["Jazz", "Jazz"], blues: ["Blues", "Blues"], pop: ["Pop", "Pop"], folk: ["Tradicional", "Folk"], minimal: ["Minimalista", "Minimalist"], baroque: ["Barroco", "Baroque"], lullaby: ["Nana", "Lullaby"], game: ["Videojuego", "Video game"] };
export const MOOD_NAMES: Record<ComposeRequest["mood"], Pair> = { free: ["Libre", "Free"], calm: ["Tranquilo", "Calm"], melancholic: ["Melancólico", "Melancholic"], epic: ["Épico", "Epic"], joyful: ["Alegre", "Joyful"], mysterious: ["Misterioso", "Mysterious"], tender: ["Tierno", "Tender"], tense: ["Tenso", "Tense"], nostalgic: ["Nostálgico", "Nostalgic"], playful: ["Juguetón", "Playful"] };
const SPEED_NAMES: Record<ComposeRequest["tempo"], Pair> = { auto: ["El que pida la pieza", "Whatever suits it"], slow: ["Lento", "Slow"], medium: ["Medio", "Medium"], fast: ["Rápido", "Fast"] };
const IDEAS: Pair[] = [
  ["Una comarca verde al amanecer, sencilla y cálida, antes de una gran aventura", "A green countryside at dawn, simple and warm, before a great adventure"],
  ["Un barco pirata en plena tormenta, heroico y muy rítmico, en 6/8", "A pirate ship in a storm, heroic and very rhythmic, in 6/8"],
  ["Intrigas en un castillo helado, con un motivo grave que vuelve una y otra vez", "Intrigue in a frozen castle, with a low motif that keeps returning"],
  ["Un vals nostálgico y luminoso, como de película de animación", "A nostalgic, luminous waltz, like something from an animated film"],
  ["Una persecución de cine mudo, traviesa y rápida", "A silent-film chase, mischievous and quick"],
];
const stageText = (s: string | null, t: T, at?: At) => { const what = stageName(s, t); return at ? `${t(`Parte ${at.n} de ${at.of}`, `Part ${at.n} of ${at.of}`)} · ${at.name}. ${what}` : what; };
const stageName = (s: string | null, t: T) => (s === "planning" ? t("Pensando la forma de la pieza…", "Thinking out the shape of the piece…") : s === "fixing" ? t("Corrigiendo lo que no encaja…", "Correcting what does not fit…") : s === "checking" ? t("Revisando compás a compás…", "Checking bar by bar…") : s === "measuring" ? t("Midiendo la dificultad…", "Measuring the difficulty…") : t("Escribiendo la música…", "Writing the music…"));
export function Working({ text, onCancel }: { text: string; onCancel: () => void }) {
  const t = useT(), [s, setS] = useState(0);
  useEffect(() => { const id = setInterval(() => setS((x) => x + 1), 1000); return () => clearInterval(id); }, []);
  return <div className="working"><i className="notes-spin" aria-hidden="true"><b /><b /><b /></i><p role="status">{text}</p><small className="muted num" aria-hidden="true">{durationText(s)}</small><Button onClick={onCancel}><Square size={14} />{t("Cancelar", "Cancel")}</Button></div>;
}
export const changeOf = (p: ImportedPiece, change: "easier" | "harder" | "other"): Partial<ComposeRequest> => ({ ...p.ai!.request, base: p.ai!.piece, change, level: change === "other" ? p.ai!.request.level : Math.max(1, Math.min(10, p.analysis.level + (change === "easier" ? -1 : 1))) });
const baseTitle = (base: string) => { try { return String((JSON.parse(base) as { title: string }).title); } catch { return ""; } };
// What was being written is still there on coming back.
let draft: ComposeRequest | null = null, into = AI_COLLECTION;

export function Composer({ preset, collection }: { preset?: Partial<ComposeRequest>; collection?: string }) {
  const { settings, profile, progress, setProgress, shelf, go, notify } = useApp(), t = useT(), lang = useLanguage(), job = useJob(composing), model = settings.ai.composer;
  const [r, setR] = useState<ComposeRequest>(() => ({ ...NEW_PIECE, level: Math.max(1, Math.min(10, Math.round(profile.overall))), ...(preset ? {} : draft), ...preset, language: lang })), [target, setTarget] = useState(() => { const id = collection ?? (preset?.kind === "study" ? STUDY_COLLECTION : into); return progress.collections.some((c) => c.id === id) || id === STUDY_COLLECTION ? id : AI_COLLECTION; }), [naming, setNaming] = useState(false), out = useRef<HTMLDivElement>(null);
  const set = (p: Partial<ComposeRequest>) => setR((x) => ({ ...x, ...p })), study = r.kind === "study";
  useEffect(() => { if (!preset) { draft = r; into = target; } }, [r, target, preset]);
  const half = job.busy ? null : halfDone({ ...r, language: lang }, model), made = progress.imports.filter((i) => i.ai), last = made.find((i) => i.id === job.result), found = last && shelf.byVersion.get(last.id);
  useEffect(() => { if (job.result && !job.busy) document.querySelector("[data-made]")?.scrollIntoView({ block: "center" }); else if (job.busy || job.error) out.current?.scrollIntoView({ block: "nearest" }); }, [job.busy, job.result, job.error]);
  const start = () => { if (model) void composePiece({ ...r, language: lang }, model, setProgress, target); };
  const select = <V extends string | number>(id: string, label: string, value: V, options: [V, string][], on: (v: V) => void) => <label className="field"><span>{label}</span><select data-ask={id} value={value} onChange={(e) => on((typeof value === "number" ? Number(e.target.value) : e.target.value) as V)}>{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>;
  const names = <K extends string>(o: Record<K, Pair>, order: readonly K[]) => order.map((k) => { const n: Pair = o[k]; return [k, t(...n)] as [K, string]; });
  const shelves = [...progress.collections.map((c) => [c.id, collectionName(c, t)] as [string, string]), ...[AI_COLLECTION, STUDY_COLLECTION].filter((id) => !progress.collections.some((c) => c.id === id)).map((id) => [id, collectionName({ id, name: "" }, t)] as [string, string]), ["+", t("Nueva colección…", "New collection…")] as [string, string]];
  return (
    <main className="page composer">
      <header className="page-head"><div><h1>{t("Compositor IA", "AI Composer")}</h1><p className="muted">{t("Describe una pieza y un modelo la escribe para ti. La app revisa cada compás, mide su dificultad real y la guarda lista para practicar.", "Describe a piece and a model writes it for you. The app checks every bar, measures its real difficulty and saves it ready to practise.")}</p></div></header>
      <form className="card ask" onSubmit={(e) => { e.preventDefault(); start(); }}>
        {r.base && <p className="ask-base"><WandSparkles size={17} />{r.change === "easier" ? t("Una versión más fácil de", "An easier version of") : r.change === "harder" ? t("Una versión más difícil de", "A harder version of") : t("Otra distinta, a partir de", "A different one, starting from")} «{baseTitle(r.base)}»<button type="button" className="link" onClick={() => set({ base: undefined, change: undefined })}>{t("Empezar una nueva", "Start a new one")}</button></p>}
        {r.passage && <p className="ask-base"><WandSparkles size={17} />{t("Un estudio para los compases que se te resisten", "A study for the bars that trip you up")}<button type="button" className="link" onClick={() => set({ passage: undefined })}>{t("Quitar", "Remove")}</button></p>}
        <label className="field idea"><span>{study ? t("¿Qué quieres trabajar?", "What do you want to work on?") : t("¿Qué quieres tocar?", "What do you want to play?")}</span><textarea rows={3} maxLength={2000} value={r.idea} placeholder={t("Por ejemplo: algo épico y sereno, como una película de fantasía", "For example: something epic and serene, like a fantasy film")} onChange={(e) => set({ idea: e.target.value })} /></label>
        {!study && !r.base && <div className="ideas-row" role="group" aria-label={t("Ideas", "Ideas")}>{IDEAS.map((x) => <button type="button" key={x[1]} onClick={() => set({ idea: t(...x) })}>{t(...x)}</button>)}</div>}
        <p className="muted small">{t("Puedes nombrar una película, una serie o un juego: la música será nueva, con su ambiente. Si tienes la partitura original, impórtala.", "You can name a film, a series or a game: the music will be new, in its spirit. If you have the original score, import it.")} <button type="button" className="link" onClick={() => go({ at: "library", only: "mine" })}>{t("Ir a mis partituras", "Go to my scores")}</button></p>
        <div className="ask-main"><label className="field"><span>{t("Dificultad", "Difficulty")}: <b>{r.level}</b>/10{Math.round(profile.overall) === r.level ? ` · ${t("tu nivel", "your level")}` : ""}</span><input type="range" min={1} max={10} value={r.level} data-ask="level" onChange={(e) => set({ level: Number(e.target.value) })} /></label>
          <div className="field"><span>{t("Manos", "Hands")}</span><Segmented label={t("Manos", "Hands")} value={r.hands} onChange={(hands) => set({ hands })} options={[{ value: "L", label: t("Izquierda", "Left") }, { value: "both", label: t("Ambas", "Both") }, { value: "R", label: t("Derecha", "Right") }]} /></div>
          <div className="field"><span>{t("Duración", "Length")}</span><Segmented label={t("Duración", "Length")} value={r.seconds} onChange={(seconds) => set({ seconds })} options={SECONDS.map((n) => ({ value: n as number, label: n < 60 ? `${n} s` : `${n / 60} min` }))} /></div></div>
        {r.seconds >= LONG && <p className="muted small">{t("Las piezas largas se escriben por partes: primero un plan y luego cada sección. Tardan varios minutos y hacen más consultas al modelo, así que cuestan más.", "Long pieces are written in parts: first a plan and then each section. They take several minutes and ask the model more times, so they cost more.")}</p>}
        <div className="ask-grid">
          {select("style", t("Estilo", "Style"), r.style, names(STYLE_NAMES, STYLES), (style) => set({ style }))}
          {select("mood", t("Carácter", "Mood"), r.mood, names(MOOD_NAMES, MOODS), (mood) => set({ mood }))}
          {select("tempo", t("Tempo", "Tempo"), r.tempo, names(SPEED_NAMES, SPEEDS), (tempo) => set({ tempo }))}
          {select("meter", t("Compás", "Time signature"), r.meter, METERS.map((m) => [m, m === "auto" ? t("Automático", "Automatic") : m]), (meter) => set({ meter }))}
          {select("tonic", t("Tonalidad", "Key"), r.tonic, [["auto", t("Automática", "Automatic")], ...TONICS.map((k) => [k, tonicName(k, settings.notes)] as [ComposeRequest["tonic"], string])], (tonic) => set({ tonic }))}
          {select("mode", t("Modo", "Mode"), r.mode, [["auto", t("Automático", "Automatic")], ["major", t("Mayor", "Major")], ["minor", t("Menor", "Minor")]], (mode) => set({ mode }))}
          {select("focus", t("Qué quieres entrenar", "What to train"), r.focus, [["", t("Nada en especial", "Nothing special")], ...(["stepwise", "scales", "arpeggios", "chords", "octaves", "leaps", "fast", "independence"] as const).map((k) => [k, t(...TECHNIQUES[k])] as [ComposeRequest["focus"], string])], (focus) => set({ focus }))}
          {select("collection", t("Guardar en", "Save in"), target, shelves, (v) => (v === "+" ? setNaming(true) : setTarget(v)))}
        </div>
        <ModelPicker feature="composer" />
        <div ref={out}>{job.busy ? <Working text={stageText(job.stage, t, job.at)} onCancel={composing.cancel} /> : <div className="row"><Button type="submit" primary className="big" disabled={!model || (!r.idea.trim() && !r.base && !r.passage && r.style === "free" && r.mood === "free" && !r.focus)} data-testid="compose"><WandSparkles size={18} />{half ? t(`Seguir donde se quedó (${half.done} de ${half.of})`, `Go on from where it stopped (${half.done} of ${half.of})`) : t("Componer", "Compose")}</Button>{half && <button type="button" className="link" onClick={() => { forgetHalf(); composing.set({ error: "" }); }}>{t("Empezar de cero", "Start from scratch")}</button>}</div>}
          {job.error && <p role="alert" className="bad">{failure(job.error, t)}</p>}</div>
      </form>
      {last && found && <section className="card made" data-made={last.id}><Cover work={found.work} size="m" eager /><div><h2>{last.title}</h2><p>{last.ai!.note}</p><p className="row"><Level n={last.analysis.level} /><span className="muted">{durationText(last.analysis.seconds)} · {last.analysis.bars} {t("compases", "bars")}{last.analysis.level !== last.ai!.request.level ? ` · ${t("pedías nivel", "you asked for level")} ${last.ai!.request.level}` : ""}</span></p>
        <div className="row"><Button primary onClick={() => go({ at: "practice", version: last.id })}><Play size={17} fill="currentColor" />{t("Practicar", "Practise")}</Button><Button onClick={() => void listen.open(found, "full", [found])}><Music4 size={17} />{t("Escuchar", "Listen")}</Button><Button onClick={() => go({ at: "piece", work: last.id })}><FileMusic size={17} />{t("Ver ficha", "See its page")}</Button></div>
        <div className="row">{(["easier", "harder", "other"] as const).map((c) => <Button key={c} data-change={c} onClick={() => { composing.clear(); go({ at: "composer", preset: changeOf(last, c), collection: target }); }}>{c === "easier" ? t("Más fácil", "Easier") : c === "harder" ? t("Más difícil", "Harder") : t("Otra distinta", "A different one")}</Button>)}</div></div></section>}
      {made.length > 0 && <section><div className="section-head"><h2>{t("Tus piezas", "Your pieces")}</h2><button type="button" className="link" onClick={() => go({ at: "library", collection: AI_COLLECTION })}>{t("Ver la colección", "See the collection")}</button></div><div className="shelf-grid">{made.slice(0, 12).flatMap((i) => { const f = shelf.byVersion.get(i.id); return f ? [<PieceCard key={i.id} found={f} queue={[f]} />] : []; })}</div></section>}
      {naming && <NameDialog title={t("Nueva colección", "New collection")} onClose={() => setNaming(false)} onSave={(name) => { setNaming(false); void window.harmonia.call("collectionSave", { name }).then((x) => { setProgress(x.progress); setTarget(x.id); }).catch((e: Error) => notify(e.message, true)); }} />}
    </main>
  );
}
const SOLFA: Record<string, string> = { C: "Do", D: "Re", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
const tonicName = (k: string, names: string) => (names === "names" ? SOLFA[k[0]] : k[0]) + k.slice(1).replace("#", "♯").replace("b", "♭");
