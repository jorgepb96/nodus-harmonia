/** When a cabled piano keeps sending the right note in another octave, the player is told what to do instead of being marked wrong for ever. */
import { OctaveWatch } from "./engine/keymap";
import type { KeyEvent } from "./audio";
export const OCTAVES_OFF = "harmonia:octaves";
const watch = new OctaveWatch();
export function sawKey(e: KeyEvent, wanted: readonly number[]) { if (e.source === "piano" && watch.saw(e.midi, wanted)) window.dispatchEvent(new Event(OCTAVES_OFF)); }
