/** The player's own collections: naming them, and putting a piece in or out. */
import { useEffect, useRef, useState } from "react";
import { Check, FolderPlus } from "lucide-react";
import { AI_COLLECTION, STUDY_COLLECTION, type Collection } from "../../shared/api";
import { useT, type T } from "../i18n";
import { useApp } from "../state";
import { Button, Modal } from "./ui";

export const collectionName = (c: Pick<Collection, "id" | "name">, t: T) => c.name || (c.id === AI_COLLECTION ? t("Compositor IA", "AI Composer") : c.id === STUDY_COLLECTION ? t("Estudios a medida", "Made-to-measure studies") : "");
export function NameDialog({ title, value = "", onSave, onClose }: { title: string; value?: string; onSave: (name: string) => void; onClose: () => void }) {
  const t = useT(), [name, setName] = useState(value);
  return <Modal title={title} icon={FolderPlus} onClose={onClose}><form className="stack" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()); }}><label className="field"><span>{t("Nombre", "Name")}</span><input autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label><div className="row end"><Button onClick={onClose}>{t("Cancelar", "Cancel")}</Button><Button type="submit" primary disabled={!name.trim()}>{t("Guardar", "Save")}</Button></div></form></Modal>;
}
/** `piece` is the id of the work: a collection holds the piece, with all its versions. */
export function CollectButton({ piece }: { piece: string }) {
  const t = useT(), { progress, setProgress, notify } = useApp(), [open, setOpen] = useState(false), [naming, setNaming] = useState(false), box = useRef<HTMLDivElement>(null), fail = (e: Error) => notify(e.message, true);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); }; window.addEventListener("pointerdown", f); window.addEventListener("keydown", f); return () => { window.removeEventListener("pointerdown", f); window.removeEventListener("keydown", f); }; }, [open]);
  const put = (id: string, on: boolean) => window.harmonia.call("collectionPut", { id, piece, on }).then(setProgress).catch(fail), some = progress.collections.some((c) => c.pieces.includes(piece));
  return (
    <div className="collect" ref={box}><Button icon aria-expanded={open} aria-label={t("Añadir a una colección", "Add to a collection")} title={t("Añadir a una colección", "Add to a collection")} className={some ? "on" : ""} onClick={() => setOpen(!open)}><FolderPlus size={18} /></Button>
      {open && <div className="collect-menu" role="group" aria-label={t("Colecciones", "Collections")}>{progress.collections.map((c) => { const on = c.pieces.includes(piece); return <button type="button" key={c.id} role="checkbox" aria-checked={on} onClick={() => void put(c.id, !on)}><i>{on && <Check size={14} />}</i>{collectionName(c, t)}</button>; })}<button type="button" onClick={() => { setOpen(false); setNaming(true); }}><i><FolderPlus size={14} /></i>{t("Nueva colección", "New collection")}</button></div>}
      {naming && <NameDialog title={t("Nueva colección", "New collection")} onClose={() => setNaming(false)} onSave={(name) => { setNaming(false); void window.harmonia.call("collectionSave", { name }).then((r) => put(r.id, true)).catch(fail); }} />}</div>
  );
}
