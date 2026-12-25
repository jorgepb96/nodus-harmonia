import type { ReactNode } from "react";
import type { Language } from "../../shared/api";
/** Simplified flags, drawn at 3 by 2: enough to find one's own language at a glance. */
const DRAWN: Record<Language, ReactNode> = {
  en: <><path fill="#012169" d="M0 0h60v40H0z" /><path stroke="#fff" strokeWidth="8" d="M0 0l60 40M60 0L0 40" /><path stroke="#C8102E" strokeWidth="3" d="M0 0l60 40M60 0L0 40" /><path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60" /><path stroke="#C8102E" strokeWidth="8" d="M30 0v40M0 20h60" /></>,
  es: <><path fill="#AA151B" d="M0 0h60v40H0z" /><path fill="#F1BF00" d="M0 10h60v20H0z" /></>,
  fr: <><path fill="#fff" d="M0 0h60v40H0z" /><path fill="#0055A4" d="M0 0h20v40H0z" /><path fill="#EF4135" d="M40 0h20v40H40z" /></>,
  pt: <><path fill="#009C3B" d="M0 0h60v40H0z" /><path fill="#FFDF00" d="M30 5l24 15-24 15L6 20z" /><circle cx="30" cy="20" r="8.5" fill="#002776" /><path fill="none" stroke="#fff" strokeWidth="1.6" d="M22 18.4c5.500-1.200 11.500.4 15.800 4.200" /></>,
};
export const Flag = ({ of, width = 54 }: { of: Language; width?: number }) => <svg className="flag" viewBox="0 0 60 40" width={width} height={(width * 2) / 3} aria-hidden="true">{DRAWN[of]}</svg>;
