import { createContext, useCallback, useContext } from "react";
import type { Language } from "../shared/api";
import { say } from "../shared/i18n";
import { PORTED_EN } from "./i18nPorted";
import { here } from "./device";
export const LanguageContext = createContext<Language>("es");
export type T = (es: string, en?: string) => string;
/** `t("Hola", "Hello")`. Texts that come from the shared Nodus windows or from the main process are looked up. */
const word = (lang: Language, es: string, en?: string): string => {
  if (lang === "es") return es; const known = en ?? PORTED_EN[es]; if (known !== undefined) return say(lang, es, known);
  const k = Object.keys(PORTED_EN).find((x) => /[:(]$/.test(x) && es.startsWith(x)); return k ? say(lang, k, PORTED_EN[k]) + es.slice(k.length) : es;
};
export const translate = (lang: Language, es: string, en?: string) => here(word(lang, es, en));
export function useT(): T { const lang = useContext(LanguageContext); return useCallback((es, en) => translate(lang, es, en), [lang]); }
export const useLanguage = () => useContext(LanguageContext);
