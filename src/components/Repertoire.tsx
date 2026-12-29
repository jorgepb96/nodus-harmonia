import { useMemo } from "react";
import { useLanguage, useT } from "../i18n";
import { LESSONS } from "../music/course";
import type { Found } from "../music/library";
import { useApp } from "../state";
import { Cover, titleOf } from "./Cover";
import { Stars } from "./ui";
import { GOOD_STARS } from "../../shared/stars";

/** Which score each song of the course is. */
export const SONG_SCORES = LESSONS.flatMap((l) => { const s = l.id.startsWith("song-") ? l.steps.find((x) => x.do === "piece") : undefined; return s?.do === "piece" ? [{ lesson: l.id, version: s.version }] : []; });
/** The songs of the course once finished, and whatever else comes out with four stars: one for each work, the latest first. */
export function useRepertoire(): { found: Found; stars?: number }[] {
  const { progress, shelf, marks } = useApp();
  return useMemo(() => {
    const done = new Map(progress.lessons.filter((l) => l.stars > 0).map((l) => [l.id, l.at])), at = new Map<string, number>();
    for (const s of SONG_SCORES) if (done.has(s.lesson)) at.set(s.version, done.get(s.lesson)!);
    for (const p of progress.pieces) if (p.plays && p.stars >= GOOD_STARS && !p.piece.startsWith("st.")) at.set(p.piece, Math.max(p.last, at.get(p.piece) ?? 0));
    const seen = new Set<string>();
    return [...at].sort((a, b) => b[1] - a[1]).flatMap(([id]) => { const found = shelf.byVersion.get(id); if (!found || seen.has(found.work.id)) return []; seen.add(found.work.id); return [{ found, stars: marks.stars.get(id) }]; });
  }, [progress.lessons, progress.pieces, shelf, marks]);
}
export function Repertoire({ most = 24 }: { most?: number }) {
  const t = useT(), lang = useLanguage(), { go } = useApp(), all = useRepertoire();
  return <section className="my-songs" data-testid="repertoire"><div className="section-head"><h2>{t("Canciones que ya sé tocar", "Songs I can play")}</h2>{all.length > 0 && <span className="muted">{all.length}</span>}</div>
    {all.length ? <div className="song-row">{all.slice(0, most).map(({ found: f, stars }) => <button type="button" key={f.version.id} data-song={f.version.id} onClick={() => go({ at: "piece", work: f.work.id, version: f.version.id })}><Cover work={f.work} size="s" /><span><b>{titleOf(f.work, lang)}</b>{stars ? <Stars n={stars} size={12} /> : null}</span></button>)}</div>
      : <p className="muted">{t("Cada bloque de la primera etapa acaba con una canción. Cuando la termines, se quedará aquí para que vuelvas a tocarla.", "Every block of the first stage ends with a song. Once you finish it, it stays here for you to play again.")}</p>}</section>;
}
