import { useEffect, useRef, useState } from "react";
import { keys } from "../audio";
import { useT } from "../i18n";
import { useReading } from "../voice";

/** Counts down to what comes next. Playing again or pressing anything else means staying. */
export function AutoNext({ onGo, onStay, seconds = 3 }: { onGo: () => void; onStay: () => void; seconds?: number }) {
  const t = useT(), reading = useReading(), [left, setLeft] = useState(seconds), go = useRef(onGo), stay = useRef(onStay); go.current = onGo; stay.current = onStay;
  // While the voice says why, it waits.
  useEffect(() => { if (reading) return; if (left <= 0) { go.current(); return; } const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); }, [left, reading]);
  useEffect(() => {
    // The last chord may still be arriving.
    const born = performance.now(), off = keys.on((e) => { if (e.type === "on" && performance.now() - born > 500) stay.current(); }), press = () => stay.current();
    window.addEventListener("pointerdown", press); return () => { off(); window.removeEventListener("pointerdown", press); };
  }, []);
  return <span className="auto-next" role="status"><b>{t(`Siguiente en ${Math.max(1, left)}`, `Next in ${Math.max(1, left)}`)}</b><button type="button" className="link" onClick={() => stay.current()}>{t("Quedarme aquí", "Stay here")}</button></span>;
}
