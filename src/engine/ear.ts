/**
 * Hears an acoustic piano: sound samples in, key presses out. No browser in here.
 *
 * An attack is found first, in a short window. Then what is new after it (the spectrum
 * after minus the one before, so ringing notes do not count twice) is explained as a sum
 * of piano notes. What the score expects next is believed with less proof and sooner; a
 * note nobody expected needs to be clear, or room noise would count as mistakes.
 */
export const EAR_RATE = 22050;
const HOP = 256, SHORT = 1024, SIZE = 4096, BINS = SIZE / 2;
/** Moments after the attack, in samples, at which it is looked at: from about 70 to 190 ms. */
const LOOKS = [1536, 2304, 3072, 4096];
const LOW = 21, HIGH = 108, NOTES = HIGH - LOW + 1;
export interface Heard { midi: number; vel: number; /** In seconds of sound since the start. */ at: number; expected: boolean }
export interface EarOptions { /** 0 to 1: how little sound is enough. */ sensitivity?: number }

/** In-place radix-2 FFT with its tables made once. */
class Fft {
  private cos: Float32Array; private sin: Float32Array; private rev: Uint32Array;
  readonly re: Float32Array; readonly im: Float32Array;
  constructor(readonly n: number) {
    this.re = new Float32Array(n); this.im = new Float32Array(n); this.cos = new Float32Array(n / 2); this.sin = new Float32Array(n / 2); this.rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = -Math.sin((2 * Math.PI * i) / n); }
    const bits = Math.log2(n); for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
  }
  run() {
    const { n, re, im, cos, sin, rev } = this;
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { const a = re[i]; re[i] = re[j]; re[j] = a; const b = im[i]; im[i] = im[j]; im[j] = b; } }
    for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, step = n / len; for (let i = 0; i < n; i += len) for (let k = 0, t = 0; k < half; k++, t += step) { const a = i + k, b = a + half, x = re[b] * cos[t] - im[b] * sin[t], y = re[b] * sin[t] + im[b] * cos[t]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
}
export const freqOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const stiffness = (midi: number) => Math.exp(-9.2 + 0.062 * (midi - 36));
export const partial = (midi: number, k: number) => k * freqOf(midi) * Math.sqrt(1 + stiffness(midi) * k * k);
interface Template { bins: Uint16Array; amps: Float32Array; norm: number; peaks: { bin: number; k: number }[] }
/** What each note should look like through a Hann window of `len` samples. */
function templates(len: number): Template[] {
  const width = (2 * SIZE) / len, out: Template[] = []; // Half the main lobe, in bins of the padded transform.
  for (let m = LOW; m <= HIGH; m++) {
    const amp = new Map<number, number>(), peaks: Template["peaks"] = [], decay = 0.1 + 0.55 * Math.max(0, (m - 28) / 72) ** 1.4;
    for (let k = 1; k <= 24; k++) {
      const f = partial(m, k); if (f > 7500) break;
      // Small microphones hardly hear the lowest octaves: their notes are known by the upper partials.
      const a = Math.exp(-decay * (k - 1)) * (f < 120 ? (f / 120) ** 1.5 : 1), c = (f * SIZE) / EAR_RATE; peaks.push({ bin: c, k });
      for (let b = Math.ceil(c - width); b <= c + width; b++) if (b > 1 && b < BINS) { const x = (b - c) / width, v = a * (0.5 + 0.5 * Math.cos(Math.PI * x)); amp.set(b, (amp.get(b) ?? 0) + v); }
    }
    const bins = Uint16Array.from([...amp.keys()].sort((a, b) => a - b)), amps = Float32Array.from(bins, (b) => amp.get(b)!), sum = amps.reduce((s, x) => s + x, 0);
    for (let i = 0; i < amps.length; i++) amps[i] /= sum;
    out.push({ bins, amps, norm: sum, peaks });
  }
  return out;
}
interface Attack { at: number; look: number; done: Set<number>; strength: number }

