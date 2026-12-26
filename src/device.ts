/** What it runs on. A phone or a tablet is held and touched: larger keys, no computer keyboard, and its own name. */
const hand = typeof document !== "undefined" && (matchMedia("(hover: none) and (pointer: coarse)").matches || /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
export const DEVICE: "computer" | "tablet" | "phone" = !hand ? "computer" : Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";
export const HANDHELD = DEVICE !== "computer";
if (typeof document !== "undefined") { document.documentElement.classList.toggle("handheld", HANDHELD); document.documentElement.classList.toggle("phone", DEVICE === "phone"); }
const WORDS: [RegExp, string][] = [[/(?<!(?:aplicación|app) (?:de|para) )\bordenador\b/g, "dispositivo"], [/\bcomputer\b/g, "device"], [/\bordinateur\b/g, "appareil"], [/(?<!(?:aplicativo|app) (?:de|para) )\bcomputador\b/g, "dispositivo"]];
/** The texts speak of the computer; on a phone or a tablet, of the device. */
export const here = (text: string) => (HANDHELD ? WORDS.reduce((s, [a, b]) => s.replace(a, b), text) : text);
/** Inside the app for iPhone and iPad, and not in a browser. */
export const NATIVE = typeof window !== "undefined" && "webkit" in window && Boolean((window as { webkit?: { messageHandlers?: { sync?: unknown } } }).webkit?.messageHandlers?.sync);
