import { useSyncExternalStore } from "react";
/** A phone held upright: sections go in a bar at the bottom. Anything wider keeps the side menu. */
export const PHONE = "(max-width: 699px) and (min-height: 500px)";
export const useMedia = (query: string) => useSyncExternalStore((f) => { const m = matchMedia(query); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => matchMedia(query).matches);
