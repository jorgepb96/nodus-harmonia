/** Writing on a score: what is offered for the note or the bars that were touched, and the list of all that is written. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, FileDown, Hand, MessageSquareText, Play, Printer, Trash2, TriangleAlert, X } from "lucide-react";
import { hardTurns, NOTE_LENGTH, type Annotation, type NewAnnotation } from "../../shared/annotations";
import type { ImportedPiece } from "../../shared/api";
import { rangeFor } from "../engine/fit";
import { noteKey } from "../engine/pencil";
import type { ScoreModel } from "../engine/model";
import { useLanguage, useT, type T } from "../i18n";
import { noteName } from "../music/theory";
import type { Version, Work } from "../music/library";
import { rightsOf } from "../music/rights";
import { paper, type PaperAsk } from "../paper";
import { useApp, type Route } from "../state";
import { authorOf, titleOf } from "./Cover";
import { fileName } from "./Performances";
import { Button, Modal, Segmented, Switch } from "./ui";

export function useNotes(piece: string | undefined) {
  const { progress, setProgress, notify } = useApp(), notes = useMemo(() => progress.notes.filter((n) => n.piece === piece), [progress.notes, piece]), bad = (e: Error) => notify(e.message, true);
  return { notes, save: (n: Omit<NewAnnotation, "piece">) => void window.harmonia.call("noteSave", { ...n, piece: piece! }).then((x) => setProgress(x.progress)).catch(bad), remove: (id: string) => void window.harmonia.call("noteRemove", { id }).then(setProgress).catch(bad) };
}
export const barsText = (n: { from: number; to: number }, t: T) => (n.from === n.to ? t(`Compás ${n.from + 1}`, `Bar ${n.from + 1}`) : t(`Compases ${n.from + 1} a ${n.to + 1}`, `Bars ${n.from + 1} to ${n.to + 1}`));
export type Target = { note: string } | { from: number; to: number };

/** Under the score while the pencil is out. */
export function PencilBar({ piece, model, target, onClose, onClear }: { piece: string; model: ScoreModel; target: Target | null; onClose: () => void; onClear: () => void }) {
  const t = useT(), lang = useLanguage(), { settings } = useApp(), { notes, save, remove } = useNotes(piece), [writing, setWriting] = useState<"text" | "passage" | null>(null), [text, setText] = useState(""), field = useRef<HTMLInputElement>(null), key = JSON.stringify(target);
  useEffect(() => { setWriting(null); setText(""); }, [key]); useEffect(() => { if (writing) field.current?.focus(); }, [writing]);
  const note = target && "note" in target ? model.notes.find((n) => n.id === target.note) : undefined, own = note && notes.find((n) => n.kind === "finger" && n.note === noteKey(model, note)), bars = target && "from" in target ? target : null;
  const finger = (f: number) => { if (!note) return; const b = model.measures[note.m].written; if (own?.finger === f) return; save({ kind: "finger", from: b, to: b, note: noteKey(model, note), finger: f }); };
  const act = useRef(finger); act.current = finger; const on = note !== undefined;
  useEffect(() => { if (!on) return; const k = (e: KeyboardEvent) => { if (/^[1-5]$/.test(e.key) && !(e.target as HTMLElement).closest("input,textarea")) { e.preventDefault(); act.current(Number(e.key)); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [on]);
  const here = bars ? notes.filter((n) => n.kind !== "finger" && n.from <= bars.to && n.to >= bars.from) : [], hard = bars && here.find((n) => n.kind === "hard" && n.from === bars.from && n.to === bars.to);
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (!bars || !writing || !text.trim()) return; save({ kind: writing, from: bars.from, to: writing === "text" ? bars.from : bars.to, text: text.trim() }); setWriting(null); setText(""); };
  return (
    <div className="pencil-bar" role="group" aria-label={t("Anotar", "Annotate")} data-target={note ? "note" : bars ? "bars" : ""}>
      {note ? <><p><b>{noteName(note.midi, lang, settings.notes)}</b><small>{t("¿Con qué dedo?", "Which finger?")}</small></p>
        <div className="fingers" role="group" aria-label={t("Dedo", "Finger")}>{[1, 2, 3, 4, 5].map((f) => <button type="button" key={f} data-finger-pick={f} aria-pressed={(own?.finger ?? note.finger) === f} className={own?.finger === f ? "own" : ""} onClick={() => finger(f)}>{f}</button>)}</div>
        {own && <Button onClick={() => remove(own.id)}>{t("Quitar el mío", "Remove mine")}</Button>}</>
        : bars ? writing ? <form onSubmit={submit}><input ref={field} value={text} maxLength={writing === "text" ? NOTE_LENGTH : 60} aria-label={writing === "text" ? t("Recordatorio", "Reminder") : t("Nombre del pasaje", "Name of the passage")} placeholder={writing === "text" ? t("Muñeca suelta, respira…", "Loose wrist, breathe…") : t("El salto de la izquierda…", "The leap in the left hand…")} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setWriting(null); } }} /><Button primary type="submit" disabled={!text.trim()}>{t("Guardar", "Save")}</Button></form>
          : <><p><b>{barsText(bars, t)}</b></p><div className="row"><Button aria-pressed={Boolean(hard)} data-pencil="hard" onClick={() => (hard ? remove(hard.id) : save({ kind: "hard", ...bars }))}><TriangleAlert size={16} />{t("Difícil", "Hard")}</Button><Button data-pencil="text" onClick={() => setWriting("text")}><MessageSquareText size={16} />{t("Recordatorio", "Reminder")}</Button><Button data-pencil="passage" onClick={() => setWriting("passage")}><Bookmark size={16} />{t("Guardar pasaje", "Save passage")}</Button></div>
            {here.filter((n) => n !== hard).map((n) => <span key={n.id} className="range-chip">{n.text || barsText(n, t)}<button type="button" aria-label={`${t("Quitar", "Remove")}: ${n.text || barsText(n, t)}`} onClick={() => remove(n.id)}><X size={15} /></button></span>)}</>
          : <p>{t("Toca una nota para cambiar su dedo, o elige compases para marcarlos.", "Touch a note to change its finger, or choose bars to mark them.")}</p>}
      <Button icon className="pencil-close" aria-label={target ? t("Dejar esta selección", "Clear this selection") : t("Guardar el lápiz", "Put the pencil away")} onClick={target ? onClear : onClose}><X size={18} /></Button>
    </div>
  );
}

