/** The texts of one language are read only when that language opens the section. */
import { useEffect, useState } from "react";
import type { Language } from "../../shared/api";
import { parsePart, type Part } from "./theory";
const files = import.meta.glob<string>("./*/*.md", { query: "?raw", import: "default" }), ready = new Map<Language, Promise<Part[]>>();
export function theoryIn(lang: Language): Promise<Part[]> {
  let p = ready.get(lang);
  if (!p) { p = Promise.all(Object.keys(files).filter((k) => k.startsWith(`./${lang}/`)).sort().map((k) => files[k]().then(parsePart))); ready.set(lang, p); p.catch(() => ready.delete(lang)); }
  return p;
}
export function useTheory(lang: Language) { const [got, set] = useState<Part[] | null>(null), [failed, fail] = useState(false); useEffect(() => { let on = true; set(null); fail(false); theoryIn(lang).then((x) => on && set(x), () => on && fail(true)); return () => { on = false; }; }, [lang]); return { parts: got, failed }; }
