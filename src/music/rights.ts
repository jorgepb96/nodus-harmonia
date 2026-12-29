/** Whether a score may leave the app on paper: the edition decides, not the age of the music. */
import type { ImportedPiece } from "../../shared/api";
import { example, isExample } from "./examples";
import { licenceName, type Version } from "./library";
import { isStudy } from "./studies";

export interface Rights { /** `ask`: nothing says so, and only the player can know. */ may: "yes" | "ask" | "no"; /** What the foot of the page says. */ credit: string }
const FREE = /\bcc[ -]?0\b|\bcc[ -]by|creative ?commons|public domain|dominio p[uú]blico|dom[ií]nio p[uú]blico|domaine public|gemeinfrei|\bpdm\b/i, KEPT = /all rights reserved|todos los derechos|tous droits|todos os direitos|alle rechte|unauthori[sz]ed|no copiar|do not copy/i;
export function rightsOf(v: Version, mine: ImportedPiece | undefined, source?: (id: string) => { version: Version; mine?: ImportedPiece } | undefined, depth = 0): Rights {
  if (isStudy(v.id) || v.own) return { may: "yes", credit: "Nodus Harmonia" };
  if (isExample(v.id)) return { may: "yes", credit: `${example(v.id)?.ai?.model ?? "AI"} · Nodus Harmonia` };
  // An easier version is as free as the score it comes from.
  if (v.easierOf && depth < 4) { const from = source?.(v.easierOf); return from ? rightsOf(from.version, from.mine, source, depth + 1) : { may: "ask", credit: "" }; }
  if (!mine) return { may: "yes", credit: [v.by, licenceName(v.license), v.url].filter(Boolean).join(" · ") };
  if (mine.ai) return { may: "yes", credit: `${mine.ai.model} · Nodus Harmonia` };
  const credit = [mine.license, mine.source].filter(Boolean).join(" · ");
  return { may: KEPT.test(mine.license) ? "no" : FREE.test(mine.license) ? "yes" : "ask", credit };
}
