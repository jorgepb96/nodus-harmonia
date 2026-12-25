import { useState } from "react";
import { ClipboardCopy, ExternalLink, Github } from "lucide-react";
import { author } from "../../package.json";
import { useT } from "../i18n";
import { useApp } from "../state";
import { HarmoniaMark } from "./HarmoniaMark";
import { Button } from "./ui";

const PROJECTS = [
  ["Nodus Harmonia", "https://github.com/jorgepb96/nodus-harmonia", "Curso de piano, ejercicios y partituras.", "Piano course, exercises and scores."],
  ["Nodus Research", "https://github.com/jorgepb96/nodus-research", "Espacio de investigación local para conectar fuentes, notas e ideas.", "A local research space to connect sources, notes and ideas."],
  ["Nodus Imago", "https://github.com/jorgepb96/nodus-imago", "Catálogo y análisis de colecciones visuales.", "Cataloguing and analysis of visual collections."],
  ["Nodus for Zotero", "https://github.com/jorgepb96/nodus-for-zotero", "Complemento para anotar, traducir y escuchar tus lecturas en Zotero.", "An add-on to annotate, translate and listen to your reading in Zotero."],
] as const;
/** What this is, how to cite it and its sisters. */
export function AboutPanel() {
  const t = useT(), { info, notify } = useApp(), [copied, setCopied] = useState(false), edition = `${t("Versión", "Version")} ${info.version}`;
  const cite = `Pérez Burgueño, J. (2026). Nodus Harmonia (${edition}) [Software]. GitHub.`, open = (url: string) => void window.harmonia.call("openExternalLink", { url }).catch((e: Error) => notify(e.message, true));
  return <><header><HarmoniaMark size={40} /><div><h2>Nodus Harmonia</h2><p>{author}</p></div></header>
      <section><p className="about-line"><strong>{edition}</strong><span>AGPL-3.0</span></p><div><h3>{t("Cómo citar", "How to cite")}</h3><p>{cite}</p><Button onClick={() => void navigator.clipboard.writeText(`${cite} ${PROJECTS[0][1]}`).then(() => setCopied(true)).catch((e: Error) => notify(e.message, true))}><ClipboardCopy size={15} /><span aria-live="polite">{copied ? t("Copiada", "Copied") : t("Copiar cita", "Copy citation")}</span></Button></div></section>
      <h3>{t("Repositorios", "Repositories")}</h3><ul>{PROJECTS.map(([n, url, es, en]) => <li key={url}><button type="button" data-repo={url} onClick={() => open(url)}><Github size={16} /><span><b>{n}</b><small>{t(es, en)}</small></span><ExternalLink size={13} /></button></li>)}</ul></>;
}
