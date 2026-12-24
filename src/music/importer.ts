/** Brings the player's own files in: checked and measured before they reach the library. */
import type { ImportInput } from "../../shared/api";
import type { Analysis } from "../engine/difficulty";
import { midiToMusicXml } from "./midifile.ts";
import { musicXmlOf, readZip } from "./zip.ts";
export interface FileIn { name: string; data: Uint8Array }
export interface PackInfo { name: string; author: string; scores: number }
export type Reason = "kind" | "size" | "unreadable" | "empty" | "pack" | "license";
export class ImportError extends Error { constructor(readonly reason: Reason, readonly file: string) { super(reason); } }
type Analyse = (d: Uint8Array) => Promise<Analysis>;
const MAX = 25e6, plain = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/&#(x[\da-f]{1,6}|\d{1,7});/gi, (_, n: string) => { const c = /^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : " "; }).replace(/&(amp|lt|gt|quot|apos);/g, (_, k: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[k]!).replace(/\s+/g, " ").trim();
const base = (n: string) => n.replace(/^.*[\\/]/, "").replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
/** Title and composer as the file itself gives them. */
export function headings(xml: string, name: string) {
  const one = (r: RegExp) => { const m = r.exec(xml); return m ? plain(m[1]) : ""; };
  return { title: (one(/<work-title[^>]*>([\s\S]*?)<\/work-title>/) || one(/<movement-title[^>]*>([\s\S]*?)<\/movement-title>/) || base(name)).slice(0, 200), composer: one(/<creator[^>]*type="composer"[^>]*>([\s\S]*?)<\/creator>/).slice(0, 200), rights: one(/<rights[^>]*>([\s\S]*?)<\/rights>/).slice(0, 200) };
}
export async function readScoreFile(f: FileIn, analyse: Analyse): Promise<ImportInput> {
  if (f.data.length > MAX) throw new ImportError("size", f.name);
  const ext = /\.([^.]+)$/.exec(f.name.toLowerCase())?.[1] ?? ""; let data = f.data, xml: string;
  if (!["mxl", "musicxml", "xml", "mid", "midi"].includes(ext)) throw new ImportError("kind", f.name);
  try {
    if (ext === "mid" || ext === "midi") { const m = midiToMusicXml(f.data, base(f.name)); xml = m.xml; data = new TextEncoder().encode(xml); }
    else { xml = await musicXmlOf(f.data); if (!/<score-(partwise|timewise)\b/.test(xml)) throw new Error("musicxml"); if (data[0] !== 0x50) data = new TextEncoder().encode(xml.replace(/^(<\?xml[^>]*encoding=)["'][^"']+["']/, '$1"UTF-8"')); }
  } catch (e) { throw new ImportError(e instanceof Error && e.message === "midi-empty" ? "empty" : "unreadable", f.name); }
  const h = headings(xml, f.name); let analysis: Analysis;
  try { analysis = await analyse(data); } catch { throw new ImportError("unreadable", f.name); }
  if (!analysis.notes) throw new ImportError("empty", f.name);
  return { title: h.title || base(f.name), composer: h.composer, analysis, data, license: h.rights, source: "" };
}
/**
 * A pack is a zip with `pack.json` and its scores. Every score says its licence
 * and where it comes from; without that the pack does not go in.
 */
export async function readPack(f: FileIn, analyse: Analyse, onStep?: (done: number, total: number) => void): Promise<{ info: PackInfo; scores: ImportInput[] }> {
  let z, m: { format?: string; version?: number; name?: string; author?: string; scores?: { file?: string; title?: string; composer?: string; license?: string; source?: string }[] };
  try { z = readZip(f.data); m = JSON.parse(new TextDecoder().decode(await z.find((e) => e.name === "pack.json")!.read())); } catch { throw new ImportError("pack", f.name); }
  if (m.format !== "nodus-harmonia-pack" || m.version !== 1 || typeof m.name !== "string" || !m.name || !Array.isArray(m.scores) || !m.scores.length || m.scores.length > 1000) throw new ImportError("pack", f.name);
  const scores: ImportInput[] = [];
  for (const [i, s] of m.scores.entries()) {
    onStep?.(i, m.scores.length); const e = z.find((x) => x.name === s.file);
    if (!e || typeof s.title !== "string" || !s.title) throw new ImportError("pack", s.file ?? f.name);
    if (typeof s.license !== "string" || !s.license.trim() || typeof s.source !== "string" || !s.source.trim()) throw new ImportError("license", s.title);
    const r = await readScoreFile({ name: e.name, data: await e.read() }, analyse);
    scores.push({ ...r, title: s.title.slice(0, 200), composer: String(s.composer ?? "").slice(0, 200), license: s.license.slice(0, 200), source: s.source.slice(0, 500), pack: m.name.slice(0, 120) });
  }
  return { info: { name: m.name, author: String(m.author ?? ""), scores: scores.length }, scores };
}
