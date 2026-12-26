/** Performances that were kept: to hear them again, take them elsewhere or let them go. */
import { useCallback, useEffect, useRef, useState } from "react";
import { FileMusic, Pause, Play, Trash2 } from "lucide-react";
import { KEPT, type Performance } from "../../shared/performances";
import { out, synth } from "../audio";
import { midiFile } from "../engine/midifile";
import { TakePlayer } from "../engine/take";
import { useLanguage, useT } from "../i18n";
import { listen, useListen } from "../listen";
import { durationText, points } from "../music/theory";
import { useApp } from "../state";
import { Button } from "./ui";

/** Plays one kept performance at a time. */
export function useHearing() {
  const [on, setOn] = useState(""), player = useRef<TakePlayer | null>(null), other = useListen().playing;
  useEffect(() => { const p = new TakePlayer(out, () => setOn("")); player.current = p; return () => p.stop(); }, []);
  const stop = useCallback(() => { player.current?.stop(); setOn(""); }, []);
  useEffect(() => { if (other) stop(); }, [other, stop]);
  const play = useCallback(async (id: string, notes: number[] | (() => Promise<number[]>)) => { player.current?.stop(); listen.pause(); setOn(id); try { const [n] = await Promise.all([typeof notes === "function" ? notes() : notes, synth.resume()]); player.current?.play(n); } catch (e) { setOn(""); throw e; } }, []);
  return { on, play, stop };
}
export const fileName = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Nodus Harmonia";
export function PerformanceRow({ p, title, hear, onGone, children }: { p: Performance; title: string; hear: ReturnType<typeof useHearing>; onGone: (l: Performance[]) => void; children?: React.ReactNode }) {
  const t = useT(), lang = useLanguage(), { notify } = useApp(), [sure, setSure] = useState(false), f = p.facts, read = () => window.harmonia.call("performanceRead", { id: p.id }), when = new Date(p.at).toLocaleString(lang, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }), bad = (e: Error) => notify(e.message, true);
  const save = () => void read().then((n) => window.harmonia.call("fileSave", { name: `${fileName(`${title} ${new Date(p.at).toLocaleDateString("sv")}`)}.mid`, data: midiFile(n, title) })).then((x) => { if (x) notify(t("Archivo MIDI guardado", "MIDI file saved")); }).catch(bad);
  return (
    <li className="performance" data-performance={p.id} data-kind={p.kind}>
      <Button icon aria-pressed={hear.on === p.id} aria-label={`${hear.on === p.id ? t("Parar", "Stop") : t("Escuchar", "Listen")}: ${when}`} onClick={() => (hear.on === p.id ? hear.stop() : void hear.play(p.id, read).catch(bad))}>{hear.on === p.id ? <Pause size={18} /> : <Play size={18} />}</Button>
      <span><b>{when}</b><small>{[p.kind === "free" ? t("Libre", "Free") : p.kind === "stage" ? t("A tempo", "In time") : "", durationText(f.seconds), f.accuracy === undefined ? `${f.notes} ${t("notas", "notes")}` : `${points(f.accuracy)} % ${t("de las notas", "of the notes")}`, f.bpm ? `♩ = ${Math.round(f.bpm)}` : ""].filter(Boolean).join(" · ")}</small>{children}</span>
      <Button icon title={t("Guardar como archivo MIDI", "Save as a MIDI file")} aria-label={t("Guardar como archivo MIDI", "Save as a MIDI file")} onClick={save}><FileMusic size={18} /></Button>
      {sure ? <Button className="danger" autoFocus onBlur={() => setSure(false)} onClick={() => { if (hear.on === p.id) hear.stop(); void window.harmonia.call("performanceRemove", { id: p.id }).then(onGone).catch(bad); }}>{t("Borrar", "Delete")}</Button> : <Button icon aria-label={t("Borrar la grabación", "Delete the recording")} title={t("Borrar la grabación", "Delete the recording")} onClick={() => setSure(true)}><Trash2 size={18} /></Button>}
    </li>
  );
}
export function Performances({ piece, title }: { piece: string; title: string }) {
  const t = useT(), { progress } = useApp(), [list, setList] = useState<Performance[]>([]), [all, setAll] = useState(false), hear = useHearing();
  useEffect(() => { let on = true; setList([]); void window.harmonia.call("performancesOf", { piece }).then((x) => on && setList(x)).catch(() => {}); return () => { on = false; }; }, [piece, progress]);
  if (!list.length) return null;
  return <section className="performances"><div className="section-head"><h2>{t("Tus interpretaciones", "Your performances")}</h2><span className="muted">{t(`Se guardan las ${KEPT} últimas`, `The last ${KEPT} are kept`)}</span></div>
    <ul>{(all ? list : list.slice(0, 4)).map((p) => <PerformanceRow key={p.id} p={p} title={title} hear={hear} onGone={setList} />)}</ul>
    {list.length > 4 && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? t("Ver menos", "Show fewer") : t(`Ver las ${list.length}`, `Show all ${list.length}`)}</button>}</section>;
}
