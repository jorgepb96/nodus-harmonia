import { useState } from "react";
import { ImageIcon, Maximize2 } from "lucide-react";
import { useT } from "../i18n";
import { PLATE_OF, PLATES } from "../plates";
import { Modal } from "./ui";

const Whole = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const t = useT(), p = PLATES[id];
  return <Modal wide title={t(...p.name)} icon={ImageIcon} onClose={onClose}><figure className="plate-whole"><img src={`plates/${id}.webp`} alt={t(...p.name)} /><figcaption><p>{t(...p.text)}</p><small className="muted">{[p.by, p.licence === "CC0" ? "CC0" : t("Dominio público", "Public domain"), "Wikimedia Commons"].filter(Boolean).join(" · ")}</small></figcaption></figure></Modal>;
};
function Picture({ id, className, onOpen }: { id: string; className: string; onOpen: () => void }) {
  const t = useT(), p = PLATES[id];
  return <button type="button" className={`${className} ${p.whole ? "entire" : ""}`} data-plate={id} aria-label={`${t("Ampliar", "Enlarge")}: ${t(...p.name)}`} onClick={onOpen}><img src={`plates/${id}.webp`} alt="" loading="lazy" decoding="async" style={p.at ? { objectPosition: p.at } : undefined} /><i aria-hidden="true"><Maximize2 size={14} /></i></button>;
}
/** The picture of a block. A click opens it whole, with what there is to see in it. */
export function PlateThumb({ of, id }: { of: keyof typeof PLATE_OF; id: string }) {
  const [open, setOpen] = useState(false), plate = PLATE_OF[of][id]; if (!plate) return null;
  return <><Picture id={plate} className="plate" onOpen={() => setOpen(true)} />{open && <Whole id={plate} onClose={() => setOpen(false)} />}</>;
}
/** The same picture inside a lesson, with only its name so that it takes whatever room is left, or inside a topic, with its explanation. */
export function PlateFigure({ id, told }: { id: string; told?: boolean }) {
  const t = useT(), [open, setOpen] = useState(false), p = PLATES[id];
  return <figure className={`plate-figure ${told ? "told" : ""}`}><Picture id={id} className="plate-picture" onOpen={() => setOpen(true)} /><figcaption><b>{t(...p.name)}</b>{told && <span>{t(...p.text)}</span>}</figcaption>{open && <Whole id={id} onClose={() => setOpen(false)} />}</figure>;
}