/** On the page of the piece: all that is written on it, and the way to paper. */
export function NotesCard({ work, version: v }: { work: Work; version: Version }) {
  const t = useT(), { go, progress } = useApp(), { notes, remove } = useNotes(v.id), [printing, setPrinting] = useState(false), [now] = useState(() => Date.now()), fingers = notes.filter((n) => n.kind === "finger"), rest = notes.filter((n) => n.kind !== "finger").sort((a, b) => a.from - b.from || a.at - b.at), turns = new Map(hardTurns(notes, progress.recent).map((x) => [x.note.id, x]));
  const icon = { hard: TriangleAlert, text: MessageSquareText, passage: Bookmark, finger: Hand }, practise = (n: Annotation) => go({ at: "practice", version: v.id, mode: "wait", from: n.from, to: n.to, loop: n.kind !== "text" } as Route);
  const state = (n: Annotation) => { const x = turns.get(n.id); if (!x) return barsText(n, t); const days = Math.ceil((x.due - now) / 864e5); return `${barsText(n, t)} · ${x.due <= now ? t("toca repasarlo", "due for review") : days === 1 ? t("vuelve mañana", "back tomorrow") : t(`vuelve en ${days} días`, `back in ${days} days`)}`; };
  return (
    <section className="notes-card"><div className="section-head"><h2>{t("Tus anotaciones", "Your notes")}</h2><Button data-testid="paper" onClick={() => setPrinting(true)}><Printer size={17} />{t("Partitura en PDF", "Score as PDF")}</Button></div>
      {!notes.length ? <p className="muted">{t("Con el lápiz de la pantalla de práctica puedes marcar compases difíciles, cambiar dedos, escribir recordatorios y guardar pasajes.", "With the pencil on the practice screen you can mark hard bars, change fingers, write reminders and save passages.")}</p>
        : <ul>{rest.map((n) => { const I = icon[n.kind]; return <li key={n.id} data-note={n.kind}><I size={18} aria-hidden="true" className={n.kind} /><span><b>{n.text || t("Difícil", "Hard")}</b><small>{state(n)}</small></span><Button icon aria-label={`${t("Practicar", "Practise")}: ${n.text || barsText(n, t)}`} onClick={() => practise(n)}><Play size={17} /></Button><Button icon aria-label={`${t("Quitar", "Remove")}: ${n.text || barsText(n, t)}`} onClick={() => remove(n.id)}><Trash2 size={17} /></Button></li>; })}
          {fingers.length > 0 && <li data-note="finger"><Hand size={18} aria-hidden="true" /><span><b>{fingers.length === 1 ? t("Un dedo cambiado", "One finger changed") : t(`${fingers.length} dedos cambiados`, `${fingers.length} fingers changed`)}</b><small>{t("Se ven en la partitura y en las teclas", "Seen on the score and on the keys")}</small></span></li>}</ul>}
      {printing && <PaperDialog work={work} version={v} notes={notes} onClose={() => setPrinting(false)} />}</section>
  );
}
function PaperDialog({ work, version: v, notes, onClose }: { work: Work; version: Version; notes: Annotation[]; onClose: () => void }) {
  const t = useT(), lang = useLanguage(), { progress, settings, shelf, notify } = useApp(), mineOf = (id: string): ImportedPiece | undefined => progress.imports.find((i) => i.id === id), [marks, setMarks] = useState(true), [fingers, setFingers] = useState(settings.fingers !== "off"), [size, setSize] = useState<PaperAsk["size"]>("normal"), [sure, setSure] = useState(false), [busy, setBusy] = useState("");
  const rights = rightsOf(v, mineOf(v.id), (id) => { const f = shelf.byVersion.get(id); return f && { version: f.version, mine: mineOf(id) }; }), title = titleOf(work, lang), alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const make = async () => {
    setBusy(t("Preparando…", "Preparing…"));
    try {
      const { data } = await paper({ id: v.id, title, author: [authorOf(work, lang), v.arranger && `${t("Arreglo de", "Arranged by")} ${v.arranger}`].filter(Boolean).join(" · "), credit: rights.credit, notes: marks ? notes : [], fingers, size, fit: rangeFor(settings, v.id) }, (n, of) => { if (alive.current) setBusy(t(`Página ${n} de ${of}`, `Page ${n} of ${of}`)); });
      if (await window.harmonia.call("fileSave", { name: `${fileName(title)}.pdf`, data })) { notify(t("PDF guardado", "PDF saved")); if (alive.current) onClose(); }
    } catch (e) { notify(e instanceof Error ? e.message : String(e), true); } finally { if (alive.current) setBusy(""); }
  };
  return <Modal title={t("Partitura en PDF", "Score as PDF")} icon={FileDown} onClose={() => { if (!busy) onClose(); }}>
    {rights.may === "no" ? <p>{t("Esta edición reserva todos sus derechos y no permite copias, así que no se puede exportar.", "This edition reserves all its rights and does not allow copies, so it cannot be exported.")}</p> : <div className="paper">
      <p className="muted">{t("En tamaño A4, para practicar con papel en el atril.", "On A4, to practise with paper on the stand.")}</p>
      {notes.length > 0 && <Switch label={t("Con mis anotaciones", "With my notes")} checked={marks} onChange={setMarks} />}<Switch label={t("Con los dedos sugeridos", "With the suggested fingers")} hint={t("Los impresos salen siempre.", "Printed ones are always there.")} checked={fingers} onChange={setFingers} />
      <Segmented label={t("Tamaño", "Size")} value={size} onChange={setSize} options={[{ value: "small", label: t("Pequeño", "Small") }, { value: "normal", label: t("Normal", "Normal") }, { value: "large", label: t("Grande", "Large") }]} />
      {rights.may === "ask" && <Switch id="own-rights" label={t("Tengo derecho a imprimir esta partitura", "I have the right to print this score")} hint={t("El archivo no dice qué licencia tiene. Puede ser tuya, de dominio público o comprada con permiso de impresión.", "The file does not say what its licence is. It may be your own, in the public domain or bought with permission to print.")} checked={sure} onChange={setSure} />}
      {rights.credit && <p className="muted small">{t("Al pie de página", "At the foot of the page")}: {rights.credit}</p>}</div>}
    <div className="row end"><Button onClick={onClose} disabled={Boolean(busy)}>{rights.may === "no" ? t("Cerrar", "Close") : t("Cancelar", "Cancel")}</Button>{rights.may !== "no" && <Button primary data-testid="paper-save" disabled={Boolean(busy) || (rights.may === "ask" && !sure)} aria-busy={Boolean(busy)} onClick={() => void make()}>{busy || t("Guardar PDF", "Save PDF")}</Button>}</div></Modal>;
}
