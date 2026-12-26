/**
 * Speech faster or slower with the same pitch: short overlapping pieces, each taken from where it best continues the one before (WSOLA).
 * `rate` 1.5 takes two thirds of the time; 0.75, a third more.
 */
export function stretch(x: Float32Array, rate: number, sampleRate: number): Float32Array<ArrayBuffer> {
  if (Math.abs(rate - 1) < 0.001) return new Float32Array(x);
  const half = Math.round(sampleRate * 0.015), size = half * 2, seek = Math.round(sampleRate * 0.008), total = Math.max(1, Math.round(x.length / rate)), y = new Float32Array(total + size), at = (i: number) => (i >= 0 && i < x.length ? x[i] : 0);
  const fade = Float32Array.from({ length: half }, (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / half));
  for (let i = 0; i < half; i++) y[i] = at(i);
  // `follow` is what would come next if nothing were skipped.
  let follow = half;
  const like = (from: number, step: number) => { let s = 0, e = 1e-9; for (let i = 0; i < half; i += step) { const a = at(from + i); s += a * at(follow + i); e += a * a; } return s / Math.sqrt(e); };
  for (let out = half; out < total; out += half) {
    const goal = Math.round(out * rate); let best = goal, top = -Infinity;
    for (let d = -seek; d <= seek; d += 4) { const s = like(goal + d, 4); if (s > top) { top = s; best = goal + d; } }
    const near = best; for (let d = -3; d <= 3; d++) { const s = like(near + d, 2); if (s > top) { top = s; best = near + d; } }
    for (let i = 0; i < half && out + i < y.length; i++) y[out + i] = at(follow + i) * (1 - fade[i]) + at(best + i) * fade[i];
    follow = best + half;
  }
  return y.slice(0, total);
}
