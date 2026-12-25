import mark from "../../build/nodus-harmonia-mark.svg";
import small from "../../build/nodus-harmonia-mark-small.svg";
/** The circle of fifths around the Nodus N. Below 40 px, the drawing made for small sizes. */
export function HarmoniaMark({ size = 28 }: { size?: number }) {
  return <span className="harmonia-mark" style={{ width: size, height: size }} aria-hidden="true"><img src={size < 40 ? small : mark} alt="" width={size} height={size} /></span>;
}
