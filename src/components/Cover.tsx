import { memo, useMemo } from "react";
import type { Language } from "../../shared/api";
import { say } from "../../shared/i18n";
import { useLanguage } from "../i18n";
import type { Work } from "../music/library";
import { useApp } from "../state";
import { whiteIndex } from "../music/theory";

const TONES = [["#2A1F4D", "#C4B5FD"], ["#143B45", "#8FE3E0"], ["#4A1F33", "#F7B7C9"], ["#3A2A12", "#F5C04A"], ["#1D3A2B", "#9BE2B7"], ["#1C2C52", "#A9C4FF"], ["#47251A", "#FFC2A1"], ["#33343F", "#D6D3E2"]];
/** Works keep their name in Spanish and English; what the app writes itself is said in every language. */
export const titleOf = (w: Work, lang: Language) => (lang === "es" ? w.es : w.genre === "study" ? say(lang, w.es, w.en) : w.en);
export const originOf = (w: Work, lang: Language) => say(lang, w.originEs ?? "", w.originEn ?? "");
export const authorOf = (w: Work, lang: Language) => w.composer ?? originOf(w, lang);
/** A free artwork with the title over it; without one, the first notes of the piece drawn as a line. */
export const Cover = memo(function Cover({ work, size = "m", eager }: { work: Work; size?: "s" | "m" | "l"; eager?: boolean }) {
  const lang = useLanguage(), { art } = useApp(), a = work.art ? art.get(work.art) : undefined;
  const h = useMemo(() => [...work.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7), [work.id]), [bg, fg] = TONES[h % TONES.length];
  const title = titleOf(work, lang), who = authorOf(work, lang);
  return (
    <span className={`cover cover-${size} ${a ? "has-art" : ""}`} style={a ? undefined : { background: bg, color: fg }}>
      {a ? <img src={`library/covers/${a.file}`} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /> : <Incipit notes={work.incipit} />}
      {size !== "s" && <span className="cover-text"><b className={title.length > 34 ? "long" : title.length > 20 ? "mid" : ""}>{title}</b>{who && <i>{who}</i>}</span>}
    </span>
  );
});
function Incipit({ notes }: { notes: Work["incipit"] }) {
  const d = useMemo(() => {
    const top = new Map<number, number>(); for (const [q, , m, h] of notes) if (h === 0 || !notes.some((n) => n[3] === 0)) top.set(q, Math.max(top.get(q) ?? 0, m));
    const p = [...top].slice(0, 14).map(([q, m]) => [q, whiteIndex(m)]); if (p.length < 2) return { line: "", dots: [] as number[][] };
    const x0 = p[0][0], x1 = p[p.length - 1][0] || 1, lo = Math.min(...p.map((k) => k[1])), hi = Math.max(...p.map((k) => k[1])), pts = p.map(([q, y]) => [22 + (156 * (q - x0)) / Math.max(0.01, x1 - x0), 96 - (56 * (y - lo)) / Math.max(4, hi - lo)]);
    return { line: "M" + pts.map((k) => k.map((v) => v.toFixed(1)).join(" ")).join("L"), dots: pts };
  }, [notes]);
  return <svg viewBox="0 0 200 208" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 40H200M0 54H200M0 68H200M0 82H200M0 96H200" stroke="currentColor" strokeOpacity=".2" /><path d={d.line} stroke="currentColor" strokeOpacity=".6" strokeWidth="1.6" fill="none" />{d.dots.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="6.4" ry="4.8" transform={`rotate(-20 ${x} ${y})`} fill="currentColor" />)}</svg>;
}
