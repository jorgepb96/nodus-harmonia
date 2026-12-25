/** SHA-256 without waiting, for the names of the imported scores: the same score has the same name here and on the desktop. */
const primes: number[] = []; for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const frac = (x: number) => ((x - Math.floor(x)) * 2 ** 32) | 0, K = primes.map((p) => frac(Math.cbrt(p))), H = primes.slice(0, 8).map((p) => frac(Math.sqrt(p))), rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));
export function sha256(data: Uint8Array): string {
  const size = (Math.floor((data.length + 8) / 64) + 1) * 64, b = new Uint8Array(size), v = new DataView(b.buffer), h = [...H], w = new Int32Array(64);
  b.set(data); b[data.length] = 0x80; v.setUint32(size - 8, Math.floor((data.length * 8) / 2 ** 32)); v.setUint32(size - 4, (data.length * 8) >>> 0);
  for (let at = 0; at < size; at += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(at + i * 4);
    for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (rot(x, 7) ^ rot(x, 18) ^ (x >>> 3)) + w[i - 7] + (rot(y, 17) ^ rot(y, 19) ^ (y >>> 10))) | 0; }
    let [a, c, d, e, f, g, j, k] = h;
    for (let i = 0; i < 64; i++) { const p = (k + (rot(f, 6) ^ rot(f, 11) ^ rot(f, 25)) + ((f & g) ^ (~f & j)) + K[i] + w[i]) | 0, q = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0; k = j; j = g; g = f; f = (e + p) | 0; e = d; d = c; c = a; a = (p + q) | 0; }
    [a, c, d, e, f, g, j, k].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
export const createHash = () => { let d = new Uint8Array(); const o = { update: (x: Uint8Array) => { d = new Uint8Array(x); return o; }, digest: () => sha256(d) }; return o; };
export const randomUUID = () => crypto.randomUUID();
