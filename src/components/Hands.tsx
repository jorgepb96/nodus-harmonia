/** Both hands seen from above, as one sees one's own on the keys, with the number of each finger. */
import { useT } from "../i18n";
type Side = "R" | "L";
/** Right hand: from the palm to the tip, and its thickness. The left one is its mirror image. */
const FINGERS: [x0: number, y0: number, x1: number, y1: number, w: number][] = [[78, 176, 26, 122, 31], [77, 128, 63, 50, 28], [101, 122, 99, 30, 29], [125, 126, 134, 46, 28], [146, 138, 167, 82, 24]];
const PALM = "M66 124 Q64 108 82 108 L144 112 Q160 116 158 136 L152 196 Q148 214 128 214 L92 214 Q74 212 70 190 Z";
function One({ side, lit }: { side: Side; lit?: number }) {
  const at = (x: number) => (side === "R" ? x : 192 - x);
  return <g>{([["edge", 3], ["skin", 0]] as const).map(([k, more]) => <g key={k} className={k}><path d={PALM} strokeWidth={more} transform={side === "L" ? "translate(192 0) scale(-1 1)" : undefined} />{FINGERS.map(([x0, y0, x1, y1, w], i) => <line key={i} x1={at(x0)} y1={y0} x2={at(x1)} y2={y1} strokeWidth={w + more} />)}</g>)}
    {FINGERS.map(([, , x, y], i) => <g key={i} className={`tip ${lit === i + 1 ? "lit" : ""}`}><circle cx={at(x)} cy={y} r={11.5} /><text x={at(x)} y={y + 5}>{i + 1}</text></g>)}</g>;
}
export function Hands({ show, lit, small }: { show: Side | "both"; lit?: number; small?: boolean }) {
  const t = useT(), sides: Side[] = show === "both" ? ["L", "R"] : [show], name = { L: t("Mano izquierda", "Left hand"), R: t("Mano derecha", "Right hand") };
  return <div className={`hands-figure ${small ? "small" : ""}`} role="img" aria-label={`${sides.map((s) => name[s]).join(", ")}. ${t("1 pulgar, 2 índice, 3 corazón, 4 anular, 5 meñique", "1 thumb, 2 index, 3 middle, 4 ring, 5 little finger")}`}>{sides.map((s) => <figure key={s} className={s === "L" ? "left" : "right"} aria-hidden="true"><svg viewBox="0 0 192 220"><One side={s} lit={lit} /></svg><figcaption>{name[s]}</figcaption></figure>)}</div>;
}
