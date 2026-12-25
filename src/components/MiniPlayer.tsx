import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, SkipBack, SkipForward, Volume2, X } from "lucide-react";
import { listen, useListen } from "../listen";
import { useLanguage, useT } from "../i18n";
import { useApp } from "../state";
import { durationText } from "../music/theory";
import { Button, Segmented } from "./ui";
import { authorOf, Cover, titleOf } from "./Cover";

export function MiniPlayer() {
  const s = useListen(), t = useT(), lang = useLanguage(), { settings, setSettings, go } = useApp(), [pos, setPos] = useState(0), raf = useRef(0);
  useEffect(() => {
    const tick = () => { const p = listen.player; setPos(Math.round((p.position - p.startMs) / 100) / 10); raf.current = requestAnimationFrame(tick); };
    if (s.playing) raf.current = requestAnimationFrame(tick); else setPos((listen.player.position - listen.player.startMs) / 1000);
    return () => cancelAnimationFrame(raf.current);
  }, [s.playing, s.part, s.found]);
  if (!s.found) return null;
  const { work, version } = s.found, total = Math.max(1, (listen.player.endMs - listen.player.startMs) / 1000), title = titleOf(work, lang);
  return (
    <section className="mini" aria-label={t("Reproductor", "Player")} data-playing={s.playing} data-version={version.id}>
      <button type="button" className="mini-what" onClick={() => go({ at: "piece", work: work.id, version: version.id })}><Cover work={work} size="s" /><span><strong>{title}</strong><small>{s.error ? t("No se pudo abrir esta partitura.", "This score could not be opened.") : authorOf(work, lang)}</small></span></button>
      <div className="mini-main">
        <Button icon aria-label={t("Anterior", "Previous")} onClick={() => listen.step(-1)}><SkipBack size={18} /></Button>
        <button type="button" className="play" aria-label={s.playing ? t("Pausa", "Pause") : t("Reproducir", "Play")} onClick={() => listen.toggle()} disabled={s.loading}>{s.loading ? <Loader2 size={20} className="spin" /> : s.playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
        <Button icon aria-label={t("Siguiente", "Next")} onClick={() => listen.step(1)}><SkipForward size={18} /></Button>
        <time>{durationText(Math.max(0, pos) / s.speed)}</time>
        <input type="range" min={0} max={1000} value={Math.round((1000 * Math.max(0, pos)) / total)} aria-label={t("Posición", "Position")} onChange={(e) => { listen.player.seek(listen.player.startMs + (Number(e.target.value) / 1000) * total * 1000); setPos((Number(e.target.value) / 1000) * total); }} />
        <time>{durationText(total / s.speed)}</time>
      </div>
      <div className="mini-side">
        <Segmented small label={t("Qué suena", "What plays")} value={s.part} onChange={(p) => listen.setPart(p)} options={[{ value: "preview", label: t("Previa", "Preview") }, { value: "full", label: t("Completa", "Full") }]} />
        <button type="button" className="rate" aria-label={t("Velocidad", "Speed")} onClick={() => { const v = [1, 0.75, 0.5, 1.25]; listen.setSpeed(v[(v.indexOf(s.speed) + 1) % v.length]); }}>{s.speed.toLocaleString(lang)}×</button>
        <label className="mini-vol"><Volume2 size={17} aria-hidden="true" /><input type="range" min={0} max={100} value={Math.round(settings.volumes.accompaniment * 100)} aria-label={t("Volumen", "Volume")} onChange={(e) => setSettings({ volumes: { ...settings.volumes, accompaniment: Number(e.target.value) / 100 } })} /></label>
        <Button icon aria-label={t("Cerrar el reproductor", "Close the player")} onClick={() => listen.close()}><X size={17} /></Button>
      </div>
    </section>
  );
}
