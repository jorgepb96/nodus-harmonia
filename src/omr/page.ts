/**
 * Finds the staves of a printed page and straightens each system into the picture that the
 * recogniser expects. Works on plain grey pixels, so it can be tested without a window.
 */
export interface Grey { w: number; h: number; px: Uint8Array | Uint8ClampedArray }
/** One staff: where its top line and its spacing are along the page. */
export interface StaffLine { x0: number; x1: number; top(x: number): number; space: number }
export interface System { staves: StaffLine[]; grand: boolean }
export const CANVAS = { w: 1280, h: 256 };
const WIDTH = 1920;

export function resize(g: Grey, w: number): Grey {
  if (g.w === w) return g; const k = g.w / w, h = Math.max(1, Math.round(g.h / k)), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = area(g, x * k, y * k, k);
  return { w, h, px: out };
}
/** Mean of a square of `k` pixels, or between pixels when enlarging. */
function area(g: Grey, x: number, y: number, k: number) {
  if (k <= 1) { const a = Math.min(g.w - 1, Math.max(0, x)), b = Math.min(g.h - 1, Math.max(0, y)), i = Math.floor(a), j = Math.floor(b), i2 = Math.min(g.w - 1, i + 1), j2 = Math.min(g.h - 1, j + 1), u = a - i, v = b - j; return (g.px[j * g.w + i] * (1 - u) + g.px[j * g.w + i2] * u) * (1 - v) + (g.px[j2 * g.w + i] * (1 - u) + g.px[j2 * g.w + i2] * u) * v; }
  const x1 = Math.min(g.w, x + k), y1 = Math.min(g.h, y + k); let s = 0, n = 0;
  for (let j = Math.floor(y); j < y1; j++) { const wy = Math.min(j + 1, y1) - Math.max(j, y); for (let i = Math.floor(x); i < x1; i++) { const q = wy * (Math.min(i + 1, x1) - Math.max(i, x)); s += q * g.px[j * g.w + i]; n += q; } }
  return n ? s / n : 255;
}
/** Evens out shadows: the paper becomes white everywhere. */
export function flatten(g: Grey): Grey {
  const n = 28, cw = g.w / n, rows = Math.max(4, Math.round(g.h / cw)), ch = g.h / rows, paper = new Float32Array(n * rows), out = new Uint8Array(g.w * g.h);
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const hist = new Uint32Array(256); let k = 0; for (let y = Math.floor(r * ch); y < (r + 1) * ch && y < g.h; y += 2) for (let x = Math.floor(c * cw); x < (c + 1) * cw && x < g.w; x += 2) { hist[g.px[y * g.w + x]]++; k++; } let left = k * 0.15, v = 255; while (v > 0 && (left -= hist[v]) > 0) v--; paper[r * n + c] = Math.max(40, v); }
  for (let y = 0; y < g.h; y++) { const b = Math.max(0, Math.min(rows - 1, y / ch - 0.5)), r = Math.floor(b), r2 = Math.min(rows - 1, r + 1), v = b - r; for (let x = 0; x < g.w; x++) { const a = Math.max(0, Math.min(n - 1, x / cw - 0.5)), c = Math.floor(a), c2 = Math.min(n - 1, c + 1), u = a - c, p = (paper[r * n + c] * (1 - u) + paper[r * n + c2] * u) * (1 - v) + (paper[r2 * n + c] * (1 - u) + paper[r2 * n + c2] * u) * v; out[y * g.w + x] = Math.min(255, (g.px[y * g.w + x] * 255) / p); } }
  return { w: g.w, h: g.h, px: out };
}
export function rotate(g: Grey, deg: number): Grey {
  const a = (deg * Math.PI) / 180, s = Math.sin(a), c = Math.cos(a), out = new Uint8Array(g.w * g.h), cx = g.w / 2, cy = g.h / 2;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const u = cx + (x - cx) * c - (y - cy) * s, v = cy + (x - cx) * s + (y - cy) * c; out[y * g.w + x] = u < 0 || v < 0 || u > g.w - 1 || v > g.h - 1 ? 255 : area(g, u, v, 1); }
  return { w: g.w, h: g.h, px: out };
}
/** How many degrees the page leans: the angle at which the rows are most unlike each other. */
export function lean(g: Grey): number {
  const s = resize(g, 640), ink: [number, number][] = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.px[y * s.w + x] < 150) ink.push([x - s.w / 2, y - s.h / 2]); if (ink.length < 200) return 0;
  const test = (d: number) => { const k = Math.tan((d * Math.PI) / 180), rows = new Float64Array(s.h * 2); for (const [x, y] of ink) { const r = y - x * k + s.h; if (r >= 0 && r < rows.length) rows[Math.floor(r)]++; } let e = 0; for (let i = 1; i < rows.length; i++) e += (rows[i] - rows[i - 1]) ** 2; return e; };
  let best = 0, top = test(0) * 1.02; for (let d = -8; d <= 8; d += 0.5) { const v = test(d); if (v > top) { top = v; best = d; } } const around = best; for (let d = around - 0.4; d <= around + 0.41; d += 0.1) { const v = test(d); if (v > top) { top = v; best = d; } }
  return Math.abs(best) < 0.15 ? 0 : best;
}
/** Usual distance between two lines of a staff, and how thick they are. */
function spacing(ink: Uint8Array, w: number, h: number) {
  const pair = new Uint32Array(120), thick = new Uint32Array(40);
  for (let x = 0; x < w; x += 3) { let run = 0, last = 0, on = 0; for (let y = 0; y < h; y++) { const v = ink[y * w + x]; if (v === on) { run++; continue; } if (on && run < 40) { thick[run]++; if (last + run < 120 && run <= 12) pair[last + run]++; } else if (!on) last = run; on = v; run = 1; } }
  let space = 0, top = 0; for (let i = 7; i < 70; i++) { const v = pair[i] + pair[i - 1] * 0.5 + pair[i + 1] * 0.5; if (v > top) { top = v; space = i; } }
  let line = 2, best = 0; for (let i = 1; i < Math.max(3, space / 2.5); i++) if (thick[i] > best) { best = thick[i]; line = i; }
  return { space, line };
}
/** What is darker than its surroundings: thin lines in a blurred photograph are only a little grey. */
function inked(g: Grey) {
  const { w, h, px } = g, R = 18, sum = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += px[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1), m = (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)), v = px[y * w + x]; out[y * w + x] = v < 110 || (v < m * 0.88 && v < 226) ? 1 : 0; }
  return out;
}
export function findStaves(g: Grey): { staves: StaffLine[]; ink: Uint8Array; space: number } {
  const { w, h } = g, ink = inked(g);
  const { space, line } = spacing(ink, w, h); if (!space) return { staves: [], ink, space };
  // Only thin horizontal ink counts: heads, stems and letters are left out.
  const thin = new Uint8Array(w * h), most = Math.max(line * 1.8 + 1, 3); for (let x = 0; x < w; x++) for (let y = 0; y < h;) { if (!ink[y * w + x]) { y++; continue; } let e = y; while (e < h && ink[e * w + x]) e++; if (e - y <= most) for (let k = y; k < e; k++) thin[k * w + x] = 1; y = e; }
  const SW = 24, strips = Math.floor(w / SW), raw: Float32Array[] = []; for (let s = 0; s < strips; s++) { const r = new Float32Array(h); for (let y = 0; y < h; y++) { let n = 0; for (let x = s * SW; x < (s + 1) * SW; x++) n += thin[y * w + x]; r[y] = n / SW; } raw.push(r); }
  const found: { y: number; v: number; sp: number }[][] = raw.map((_, s) => {
    const r = new Float32Array(h); let n = 0; for (let q = Math.max(0, s - 1); q <= Math.min(strips - 1, s + 1); q++) { n++; for (let y = 0; y < h; y++) r[y] += raw[q][y]; } for (let y = 0; y < h; y++) r[y] /= n;
    const at = (y: number) => { const k = Math.round(y); return Math.max(r[k] ?? 0, r[k - 1] ?? 0, r[k + 1] ?? 0); }, best = new Float32Array(h), spOf = new Float32Array(h);
    for (let y = 1; y < h - 4 * space - 2; y++) { if (at(y) < 0.3) continue; for (const f of [0.94, 0.97, 1, 1.03, 1.06]) { const sp = space * f; let sum = 0, min = 1; for (let k = 0; k < 5; k++) { const v = at(y + k * sp); sum += v; min = Math.min(min, v); } const out = Math.max(at(y - sp), at(y + 5 * sp)), v = sum / 5 + 0.5 * min - 0.12 * out - Math.abs(f - 1) * 0.6; if (min > 0.12 && v > best[y]) { best[y] = v; spOf[y] = sp; } } }
    const list: { y: number; v: number; sp: number }[] = []; for (;;) { let y = 0; for (let k = 1; k < h; k++) if (best[k] > best[y]) y = k; if (best[y] < 0.62) break; let a = y, b = y; while (best[a - 1] >= best[y] * 0.985) a--; while (best[b + 1] >= best[y] * 0.985) b++; list.push({ y: (a + b) / 2, v: best[y], sp: spOf[y] }); best.fill(0, Math.max(0, Math.round(y - 4.6 * space)), Math.round(y + 4.6 * space)); }
    return list;
  });
  const chains: { s: number[]; y: number[]; sp: number[] }[] = [];
  for (let s = 0; s < strips; s++) for (const p of found[s]) {
    let best: (typeof chains)[number] | null = null, d = space * 0.55; for (const c of chains) { const last = c.s.length - 1, gap = s - c.s[last]; if (gap < 1 || gap > 14) continue; const e = Math.abs(c.y[last] - p.y); if (e < d + gap * 0.3) { d = e; best = c; } }
    if (best) { best.s.push(s); best.y.push(p.y); best.sp.push(p.sp); } else chains.push({ s: [s], y: [p.y], sp: [p.sp] });
  }
  const staves: StaffLine[] = [];
  for (const c of chains) {
    const first = c.s[0], end = c.s[c.s.length - 1], span = end - first + 1; if (span < strips * 0.14 || c.s.length < span * 0.4) continue;
    const y = c.y.map((_, i) => median(c.y.slice(Math.max(0, i - 3), i + 4))), xs = c.s.map((s) => (s + 0.5) * SW);
    staves.push({ x0: first * SW, x1: (end + 1) * SW, space: median(c.sp), top(x) { let i = 0; while (i < xs.length - 1 && xs[i + 1] < x) i++; if (x <= xs[0]) return y[0]; if (i >= xs.length - 1) return y[y.length - 1]; const u = (x - xs[i]) / (xs[i + 1] - xs[i]); return y[i] + (y[i + 1] - y[i]) * u; } });
  }
  // A staff broken in two by a dense bar is one staff.
  staves.sort((a, b) => a.x0 - b.x0);
  for (let i = 0; i < staves.length; i++) for (let j = i + 1; j < staves.length; j++) {
    const a = staves[i], b = staves[j]; if (b.x0 < a.x1 - 2 * SW || Math.abs(a.top(a.x1) - b.top(b.x0)) > space * 0.9) continue;
    const cut = (a.x1 + b.x0) / 2, f = a.top, g2 = b.top, ax = a.x1, bx = b.x0; staves[i] = { x0: a.x0, x1: b.x1, space: (a.space + b.space) / 2, top: (x) => (x <= ax ? f(x) : x >= bx ? g2(x) : bx > ax ? f(ax) + ((g2(bx) - f(ax)) * (x - ax)) / (bx - ax) : x < cut ? f(x) : g2(x)) }; staves.splice(j, 1); j = i;
  }
  // The ends: as far as the lines themselves go.
  for (const s of staves) {
    const on = (x: number) => { let n = 0; for (let k = 0; k < 5; k++) { const y = Math.round(s.top(x) + k * s.space); for (let d = -3; d <= 3; d++) if (ink[(y + d) * w + x]) { n++; break; } } return n; };
    for (const dir of [-1, 1]) { let x = dir < 0 ? s.x0 : s.x1 - 1, off = 0, good = x; let run = 0; while (x > 1 && x < w - 1 && off < 5 * space) { x += dir; const n = on(x); run = n >= 4 ? run + 1 : 0; if (off < space ? n >= 3 : run > space * 0.6) { off = 0; good = x; } else off++; } if (dir < 0) s.x0 = good; else s.x1 = good; }
  }
  staves.sort((a, b) => mid(a) - mid(b)); return { staves, ink, space };
}
const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
const mid = (s: StaffLine) => s.top((s.x0 + s.x1) / 2);
/** Bar lines that run without a break from one staff to the next. */
function links(ink: Uint8Array, w: number, a: StaffLine, b: StaffLine, broken = 0.08): number {
  const from = Math.max(a.x0, b.x0) - 2 * a.space, to = Math.min(a.x1, b.x1) + 2 * a.space; let n = 0, last = -1e9;
  for (let x = Math.max(1, Math.round(from)); x < Math.min(w - 1, to); x++) { const y0 = Math.round(a.top(x) + 4 * a.space), y1 = Math.round(b.top(x)); if (y1 - y0 < 2 || y1 - y0 > 30 * a.space) continue; const most = (y1 - y0) * broken; let miss = 0, c = x; for (let y = y0; y <= y1 && miss <= most; y++) { if (ink[y * w + c]) continue; if (ink[y * w + c - 1]) c--; else if (ink[y * w + c + 1]) c++; else miss++; } if (Math.abs(c - x) <= 2 + (y1 - y0) * 0.05 && miss <= most) { if (x - last > 1.5 * a.space) n++; last = x; } }
  return n;
}
/** Joins the two staves of a piano; a voice or another instrument above them is left out. */
export function systemsOf(staves: StaffLine[], ink: Uint8Array, w: number): { systems: System[]; others: number } {
  let n = staves.slice(1).map((b, i) => links(ink, w, staves[i], b)); if (!n.some(Boolean)) n = staves.slice(1).map((b, i) => links(ink, w, staves[i], b, 0.25)); const out: System[] = []; for (let i = 0; i < staves.length; i++) if ((n[i] ?? 0) > 0 && (n[i] ?? 0) >= (n[i + 1] ?? 0)) { out.push({ staves: [staves[i], staves[i + 1]], grand: true }); i++; } else out.push({ staves: [staves[i]], grand: false });
  // Where some systems are plainly a pair, two staves just as near each other are one too.
  const near = median(out.filter((s) => s.grand).map((s) => mid(s.staves[1]) - mid(s.staves[0]))); if (near) for (let i = 0; i + 1 < out.length; i++) { const a = out[i], b = out[i + 1]; if (!a.grand && !b.grand && Math.abs(mid(b.staves[0]) - mid(a.staves[0]) - near) < near * 0.3) out.splice(i, 2, { staves: [a.staves[0], b.staves[0]], grand: true }); }
  const grand = out.filter((s) => s.grand);
  // In a photograph the bar lines may be broken: with every staff alone and an even number, near ones go together.
  if (!grand.length && staves.length >= 2 && staves.length % 2 === 0) { const gaps = staves.slice(1).map((b, i) => mid(b) - mid(staves[i])), odd = gaps.filter((_, i) => i % 2), even = gaps.filter((_, i) => i % 2 === 0); if (odd.length && Math.max(...even) < Math.min(...odd) * 0.93) return { systems: Array.from({ length: staves.length / 2 }, (_, i) => ({ staves: [staves[2 * i], staves[2 * i + 1]], grand: true })), others: 0 }; }
  return grand.length ? { systems: grand, others: out.length - grand.length } : { systems: out, others: 0 };
}
/** The straightened picture of one system, 1280 by 256, with white around it. */
export function crop(g: Grey, system: System, all: StaffLine[]): Uint8Array {
  const first = system.staves[0], last = system.staves[system.staves.length - 1], sp = system.staves.reduce((s, x) => s + x.space, 0) / system.staves.length, x0 = Math.min(first.x0, last.x0) - 2 * sp, x1 = Math.max(first.x1, last.x1) + 2 * sp, cx = (x0 + x1) / 2;
  // Straight lines are drawn where the bent ones are on average.
  const anchors = system.staves.flatMap((s) => { let m = 0; for (let i = 0; i <= 20; i++) m += s.top(s.x0 + ((s.x1 - s.x0) * i) / 20) / 21; return [{ to: m, of: (x: number) => s.top(x) }, { to: m + 4 * s.space, of: (x: number) => s.top(x) + 4 * s.space }]; }), top = anchors[0].to, bottom = anchors[anchors.length - 1].to;
  let y0 = top - 4 * sp, y1 = bottom + 4 * sp; for (const s of all) { if (system.staves.includes(s)) continue; const a = s.top(cx), b = a + 4 * s.space; if (b < top) y0 = Math.max(y0, b); if (a > bottom) y1 = Math.min(y1, a); }
  const W = x1 - x0, H = y1 - y0, k = Math.max(W / CANVAS.w, H / CANVAS.h), cw = Math.min(CANVAS.w, Math.floor(W / k)), ch = Math.min(CANVAS.h, Math.floor(H / k)), oy = (CANVAS.h - ch) >> 1, out = new Uint8Array(CANVAS.w * CANVAS.h).fill(255);
  for (let i = 0; i < cw; i++) {
    const x = x0 + i * k, src = anchors.map((a) => a.of(x + k / 2));
    for (let j = 0; j < ch; j++) { const v = y0 + j * k; let y: number; if (v <= anchors[0].to) y = src[0] + v - anchors[0].to; else if (v >= bottom) y = src[src.length - 1] + v - bottom; else { let q = 0; while (v > anchors[q + 1].to) q++; y = src[q] + ((v - anchors[q].to) / (anchors[q + 1].to - anchors[q].to)) * (src[q + 1] - src[q]); } if (x >= 0 && y >= 0 && x < g.w - 1 && y < g.h - 1) out[(oy + j) * CANVAS.w + i] = area(g, x, y, k); }
  }
  return out;
}
/** From a photograph or a rendered page to the pictures of its systems, from top to bottom. */
export function readPage(picture: Grey): { images: Uint8Array[]; grand: boolean[]; staves: number; others: number } {
  let g = flatten(resize(picture, WIDTH)); const d = lean(g); if (d) g = rotate(g, d);
  const { staves, ink } = findStaves(g), { systems, others } = systemsOf(staves, ink, g.w); return { images: systems.map((s) => crop(g, s, staves)), grand: systems.map((s) => s.grand), staves: staves.length, others };
}
