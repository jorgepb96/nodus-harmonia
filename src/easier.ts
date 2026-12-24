/** Writes the easier version of a score and keeps it next to the original. */
import type { Progress } from "../shared/api";
import { Engraver } from "./engine/score";
import { readScore } from "./listen";
import { easierSource, type Version, type Work } from "./music/library";
import { simplify, type Ease } from "./music/simplify";

/** The id of the new version, or an empty string when the piece cannot be made easier. */
export async function makeEasier(work: Work, v: Version, ease: Ease, title: string, setProgress: (p: Progress) => void): Promise<string> {
  const e = new Engraver();
  try {
    const r = await simplify(await e.read(await readScore(v)), v.level, ease, title, (d) => e.analyse(d)); if (!r) return "";
    const added = await window.harmonia.call("importAdd", { title, composer: work.composer ?? "", analysis: r.analysis, data: r.data, license: v.license, source: easierSource(v.id) });
    setProgress(added.progress); return added.id;
  } finally { e.close(); }
}
