import { useCallback, useEffect, useRef, useState } from "react";
import { Check, FileMusic, FolderInput, Package, TriangleAlert } from "lucide-react";
import { Engraver } from "../engine/score";
import { useT } from "../i18n";
import { ImportError, readPack, readScoreFile, type FileIn, type Reason } from "../music/importer";
import { useApp } from "../state";
import { Button, Modal } from "./ui";
import { Level } from "./Pieces";
import { isPdf, isPicture } from "../omr/open";
import { PrintedScore } from "./PrintedScore";

interface Line { name: string; ok: boolean; text: string; level?: number }
/** Files are read and measured one by one; what fails says why and never stops the rest. */
export function ImportDialog({ files, onClose }: { files?: FileIn[]; onClose: () => void }) {
  const t = useT(), { setProgress, go, info } = useApp(), [lines, setLines] = useState<Line[]>([]), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [printed, setPrinted] = useState<FileIn[][]>([]), engraver = useRef<Engraver | null>(null), alive = useRef(true);
  const why = useCallback((r: Reason) => ({ kind: t("No es una partitura: se admiten MusicXML, MXL, MIDI, PDF y fotos.", "Not a score: MusicXML, MXL, MIDI, PDF and photos are accepted."), size: t("Es demasiado grande.", "It is too large."), unreadable: t("El archivo está dañado o no se puede leer.", "The file is damaged or cannot be read."), empty: t("No contiene notas de piano.", "It has no piano notes."), pack: t("El paquete está incompleto o no es válido.", "The pack is incomplete or not valid."), license: t("Falta la licencia o la fuente de esta obra.", "This work has no licence or no source.") })[r], [t]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; engraver.current?.close(); engraver.current = null; }; }, []);
  const take = useCallback(async (list: FileIn[]) => {
    if (!list.length) return;
    // Each PDF is a piece; photographs that come together are the pages of one, in the order of their names.
    const photos = list.filter((f) => isPicture(f.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), paper = [...list.filter((f) => isPdf(f.name)).map((f) => [f]), ...(photos.length ? [photos] : [])]; if (paper.length) { if (info.platform === "web") setLines((x) => [...x, ...paper.map((f) => ({ name: f[0].name, ok: false, text: t("Los PDF y las fotos se leen en la aplicación de ordenador.", "PDFs and photos are read in the desktop application.") }))]); else setPrinted((x) => [...x, ...paper]); list = list.filter((f) => !isPdf(f.name) && !isPicture(f.name)); if (!list.length) return; }
    setBusy(true); engraver.current ??= new Engraver();
    const analyse = (d: Uint8Array) => engraver.current!.analyse(d), say = (l: Line) => { if (alive.current) setLines((x) => [...x, l]); };
    for (const f of list) {
      if (!alive.current) return;
      try {
        const scores = /\.(harmonia-pack|zip)$/i.test(f.name) ? (await readPack(f, analyse)).scores : [await readScoreFile(f, analyse)];
        for (const s of scores) { const r = await window.harmonia.call("importAdd", s); setProgress(r.progress); say({ name: s.title, ok: true, level: s.analysis.level, text: r.duplicate ? t("Ya la tenías", "You already had it") : t("Añadida", "Added") }); }
      } catch (e) { say({ name: e instanceof ImportError ? e.file : f.name, ok: false, text: e instanceof ImportError ? why(e.reason) : e instanceof Error ? e.message : String(e) }); }
    }
    if (alive.current) setBusy(false);
  }, [setProgress, t, why, info.platform]);
  const given = useRef(files); useEffect(() => { if (given.current) { const f = given.current; given.current = undefined; void take(f); } }, [take]);
  const choose = (kind: "scores" | "pack") => void window.harmonia.call("chooseFiles", { kind }).then(take).catch((e: Error) => setLines((x) => [...x, { name: "", ok: false, text: e.message }]));
  if (printed.length && !busy) return <PrintedScore key={printed.length} files={printed[0]} onCancel={() => setPrinted((x) => x.slice(1))} onDone={(a, error) => { const name = printed[0][0].name; setLines((x) => [...x, a ? { name: a.title, ok: true, level: a.level, text: a.duplicate ? t("Ya la tenías", "You already had it") : t("Añadida", "Added") } : { name, ok: false, text: error ?? "" }]); setPrinted((x) => x.slice(1)); }} />;
  return (
    <Modal title={t("Importar partituras", "Import scores")} icon={FolderInput} onClose={onClose}>
      <div className={`drop ${over ? "over" : ""}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); void dropped(e.dataTransfer).then(take); }}>
        <FileMusic size={34} /><p>{t("Arrastra aquí tus partituras: MusicXML, MXL, MIDI, PDF o fotos", "Drag your scores here: MusicXML, MXL, MIDI, PDF or photos")}</p><p className="muted small">{t("Si son fotos de varias páginas, suéltalas juntas: se leen como una sola obra.", "If they are photos of several pages, drop them together: they are read as one piece.")}</p>
        <div className="row center"><Button primary disabled={busy} onClick={() => choose("scores")}>{t("Elegir partituras", "Choose scores")}</Button><Button disabled={busy} onClick={() => choose("pack")}><Package size={17} />{t("Paquete de repertorio", "Repertoire pack")}</Button></div></div>
      {lines.length > 0 && <ul className="import-list" aria-live="polite">{lines.map((l, i) => <li key={i} className={l.ok ? "ok" : "bad"}>{l.ok ? <Check size={17} /> : <TriangleAlert size={17} />}<span><b>{l.name}</b><small>{l.text}</small></span>{l.level && <Level n={l.level} />}</li>)}</ul>}
      {busy && <p className="muted">{t("Leyendo y calculando la dificultad…", "Reading and working out the difficulty…")}</p>}
      <p className="muted small">{t("Los archivos se quedan en tu ordenador. Un MIDI no guarda la partitura, así que se escribe una aproximación a partir de las notas.", "The files stay on your computer. A MIDI file does not hold the score, so an approximation is written from its notes.")}</p>
      {lines.some((l) => l.ok) && !busy && <div className="row end"><Button primary onClick={() => { onClose(); go({ at: "library", only: "mine" }); }}>{t("Ver mis partituras", "See my scores")}</Button></div>}
    </Modal>
  );
}
export const dropped = async (d: DataTransfer): Promise<FileIn[]> => Promise.all([...d.files].slice(0, 200).map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })));
