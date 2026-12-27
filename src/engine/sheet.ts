/**
 * The engraved page once it is on screen: colours its notes, moves the cursor
 * and finds which bar was clicked. Kept away from React so that sixty frames a
 * second cost nothing.
 */
import type { ScoreModel } from "./model.ts";
import { stepsOf, type Step } from "./model.ts";
import type { NoteState } from "./practice.ts";

interface Spot { x: number; top: number; height: number; page: number }
/** A moment the line goes through: some notes, or the beginning of a bar where nothing is played. */
interface Stop { ms: number; m: number; step: Step | null }
interface BarBox { page: number; x: number; w: number; top: number; height: number; written: number }
export class Sheet {
  private cursor: HTMLElement;
  private shade: HTMLElement;
  private stops: Stop[];
  private spots = new Map<number, Spot | null>();
  private bars: BarBox[] | null = null;
  private byId = new Map<string, Element | null>();
  private nextIds: string[] = [];
  private marked = new Set<Element>();
  private row = -1;
  /** On a single line: where the page is heading, and where it is. Kept apart because the browser rounds it. */
  private line: boolean | null = null; private goal = -1; private left = 0; private calm = matchMedia("(prefers-reduced-motion: reduce)");
  constructor(readonly root: HTMLElement, private scroller: HTMLElement, readonly model: ScoreModel) {
    this.stops = stopsOf(model);
    this.shade = this.layer("sheet-selection"); this.cursor = this.layer("sheet-cursor");
  }
  private layer(cls: string) { this.root.querySelector(`:scope > .${cls}`)?.remove(); const d = document.createElement("div"); d.className = cls; this.root.append(d); return d; }
  /** After a new layout every place is measured again. */
  forget() { this.spots.clear(); this.bars = null; this.byId.clear(); this.row = -1; this.line = null; this.goal = -1; }
  private el(id: string) { let e = this.byId.get(id); if (e === undefined) { e = this.root.querySelector(`[id="${CSS.escape(id)}"]`) ?? null; this.byId.set(id, e); } return e; }
  private pageOf(e: Element) { return Number(e.closest<HTMLElement>("[data-page]")?.dataset.page ?? 0); }
  private rel(r: DOMRect) { const o = this.root.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }
  mark(id: string, s: NoteState) { const e = this.el(id); if (!e) return; e.classList.remove("s-good", "s-early", "s-late", "s-missed", "s-wrong"); if (s !== "pending") { e.classList.add(`s-${s}`); this.marked.add(e); } }
  clear() { for (const e of this.marked) e.classList.remove("s-good", "s-early", "s-late", "s-missed", "s-wrong"); this.marked.clear(); this.next([]); }
  next(ids: string[]) {
    if (ids.length === this.nextIds.length && ids.every((x, i) => x === this.nextIds[i])) return;
    for (const i of this.nextIds) this.el(i)?.classList.remove("s-next"); for (const i of ids) this.el(i)?.classList.add("s-next"); this.nextIds = ids;
  }
  private spot(i: number): Spot | null {
    let s = this.spots.get(i);
    if (s !== undefined) return s;
    s = null;
    const stop = this.stops[i];
    if (stop && !stop.step) s = this.opening(stop.m);
    for (const n of stop?.step?.notes ?? []) {
      const e = this.el(n.id); if (!e) continue;
      const head = e.querySelector(".notehead") ?? e, h = this.rel(head.getBoundingClientRect()), sys = this.rel((e.closest(".system") ?? e).getBoundingClientRect());
      s = { x: h.x + h.w / 2, top: sys.y, height: sys.h, page: this.pageOf(e) }; break;
    }
    this.spots.set(i, s); return s;
  }
  /** Where a bar that begins with a rest, or with a note that is still held, begins to count. */
  private opening(m: number): Spot | null {
    const id = this.model.measures[m]?.id, e = id === undefined ? null : this.el(id), box = this.boxes().find((b) => b.written === this.model.measures[m].written); if (!e || !box) return null;
    const first = [...e.querySelectorAll(".notehead,.rest")].map((x) => this.rel(x.getBoundingClientRect())).filter((r) => r.w > 0).map((r) => r.x + r.w / 2);
    const signs = [...e.querySelectorAll(":scope > .staff > :is(.clef,.keySig,.meterSig)")].map((x) => this.rel(x.getBoundingClientRect())).filter((r) => r.w > 0).map((r) => r.x + r.w);
    return { x: first.length ? Math.min(...first) : Math.max(box.x, ...signs) + 10, top: box.top, height: box.height, page: box.page };
  }
  private at = 0;
  /** Moves the cursor to a position in the music, gliding from note to note and, where the line or the piece ends, up to its last bar line. */
  place(ms: number, glide: boolean, follow = true) {
    const s = this.stops;
    if (!s.length) return;
    if (this.at >= s.length || s[this.at].ms > ms) this.at = 0;
    while (this.at + 1 < s.length && s[this.at + 1].ms <= ms + 0.5) this.at++;
    const a = this.spot(this.at), from = s[this.at], to = s[this.at + 1];
    if (!a) return;
    let x = a.x;
    if (glide) {
      const b = to ? this.spot(this.at + 1) : null, bars = this.model.measures, here = bars[from.m]?.written, there = to && bars[to.m]?.written, end = to?.ms ?? this.model.totalMs;
      const goal = b && Math.abs(b.top - a.top) < 4 && b.x > a.x && (there === here || there === here + 1) ? b.x : this.boxes().filter((k) => k.written === here).map((k) => k.x + k.w)[0] ?? a.x;
      if (goal > a.x && end > from.ms) x += (goal - a.x) * Math.max(0, Math.min(1, (ms - from.ms) / (end - from.ms)));
    }
    this.cursor.style.transform = `translate(${x}px,${a.top - 6}px)`; this.cursor.style.height = `${a.height + 12}px`; this.cursor.style.opacity = "1";
    if (follow && this.oneLine) this.slide(x + this.root.offsetLeft);
    else if (follow && Math.abs(this.row - a.top) > 4) {
      this.row = a.top;
      const v = this.scroller, y = a.top + this.root.offsetTop, free = v.clientHeight - a.height;
      // The line being played stays in the upper part, with the next one in sight.
      // Where only one line fits, it is right in the middle.
      if (free < a.height * 0.9) { v.scrollTo({ top: Math.max(0, y - free / 2), behavior: this.calm.matches || v.scrollTop === 0 ? "auto" : "smooth" }); return; }
      if (y < v.scrollTop + 8 || y + a.height > v.scrollTop + v.clientHeight - Math.min(free * 0.5, a.height * 0.9)) v.scrollTo({ top: Math.max(0, y - Math.max(14, Math.min(free * 0.2, 60))), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
  /** The whole piece on one line that does not fit. */
  private get oneLine() { return (this.line ??= this.root.offsetWidth > this.scroller.clientWidth && this.root.querySelectorAll(".system").length === 1); }
  /** The music runs under a cursor that stays where the eye can see what is coming. By hand one can still look elsewhere while nothing sounds. */
  private slide(x: number) {
    const v = this.scroller, w = v.clientWidth, goal = Math.max(0, Math.min(v.scrollWidth - w, x - w * 0.3));
    if (this.calm.matches) { if (this.goal !== goal && (x < v.scrollLeft + 20 || x > v.scrollLeft + w * 0.8)) v.scrollLeft = Math.max(0, x - w * 0.12); this.goal = goal; return; }
    if (this.goal === goal) return;
    if (Math.abs(v.scrollLeft - this.left) > 2) this.left = v.scrollLeft;
    const gap = goal - this.left; this.left = Math.abs(gap) > w * 2 || Math.abs(gap) < 0.5 ? goal : this.left + gap * 0.16; v.scrollLeft = this.left;
    if (this.left === goal) this.goal = goal;
  }
  hideCursor() { this.cursor.style.opacity = "0"; }
  private boxes() {
    if (this.bars) return this.bars;
    const seen = new Set<number>(); this.bars = [];
    for (const m of this.model.measures) {
      if (seen.has(m.written)) continue; seen.add(m.written);
      const e = this.el(m.id); if (!e) continue;
      const lines = [...e.querySelectorAll(":scope > .staff")].map((x) => this.rel(x.getBoundingClientRect())), sys = this.rel((e.closest(".system") ?? e).getBoundingClientRect());
      if (!lines.length) continue;
      const x = Math.min(...lines.map((l) => l.x)), r = Math.max(...lines.map((l) => l.x + l.w));
      this.bars.push({ page: this.pageOf(e), x, w: r - x, top: sys.y, height: sys.h, written: m.written });
    }
    return this.bars;
  }
  barAt(clientX: number, clientY: number): number | null {
    const o = this.root.getBoundingClientRect(), x = clientX - o.left, y = clientY - o.top;
    let best: BarBox | null = null, d = Infinity;
    for (const b of this.boxes()) { const dx = Math.max(b.x - x, 0, x - b.x - b.w), dy = Math.max(b.top - y, 0, y - b.top - b.height), k = dx + dy * 2; if (k < d) { d = k; best = b; } }
    return best && d < 60 ? best.written : null;
  }
  /** The note under a finger or the pointer, if there is one close by. */
  noteAt(clientX: number, clientY: number, reach = 20): string | null {
    let best: string | null = null, d = reach; const seen = new Set<string>();
    for (const n of this.model.notes) {
      if (n.grace || seen.has(n.id)) continue; seen.add(n.id); const head = this.el(n.id)?.querySelector(".notehead"); if (!head) continue;
      const r = head.getBoundingClientRect(), k = Math.hypot(Math.max(r.left - clientX, 0, clientX - r.right), Math.max(r.top - clientY, 0, clientY - r.bottom)); if (k < d) { d = k; best = n.id; }
    }
    return best;
  }
  /** The note being written on. */
  point(id: string | null) { for (const e of this.root.querySelectorAll(".s-pointed")) e.classList.remove("s-pointed"); if (id) this.el(id)?.classList.add("s-pointed"); }
  select(from: number | null, to: number | null) {
    this.shade.replaceChildren();
    if (from === null || to === null) return;
    const rows = new Map<number, { x: number; r: number; top: number; h: number }>();
    for (const b of this.boxes()) if (b.written >= from && b.written <= to) { const k = Math.round(b.top), q = rows.get(k); if (q) { q.x = Math.min(q.x, b.x); q.r = Math.max(q.r, b.x + b.w); } else rows.set(k, { x: b.x, r: b.x + b.w, top: b.top, h: b.height }); }
    for (const q of rows.values()) { const d = document.createElement("i"); Object.assign(d.style, { left: `${q.x - 3}px`, width: `${q.r - q.x + 6}px`, top: `${q.top - 8}px`, height: `${q.h + 16}px` }); this.shade.append(d); }
  }
  reveal(written: number) { const b = this.boxes().find((x) => x.written === written); if (b) this.scroller.scrollTo(this.oneLine ? { left: Math.max(0, b.x + this.root.offsetLeft - 40) } : { top: Math.max(0, b.top + this.root.offsetTop - 40) }); }
}
/** Every bar has its beginning among them, so that silences take the time they are written with. */
export function stopsOf(model: ScoreModel): Stop[] {
  const steps: Stop[] = stepsOf(model.notes.filter((n) => !n.grace)).map((step) => ({ ms: step.ms, m: step.notes[0].m, step })), all = [...steps]; let k = 0;
  model.measures.forEach((b, m) => { while (k < steps.length && steps[k].ms < b.ms - 1) k++; if (!(k < steps.length && steps[k].ms <= b.ms + 1)) all.push({ ms: b.ms, m, step: null }); });
  return all.sort((a, b) => a.ms - b.ms);
}
/** Bars as played for a stretch of bars as written: repeats inside it are kept, those outside are not. */
export function playedRange(model: ScoreModel, a: number, b: number) {
  const m = model.measures; const first = Math.max(0, m.findIndex((x) => x.written === a)); let best = { from: first, to: first - 1 };
  // A first ending goes back before going on, so the first time through may not be the one that gets to the end.
  for (let from = first; from < m.length; from++) if (m[from].written === a) {
    let to = from; for (let i = from; i < m.length && m[i].written >= a && m[i].written <= b; i++) { to = i; if (m[i].written === b) return { from, to }; }
  }
  // Never in one go, as when it begins in an ending that is not the last: as much as can be played on the way to the last bar.
  for (let to = 0; to < m.length; to++) if (m[to].written === b) { let from = to; while (from > 0 && m[from - 1].written >= a && m[from - 1].written < m[from].written) from--; if (to - from > best.to - best.from) best = { from, to }; }
  return { from: best.from, to: Math.max(best.from, best.to) };
}
