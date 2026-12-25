import { BookOpenText, Columns2, Piano } from "lucide-react";
import type { Settings } from "../../shared/api";
import { useT } from "../i18n";
/** With the piano, on its own, or theory alone for now. */
export function TheoryChoice({ value, onChange }: { value: Settings["theory"]; onChange: (v: Settings["theory"]) => void }) {
  const t = useT(), options = [
    { id: "with", icon: <Piano size={24} />, name: t("Junto con el piano", "Together with the piano"), text: t("Cada módulo del curso enlaza con su teoría, y cada tema, con las lecciones para practicarlo.", "Each module of the course links to its theory, and each topic to the lessons that practise it.") },
    { id: "apart", icon: <Columns2 size={24} />, name: t("Por separado", "Separately"), text: t("El curso de piano y la teoría avanzan cada uno a su ritmo, sin enlaces entre ellos.", "The piano course and the theory each go at their own pace, with no links between them.") },
    { id: "only", icon: <BookOpenText size={24} />, name: t("Primero la teoría", "Theory first"), text: t("Empiezas leyendo y escuchando, sin necesidad de piano. El curso queda para cuando quieras.", "You begin by reading and listening, with no piano needed. The course is there for whenever you want it.") },
  ] as const;
  return <div className="theory-choice" role="radiogroup" aria-label={t("Cómo estudiar la teoría", "How to study theory")}>{options.map((o) => <button type="button" role="radio" key={o.id} data-theory-mode={o.id} aria-checked={value === o.id} onClick={() => onChange(o.id)}>{o.icon}<span><b>{o.name}</b><small>{o.text}</small></span></button>)}</div>;
}
