import { ArrowRight } from "lucide-react";
import { MAX_STARS } from "../../shared/stars";
import { useLanguage, useT } from "../i18n";
import { STARTERS } from "../music/starters";
import { useApp } from "../state";
import { Cover, titleOf } from "./Cover";

/** The lists for whoever is beginning. Each shows the covers of the pieces that come next in it. */
export function Starters() {
  const { shelf, marks, go } = useApp(), t = useT(), lang = useLanguage();
  return (
    <section className="starters"><div className="section-head"><h2>{t("Por dónde empezar", "Where to begin")}</h2></div>
      <div>{STARTERS.map((s) => {
        const all = s.versions.map((v) => shelf.byVersion.get(v)).filter((f) => f !== undefined), left = all.filter((f) => (marks.stars.get(f.version.id) ?? 0) < MAX_STARS - 1), n = all.length - left.length, show = [...left, ...all].filter((f, i, a) => a.indexOf(f) === i).slice(0, 3);
        return <button type="button" key={s.id} data-starter={s.id} onClick={() => go({ at: "starter", id: s.id })}><span className="fan" aria-hidden="true">{show.map((f) => <Cover key={f.version.id} work={f.work} size="s" />)}</span><span><b>{t(...s.name)}</b><small>{t(...s.why)}</small><small className="next">{n ? t(`${n} de ${all.length} dominadas`, `${n} of ${all.length} mastered`) : left[0] && `${t("Empieza con", "Starts with")} «${titleOf(left[0].work, lang)}»`}</small></span><ArrowRight size={18} aria-hidden="true" /></button>;
      })}</div></section>
  );
}