export class Ear {
  private ring = new Float32Array(SIZE * 6); private total = 0; private next = SHORT;
  private short = new Fft(SHORT); private long = new Fft(SIZE);
  private hannShort = Float32Array.from({ length: SHORT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SHORT));
  private past: Float32Array[] = []; private flux: number[] = []; private attacks: Attack[] = []; private lastAt = -1e9; private floor = 1e-4;
  private sets = LOOKS.map((l) => templates(l)); private hanns = LOOKS.map((l) => Float32Array.from({ length: l }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / l)));
  private wanted = new Set<number>(); private near = new Set<number>(); private masked = new Map<number, number>(); private recent = new Map<number, number>();
  /** Loudness of the last moment, 0 to 1, for a meter. */
  level = 0;
  onAttack: ((at: number) => void) | null = null;
  constructor(public onNote: (n: Heard) => void, public options: EarOptions = {}) {}
  get time() { return this.total / EAR_RATE; }
  /** What the score waits for now, and what comes just after. */
  expect(now: Iterable<number>, soon: Iterable<number> = []) { this.wanted = new Set(now); this.near = new Set(soon); }
  /** Notes the app itself is playing through the speakers: hearing them is not somebody playing. */
  mask(midi: number, seconds = 0.35) { this.masked.set(midi, this.time + seconds); }
  push(x: Float32Array) {
    for (let i = 0; i < x.length;) {
      const n = Math.min(x.length - i, this.next - this.total); for (let j = 0; j < n; j++) this.ring[(this.total + j) % this.ring.length] = x[i + j];
      this.total += n; i += n; if (this.total === this.next) { this.next += HOP; this.frame(); }
    }
  }
  private read(end: number, len: number, hann: Float32Array, f: Fft) { const R = this.ring.length; f.re.fill(0); f.im.fill(0); for (let i = 0; i < len; i++) { const p = end - len + i; f.re[i] = p < 0 ? 0 : this.ring[p % R] * hann[i]; } f.run(); }
  private frame() {
    this.read(this.total, SHORT, this.hannShort, this.short); const { re, im } = this.short, mag = new Float32Array(SHORT / 2); let e = 0;
    for (let b = 3; b < 300; b++) { const m = Math.hypot(re[b], im[b]) / SHORT; e += m * m; mag[b] = m; }
    const rms = Math.sqrt(e); this.level = Math.max(Math.min(1, rms * 12), this.level * 0.9);
    // The floor follows silence quickly downwards and noise slowly upwards.
    this.floor = rms < this.floor ? this.floor * 0.9 + rms * 0.1 : this.floor * 1.0008;
    const g = 1 / (Math.max(this.floor, 2e-5) * 0.4), log = mag.map((m) => Math.log1p(m * g)), ref = this.past[0]; let fl = 0;
    if (ref) for (let b = 3; b < 300; b++) { const d = log[b] - Math.max(ref[b], ref[b - 1], ref[b + 1]); if (d > 0) fl += d; }
    this.past.push(log); if (this.past.length > 3) this.past.shift();
    this.flux.push(fl); if (this.flux.length > 40) this.flux.shift();
    const F = this.flux, i = F.length - 2, quiet = 1 - (this.options.sensitivity ?? 0.5);
    if (i > 3) {
      const sorted = F.slice(0, i).sort((a, b) => a - b), mid = sorted[sorted.length >> 1], v = F[i];
      if (v > 6 + 12 * quiet + 1.6 * mid && v >= F[i - 1] && v > F[i + 1] && rms > this.floor * (1.6 + 1.4 * quiet)) {
        // The window of this frame ends just after the attack.
        const at = this.total - HOP - Math.round(SHORT * 0.36);
        if (at - this.lastAt > 0.05 * EAR_RATE) { this.lastAt = at; this.attacks.push({ at, look: 0, done: new Set(), strength: v }); this.onAttack?.(at / EAR_RATE); }
      }
    }
    for (const a of this.attacks) while (a.look < LOOKS.length && this.total >= a.at + LOOKS[a.look] + 128) this.look(a, a.look++);
    this.attacks = this.attacks.filter((a) => a.look < LOOKS.length);
  }
  private spectrum(end: number, k: number) { this.read(end, LOOKS[k], this.hanns[k], this.long); const { re, im } = this.long, m = new Float32Array(BINS), s = 2 / LOOKS[k]; for (let b = 0; b < BINS; b++) m[b] = Math.hypot(re[b], im[b]) * s; return m; }
  /** Strength of each note in what the attack brought. */
  explain(at: number, k: number) {
    const T = this.sets[k], after = this.spectrum(at + LOOKS[k] + 128, k), before = this.spectrum(at, k), D = new Float32Array(BINS); let total = 0;
    for (let b = 4; b < BINS; b++) { const d = after[b] - 1.05 * Math.max(before[b], before[b - 1], before[b + 1] ?? 0) - this.floor * 0.05; if (d > 0) { D[b] = Math.sqrt(d); total += D[b]; } }
    const h = new Float32Array(NOTES).fill(total / NOTES), V = new Float32Array(BINS);
    for (let it = 0; it < 40; it++) {
      V.fill(1e-9); for (let n = 0; n < NOTES; n++) { const { bins, amps } = T[n], x = h[n]; if (x > 1e-7) for (let i = 0; i < bins.length; i++) V[bins[i]] += x * amps[i]; }
      for (let n = 0; n < NOTES; n++) { if (h[n] <= 1e-7) continue; const { bins, amps } = T[n]; let s = 0; for (let i = 0; i < bins.length; i++) s += (amps[i] * D[bins[i]]) / V[bins[i]]; h[n] *= s / (this.wanted.has(n + LOW) ? 1 : this.near.has(n + LOW) ? 1.02 : 1.06); }
    }
    return { h, D, total, after };
  }
  private look(a: Attack, k: number) {
    const { h, D, total, after } = this.explain(a.at, k), last = k === LOOKS.length - 1, time = a.at / EAR_RATE; if (total <= 0) return;
    let top = 0; for (const x of h) if (x > top) top = x;
    let loud = 0, sounding = 0, added = 0; for (let b = 4; b < BINS; b++) if (after[b] > loud) loud = after[b]; for (let b = 4; b < BINS; b++) if (after[b] > 0.02 * loud) { sounding += Math.sqrt(after[b]); added += D[b]; }
    // A key struck again leaves little that is new: what is left over then is noise, not another key.
    const fresh = added > 0.55 * sounding;
    const own = (m: number) => ownShare(D, m, this.sets[k]);
    // A lower key sounds the partials of the one expected: if the lower one is there whole, it is the one that was played.
    const under = (m: number) => [12, 19, 24, 28].some((d) => { const l = m - d; return l >= LOW && !this.wanted.has(l) && h[l - LOW] > 0.5 * h[m - LOW] && own(l) > 0.6; });
    // Its neighbour explains the sound better: on low notes a semitone is less than what the window can tell apart.
    const beside = (m: number) => [m - 1, m + 1].some((x) => !this.wanted.has(x) && (h[x - LOW] ?? 0) > h[m - LOW]);
    // An overtone of something that is there: never counted as a slip.
    const overtone = (m: number) => [12, 19, 24, 28, 31, 36].some((d) => { const l = m - d; return l >= LOW && ((this.wanted.has(l) && own(l) > 0.45) || a.done.has(l) || h[l - LOW] > 0.3 * h[m - LOW]); });
    // What the speakers are playing brings its own overtones.
    const echoed = (m: number) => [12, 19, 24, 28].some((d) => (this.masked.get(m - d) ?? 0) > time) && own(m) < 0.8;
    // A chord note hidden inside the partials of a lower one of the same chord: heard with the rest, it is taken as played.
    const completes = (m: number, share: number) => share > 0.025 && [12, 19, 24, 28, 31, 36].some((d) => this.wanted.has(m - d) && a.done.has(m - d)) && own(m) > 0.5;
    for (let n = 0; n < NOTES; n++) {
      const midi = n + LOW, wanted = this.wanted.has(midi), near = this.near.has(midi), share = h[n] / top; if (a.done.has(midi)) continue;
      if (wanted ? (share > (k ? 0.12 : 0.2) && own(midi) > (h[n + 12] > 1.5 * h[n] ? 0.6 : 0.35) && !under(midi) && !beside(midi) && !echoed(midi)) || (k > 0 && completes(midi, share)) : !near && last && fresh && h[n] > 0.25 * added && share > 0.55 && own(midi) > 0.6 && !under(midi) && !overtone(midi)) {
        if ((this.masked.get(midi) ?? 0) > time) continue; if (time - (this.recent.get(midi) ?? -9) < 0.07) continue;
        a.done.add(midi); this.recent.set(midi, time);
        let peak = 0; for (const p of this.sets[k][n].peaks.slice(0, 6)) peak = Math.max(peak, after[Math.round(p.bin)] ?? 0);
        this.onNote({ midi, vel: Math.round(Math.max(20, Math.min(120, 104 + 18 * Math.log10(peak + 1e-6)))), at: time, expected: wanted });
      }
    }
  }
}
/**
 * How many of the partials that only this note would bring are really there. An octave above
 * brings just the even ones, and a twelfth above just one in three.
 */
function ownShare(D: Float32Array, midi: number, T: Template[]) {
  const near = T[midi - LOW].peaks.slice(0, 10), at = (b: number) => Math.max(D[Math.round(b)] ?? 0, D[Math.floor(b)] ?? 0, D[Math.ceil(b)] ?? 0); let best = 0;
  for (const p of near) best = Math.max(best, at(p.bin)); if (!best) return 0;
  const share = (skip: number) => { let got = 0, all = 0; for (const p of near) { if (p.k % skip === 0) continue; const w = 1 / Math.sqrt(p.k); all += w; got += w * Math.min(1, at(p.bin) / (best * 0.22)); } return got / all; };
  return Math.min(share(2), share(3) * 1.15);
}
