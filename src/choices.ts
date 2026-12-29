/** Questions answered from the piano: the white keys, from C on, are the options from left to right, in any octave. */
import { useEffect, useRef } from "react";
import { keys } from "./audio";
import { useMidi } from "./components/Shell";
import { useLanguage } from "./i18n";
import { useMic } from "./mic";
import { noteName } from "./music/theory";
import { useApp } from "./state";

const WHITE = [0, 2, 4, 5, 7, 9, 11];
export const optionOf = (midi: number) => WHITE.indexOf(midi % 12);
/** What was still being played when the question came up is not an answer. */
const CALM = 400;
/** `question` changes with each question. Gives what to write on each option while there is a piano. */
export function useChoiceKeys(question: unknown, n: number, open: boolean, choose: (i: number) => void, calm = CALM, /** The options are notes: each one is answered with its own key. */ pcs?: number[]) {
  const { settings } = useApp(), lang = useLanguage(), piano = Boolean(useMidi().input), ear = useMic().on, now = useRef(choose), own = useRef(pcs), since = useRef(0); now.current = choose; own.current = pcs;
  useEffect(() => { since.current = performance.now(); }, [question]);
  useEffect(() => {
    if (!open) return;
    // On the drawn keyboard one looks and listens; the options themselves are there to be touched.
    return keys.on((e) => { const i = own.current ? own.current.indexOf(e.midi % 12) : optionOf(e.midi); if (e.type !== "on" || (e.source === "screen" && !e.typed) || i < 0 || i >= n || performance.now() - since.current < calm || document.querySelector("dialog[open]")) return; now.current(i); });
  }, [open, n, calm]);
  return (i: number) => ((piano || ear) && !pcs && i < WHITE.length ? noteName(60 + WHITE[i], lang, settings.notes) : undefined);
}
