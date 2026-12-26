import { ArrowLeft, ArrowRight } from "lucide-react";
import { MAX_STARS } from "../../shared/stars";
import { authorOf, Cover, titleOf } from "../components/Cover";
import { Level } from "../components/Pieces";
import { Button, Stars } from "../components/ui";
import { useLanguage, useT } from "../i18n";
import { STARTERS } from "../music/starters";
import { durationText } from "../music/theory";
import { useApp } from "../state";

/** One of the lists for beginners, in the order it is meant to be played. */
export function Starter({ id }: { id: string }) {
  const { shelf, marks, go, back } = useApp(), t = useT(), lang = useLanguage(), s = STARTERS.find((x) => x.id === id) ?? STARTERS[0], all = s.versions.map((v) => shelf.byVersion.get(v)).filter((f) => f !== undefined);
  const next = all.find((f) => (marks.stars.get(f.version.id) ?? 0) < MAX_STARS - 1);
  return (
    <main className="page starter">
      <Button className="back" onClick={back}><ArrowLeft size={17} />{t("Volver", "Back")}</Button>
      <header className="page-head"><div><h1>{t(...s.name)}</h1><p className="muted">{t(...s.why)} {t("Van de más fácil a más difícil; con cuatro estrellas pasas a la siguiente.", "They go from easier to harder; four stars take you to the next one.")}</p></div></header>
      <ol className="starter-list">{all.map((f, i) => { const st = marks.stars.get(f.version.id); return <li key={f.version.id}><button type="button" data-version={f.version.id} className={f === next ? "now" : ""} onClick={() => go({ at: "piece", work: f.work.id, version: f.version.id })}><em>{i + 1}</em><Cover work={f.work} size="s" /><span><b>{titleOf(f.work, lang)}</b><small>{authorOf(f.work, lang)} · {f.version.bars} {t("compases", "bars")} · {durationText(f.version.seconds)}</small></span>{st !== undefined && <Stars n={st} size={14} />}<Level n={f.version.level} /><ArrowRight size={18} aria-hidden="true" /></button></li>; })}</ol>
    </main>
  );
}
