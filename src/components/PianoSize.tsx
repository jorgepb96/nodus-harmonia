import { CalendarClock } from "lucide-react";
import type { Settings } from "../../shared/api";
import { PIANO_SIZES, PIANOS } from "../engine/fit";
import { useLanguage, useT } from "../i18n";
import { isBlack, noteName } from "../music/theory";
import { useApp } from "../state";
/** How many keys the player has. Drawn to scale, so that one recognises one's own. */
export function PianoSize({ value, onChange }: { value: Settings["piano"]; onChange: (v: Settings["piano"]) => void }) {
  const t = useT(), lang = useLanguage(), { settings } = useApp(), end = (m: number) => `${noteName(m, lang, settings.notes)}${Math.floor(m / 12) - 1}`;
  const about: Record<(typeof PIANO_SIZES)[number], string> = { 88: t("Piano acústico o digital completo", "Acoustic or full digital piano"), 76: t("Teclado grande", "Large keyboard"), 73: t("Teclado de escenario", "Stage keyboard"), 61: t("El teclado más habitual para empezar", "The most common keyboard to start with"), 49: t("Teclado pequeño", "Small keyboard") };
  return <div className="piano-size" role="radiogroup" aria-label={t("Teclas de tu piano", "Keys on your piano")}>{PIANO_SIZES.map((n) => { const [low, high] = PIANOS[n], white = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((m) => !isBlack(m)); return <button type="button" role="radio" key={n} data-keys={n} aria-checked={value === n} onClick={() => onChange(n)}>
    <span><b>{t(`${n} teclas`, `${n} keys`)}</b><small>{about[n]} · <span>{end(low)}–{end(high)}</span></small></span>
    <svg viewBox={`0 0 ${white.length * 4} 26`} width={white.length * 4} height="26" aria-hidden="true">{white.map((m, i) => <rect key={m} x={i * 4 + 0.3} y="0.5" width="3.4" height="25" rx="0.8" className="w" />)}{white.map((m, i) => (i < white.length - 1 && isBlack(m + 1) ? <rect key={m} x={i * 4 + 2.8} y="0.5" width="2.4" height="15" rx="0.6" className="b" /> : null))}</svg></button>; })}
    <button type="button" role="radio" data-keys={0} aria-checked={value === 0} onClick={() => onChange(0)}><span><b>{t("Elegir más tarde", "Choose later")}</b><small>{t("Verás todas las partituras en su versión original", "You will see every score in its original version")}</small></span><CalendarClock size={22} /></button></div>;
}
