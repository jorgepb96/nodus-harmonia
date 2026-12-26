/** How large a score is shown: a short piece fills the room it has, in the middle; a long one keeps the size chosen. */
import { layoutOptions } from "./score.ts";

export interface Room { width: number; height: number }
export interface Arranged { /** The layout asked of the engraver. */ key: string; pages: string[]; /** How much the drawing is enlarged. */ zoom: number }
/** The size at which a score is shown as it is. */
const BASE = 45, SHORT = 40, GROW = [2.1, 1.9, 1.7, 1.5, 1.35, 1.2, 1.1];
const boxes = (pages: string[]) => pages.map((p) => { const b = /viewBox="([^"]+)"/.exec(p)?.[1].split(/\s+/).map(Number) ?? []; return { w: b[2] || 0, h: b[3] || 0 }; });
const heightOf = (pages: string[]) => boxes(pages).reduce((n, b) => n + b.h, 0), widthOf = (pages: string[]) => Math.max(0, ...boxes(pages).map((b) => b.w));
/** Bars on each line, read from the drawing. */
export const barsByLine = (pages: string[]) => pages.flatMap((p) => p.split(/class="system[" ]/).slice(1).map((s) => (s.match(/class="measure[" ]/g) ?? []).length));
/** A last line with a single bar looks like a mistake. */
const even = (pages: string[]) => { const n = barsByLine(pages); return n.length < 2 || n[n.length - 1] * 2 >= Math.max(...n); };

/** Lays the score out for its room. `before` is what is drawn now, not to draw it twice; `stale` says that another layout has been asked for since. */
export async function arrange(layout: (o: Record<string, unknown>) => Promise<{ pages: string[] }>, bars: number, room: Room, size: number, line: boolean, before: Arranged | null, stale: () => boolean = () => false): Promise<Arranged | null> {
  let now = before;
  const lay = async (o: Record<string, unknown>) => { const key = JSON.stringify(o); if (now?.key !== key) now = { key, pages: (await layout(o)).pages, zoom: 1 }; return now.pages; };
  if (line) {
    // On one line there is height to spare, less so on a small screen, where fewer bars would be seen ahead.
    const o = layoutOptions(room.width, size, true), pages = await lay(o); if (stale()) return null;
    const most = room.width >= 900 ? 1.8 : room.width >= 600 ? 1.45 : 1.2, zoom = Math.max(1, Math.min(most, (room.height * 0.8) / ((heightOf(pages) * BASE) / size || 1)));
    // A piece that fits whole stays whole: nothing to scroll for a few pixels.
    const own = widthOf(pages); return { key: JSON.stringify(o), pages, zoom: own <= room.width ? Math.max(1, Math.min(zoom, room.width / own)) : zoom };
  }
  const short = bars <= SHORT, at = (zoom: number, s: number) => ({ ...layoutOptions(room.width / zoom, s), adjustPageWidth: short });
  let zoom = 1;
  if (short) {
    let first = 0; zoom = 0;
    for (const k of GROW) { const p = await lay(at(k, BASE)); if (stale()) return null; if (heightOf(p) * k > room.height || widthOf(p) * k > room.width + 4) continue; first ||= k; if (even(p)) { zoom = k; break; } }
    zoom ||= first || 1;
  }
  const o = at(zoom, size), pages = await lay(o); return stale() ? null : { key: JSON.stringify(o), pages, zoom };
}
