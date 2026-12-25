/** The course as a list to tick: what is already known. One by one, by module, or several at once with Shift. */
import { useRef, useState } from "react";
import { Check, ChevronRight, Minus } from "lucide-react";
import { useT } from "../i18n";
import { COURSE, STAGES, stageOf } from "../music/course";
import { between } from "../music/known";
import type { Stage } from "../music/lesson";

export function KnownLessons({ known, done, onChange }: { known: Set<string>; /** Finished in the app: they stay as they are. */ done: Set<string>; onChange: (known: Set<string>) => void }) {
  const t = useT(), last = useRef<string | null>(null), [open, setOpen] = useState<Set<Stage>>(() => { const s = new Set(COURSE.filter((m) => m.lessons.some((l) => known.has(l.id))).map(stageOf)); return s.size ? s : new Set<Stage>([1]); });
  const rows = COURSE.filter((m) => open.has(stageOf(m))).flatMap((m) => m.lessons.map((l) => l.id)), on = (id: string) => known.has(id) || done.has(id);
  const put = (ids: string[], value: boolean) => { const next = new Set(known); for (const id of ids) if (!done.has(id)) { if (value) next.add(id); else next.delete(id); } onChange(next); };
  const click = (id: string, shift: boolean) => { put(shift ? between(rows, last.current, id) : [id], !on(id)); last.current = id; };
  const box = (state: boolean | "mixed") => <i className="tick" aria-hidden="true">{state === "mixed" ? <Minus size={13} strokeWidth={3} /> : state ? <Check size={13} strokeWidth={3} /> : null}</i>;
  return (
    <div className="know">{STAGES.map((s) => {
      const mods = COURSE.filter((m) => stageOf(m) === s.n), all = mods.flatMap((m) => m.lessons), shown = open.has(s.n), n = all.filter((l) => on(l.id)).length;
      return <section key={s.n} data-known-stage={s.n}><h2><button type="button" aria-expanded={shown} onClick={() => { const next = new Set(open); if (shown) next.delete(s.n); else next.add(s.n); setOpen(next); }}><ChevronRight size={16} />{t("Etapa", "Stage")} {s.n}. {t(s.es, s.en)}<small>{n}/{all.length}</small></button></h2>
        {shown && mods.map((m) => { const k = m.lessons.filter((l) => on(l.id)).length, state = k === m.lessons.length ? true : k ? "mixed" as const : false; return <div className="know-module" key={m.id}>
          <button type="button" role="checkbox" aria-checked={state} data-known-module={m.id} onClick={() => put(m.lessons.map((l) => l.id), state !== true)}>{box(state)}<b>{t(m.es, m.en)}</b><small>{k}/{m.lessons.length}</small></button>
          <ul>{m.lessons.map((l) => <li key={l.id}><button type="button" role="checkbox" aria-checked={on(l.id)} disabled={done.has(l.id)} data-known={l.id} onClick={(e) => click(l.id, e.shiftKey)}>{box(on(l.id))}<span>{t(l.es, l.en)}</span></button></li>)}</ul></div>; })}
      </section>;
    })}</div>
  );
}
