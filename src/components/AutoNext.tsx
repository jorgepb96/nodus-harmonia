import { useEffect, useRef, useState } from "react";
import { useT } from "../i18n";
import { useReading } from "../voice";

/** Counts down to what comes next. It was done well, so playing on does not stop it: only asking to stay does. */
export function AutoNext({ onGo, onStay, seconds = 3 }: { onGo: () => void; onStay: () => void; seconds?: number }) {
  const t = useT(), reading = useReading(), [left, setLeft] = useState(seconds), go = useRef(onGo), stay = useRef(onStay); go.current = onGo; stay.current = onStay;
  // It lets the voice finish its sentence.
  useEffect(() => { if (left <= 0) { if (!reading) go.current(); return; } const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); }, [left, reading]);
  return <span className="auto-next" role="status"><b>{t(`Siguiente en ${Math.max(1, left)}`, `Next in ${Math.max(1, left)}`)}</b><button type="button" className="link" onClick={() => stay.current()}>{t("Quedarme aquí", "Stay here")}</button></span>;
}
