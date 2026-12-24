import { useCallback, useEffect, useRef, useState } from "react";
import { Download, ScanLine, X } from "lucide-react";
import type { ReaderState } from "../../shared/api";
import { Engraver } from "../engine/score";
import { useT } from "../i18n";
import { readScoreFile, type FileIn } from "../music/importer";
import { openPdf, openPictures, isPdf, readPrinted, type Printed, type Reading } from "../omr/open";
import type { Read } from "../omr/musicxml";
import { Button, Modal } from "./ui";
import { useApp } from "../state";

const MB = (n: number) => Math.round(n / 1e6);
export function useReader() {
  const [s, set] = useState<ReaderState | null>(null);
  useEffect(() => { const get = () => void window.harmonia.call("readerStatus").then(set); get(); return window.harmonia.onChange((x) => { if (x === "reader") get(); }); }, []);
  return [s, set] as const;
}
/** One printed piece, from the paper to the library: read, compared side by side and only then kept. */
export function PrintedScore({ files, onDone, onCancel }: { files: FileIn[]; onDone: (added: { title: string; level: number; duplicate: boolean } | null, error?: string) => void; onCancel: () => void }) {
  const t = useT(), { setProgress } = useApp(), [reader, setReader] = useReader(), [doc, setDoc] = useState<Printed | null>(null), [step, setStep] = useState({ done: 0, of: 0, left: 0 }), [read, setRead] = useState<{ read: Read; others: number; svg: string[] } | null>(null), [error, setError] = useState(""), [title, setTitle] = useState(""), [composer, setComposer] = useState(""), [busy, setBusy] = useState(false), job = useRef<Reading | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; job.current?.stop(); }; }, []);
  useEffect(() => { let on = true; (isPdf(files[0].name) ? openPdf(files[0]) : openPictures(files)).then((d) => { if (on) { setDoc(d); setTitle(d.title); } }).catch((e: Error) => { if (on) setError(e.message === "photo" ? "photo" : "unreadable"); }); return () => { on = false; }; }, [files]);
  const ready = reader?.ready === true;
  useEffect(() => {
    if (!doc || !ready) return; let on = true; const t0 = performance.now(); let first = 0;
    const j = readPrinted(doc, (m) => { if (on && m.kind === "system") { first ||= performance.now() - t0; const left = ((performance.now() - t0) / m.done) * (m.of - m.done); setStep({ done: m.done, of: m.of, left: Math.round(left / 1000) }); } }); job.current = j;
    j.result.then(async (r) => { const e = new Engraver(); try { const l = await e.load(new TextEncoder().encode(r.read.xml), { scale: 30, pageWidth: 2400, pageHeight: 60000 }); if (on) setRead({ ...r, svg: l.pages }); } finally { e.close(); } }).catch((e: Error) => { if (on && e.message !== "stopped") { setError(e.message === "empty" ? "empty" : "failed"); console.warn(e); } });
    return () => { on = false; j.stop(); };
  }, [doc, ready]);
  const keep = useCallback(async () => {
    if (!read || !doc) return; setBusy(true); const esc = (s: string) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`), xml = read.read.xml.replace(/<work-title>[^<]*/, `<work-title>${esc(title)}`).replace("<identification>", `<identification>${composer.trim() ? `<creator type="composer">${esc(composer.trim())}</creator>` : ""}`), e = new Engraver();
    try { const s = await readScoreFile({ name: `${title || "partitura"}.musicxml`, data: new TextEncoder().encode(xml) }, (d) => e.analyse(d)), r = await window.harmonia.call("importAdd", s); setProgress(r.progress); onDone({ title: s.title, level: s.analysis.level, duplicate: r.duplicate }); } catch (x) { onDone(null, x instanceof Error ? x.message : String(x)); } finally { e.close(); }
  }, [read, doc, title, composer, setProgress, onDone]);
  const why: Record<string, string> = { photo: t("Este ordenador no puede abrir ese tipo de foto. Guárdala como JPG y prueba otra vez.", "This computer cannot open that kind of photo. Save it as JPG and try again."), unreadable: t("El archivo está dañado o no se puede leer.", "The file is damaged or cannot be read."), empty: t("No se ha encontrado ningún pentagrama. Prueba con una foto recta, con buena luz y la página entera.", "No staves were found. Try a straight photo, in good light, with the whole page."), failed: t("No se ha podido leer la partitura.", "The score could not be read.") };
  return (
    <Modal title={read ? t("Compara y guarda", "Compare and save") : t("Leer partitura impresa", "Read a printed score")} icon={ScanLine} wide={Boolean(read)} onClose={onCancel}>
      <div className="printed" data-printed={error || (read ? "read" : !reader || !doc ? "opening" : !ready ? "needs-reader" : "reading")}>
        {error ? <p className="bad" role="alert">{why[error]}</p> : read ? <>
          <p className="muted">{t(`${read.read.bars} compases y ${read.read.notes} notas. Es una lectura automática: puede tener errores.`, `${read.read.bars} bars and ${read.read.notes} notes. This was read automatically and may have mistakes.`)}</p>
          {read.read.doubtful.length > 0 && <p className="warn" data-doubtful={read.read.doubtful.length}>{t("Revisa estos compases, sus notas no suman lo que deben:", "Check these bars, their notes do not add up:")} <b>{read.read.doubtful.slice(0, 24).join(", ")}{read.read.doubtful.length > 24 ? "…" : ""}</b></p>}
          {read.others > 0 && <p className="warn">{t("Hay pentagramas que se han dejado fuera: de voz, de otro instrumento o que no se veían bien.", "Some staves have been left out: for a voice, for another instrument, or not seen clearly.")}</p>}{doc!.left > 0 && <p className="warn">{t(`Solo se han leído las primeras ${doc!.pages.length} páginas.`, `Only the first ${doc!.pages.length} pages were read.`)}</p>}
          <div className="compare"><figure><figcaption>{t("El original", "The original")}</figcaption><div>{doc!.previews.map((p, i) => <img key={i} src={p} alt={t(`Página ${i + 1}`, `Page ${i + 1}`)} />)}</div></figure><figure><figcaption>{t("Lo que se ha leído", "What was read")}</figcaption><div className="sheet">{read.svg.map((s, i) => <div key={i} dangerouslySetInnerHTML={{ __html: s }} />)}</div></figure></div>
          <div className="row fields"><label className="field"><span>{t("Título", "Title")}</span><input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label><label className="field"><span>{t("Compositor o autora", "Composer")}</span><input value={composer} maxLength={200} onChange={(e) => setComposer(e.target.value)} /></label></div>
          <div className="row end"><Button onClick={onCancel}>{t("Descartar", "Discard")}</Button><Button primary disabled={busy || !title.trim()} onClick={() => void keep()}>{t("Guardar en mis partituras", "Save to my scores")}</Button></div></>
          : !reader || !doc ? <p className="muted" aria-live="polite">{t("Abriendo la página…", "Opening the page…")}</p>
          : !ready ? <><p>{t(`Para leer partituras impresas hace falta un lector que ocupa ${MB(reader.total)} MB. Se descarga una sola vez, desde GitHub; después funciona sin conexión y tus partituras no salen del ordenador.`, `Reading printed scores needs a reader of ${MB(reader.total)} MB. It is downloaded once, from GitHub; after that it works offline and your scores never leave the computer.`)}</p>
            {reader.busy ? <><progress max={reader.total} value={reader.done} aria-label={t("Descarga", "Download")} /><div className="row spread"><span className="muted">{MB(reader.done)} / {MB(reader.total)} MB</span><Button onClick={() => void window.harmonia.call("readerCancel").then(setReader)}><X size={16} />{t("Cancelar la descarga", "Cancel the download")}</Button></div></>
              : <>{reader.error && <p className="bad" role="alert">{reader.error}</p>}<div className="row end"><Button onClick={onCancel}>{t("Ahora no", "Not now")}</Button><Button primary onClick={() => void window.harmonia.call("readerGet").then(setReader)}><Download size={17} />{t("Descargar el lector", "Download the reader")}</Button></div></>}</>
          : <><div className="reading"><img src={doc.previews[0]} alt="" /><div aria-live="polite"><p><b>{step.of ? t(`Sistema ${step.done} de ${step.of}`, `System ${step.done} of ${step.of}`) : t("Buscando los pentagramas…", "Looking for the staves…")}</b></p><progress max={step.of || 1} value={step.done} aria-label={t("Lectura", "Reading")} />{step.done > 0 && step.left > 4 && <p className="muted">{step.left > 75 ? t(`Quedan unos ${Math.round(step.left / 60)} min`, `About ${Math.round(step.left / 60)} min left`) : t(`Quedan unos ${step.left} s`, `About ${step.left} s left`)}</p>}</div></div><div className="row end"><Button onClick={onCancel}>{t("Cancelar", "Cancel")}</Button></div></>}
      </div>
    </Modal>
  );
}
