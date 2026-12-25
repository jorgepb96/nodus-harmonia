import { fitsIn, rangeFor } from "../engine/fit";
import { Flame, Heart, Pause, Play } from "lucide-react";
import { IMPOSSIBLE } from "../../shared/ai/music";
import { useLanguage, useT } from "../i18n";
import { listen, useListen } from "../listen";
import type { Found } from "../music/library";
import { durationText } from "../music/theory";
import { useApp } from "../state";
import { authorOf, Cover, titleOf } from "./Cover";
import { Stars } from "./ui";

export function useFavourite() {
  const { setProgress, notify } = useApp();
  return (piece: string, favourite: boolean) => void window.harmonia.call("pieceSet", { piece, favourite }).then(setProgress).catch((e: Error) => notify(e.message, true));
}
export function Level({ n }: { n: number }) { const t = useT(); return n >= IMPOSSIBLE ? <span className="level lv-x" title={t("Nadie puede tocarla: es para escucharla", "Nobody can play it: it is for listening")}><Flame size={14} aria-hidden="true" />{t("Imposible", "Impossible")}</span> : <span className={`level lv-${n <= 3 ? "a" : n <= 6 ? "b" : n <= 8 ? "c" : "d"}`} title={t("Nivel de 1 a 10", "Level from 1 to 10")}>{t("Nivel", "Level")} {n}</span>; }
export function PieceCard({ found, queue, eager }: { found: Found; queue: Found[]; eager?: boolean }) {
  const { go, marks, settings } = useApp(), t = useT(), lang = useLanguage(), s = useListen(), fav = useFavourite(), { work, version } = found;
  const mine = work.versions.map((v) => marks.stars.get(v.id)).filter((x) => x !== undefined), stars = mine.length ? Math.max(...mine) : undefined;
  const loved = work.versions.some((v) => marks.favourite.has(v.id)), here = s.found?.work.id === work.id, playing = here && s.playing, title = titleOf(work, lang);
  return (
    <article className="piece-card" data-work={work.id}>
      <div className="piece-art">
        <button type="button" className="piece-open" onClick={() => go({ at: "piece", work: work.id, version: version.id })} aria-label={`${title}, ${authorOf(work, lang)}`}><Cover work={work} eager={eager} /></button>
        <button type="button" className={`round listen ${here ? "on" : ""}`} aria-label={playing ? t("Pausar", "Pause") : `${t("Escuchar", "Listen to")} ${title}`} onClick={() => (playing ? listen.pause() : void listen.open(found, here ? s.part : "preview", queue))}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button>
        <button type="button" className={`round love ${loved ? "on" : ""}`} aria-pressed={loved} aria-label={loved ? t("Quitar de favoritas", "Remove from favourites") : t("Añadir a favoritas", "Add to favourites")} onClick={() => { if (loved) for (const v of work.versions) { if (marks.favourite.has(v.id)) fav(v.id, false); } else fav(version.id, true); }}><Heart size={17} fill={loved ? "currentColor" : "none"} /></button>
      </div>
      <div className="piece-meta"><Level n={version.level} /><span>{durationText(version.seconds)}</span>{work.versions.length > 1 && <span>{work.versions.length} {t("versiones", "versions")}</span>}{settings.piano > 0 && !fitsIn(version, settings.piano) && <span className="fitted">{rangeFor(settings, version.id) ? t("Adaptada", "Fitted") : t("Original", "Original")}</span>}{stars !== undefined && <Stars n={stars} size={13} />}</div>
    </article>
  );
}
