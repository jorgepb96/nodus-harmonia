/** Reads the zip files that scores and packs travel in. Only what those need: stored and deflated entries. */
export interface ZipEntry { name: string; size: number; read(): Promise<Uint8Array> }
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const MAX = 64 * 1024 * 1024;
export function readZip(b: Uint8Array): ZipEntry[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error("zip");
  const n = v.getUint16(end + 10, true), out: ZipEntry[] = []; let p = v.getUint32(end + 16, true);
  if (n > 5000) throw new Error("zip");
  for (let i = 0; i < n; i++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error("zip");
    const method = v.getUint16(p + 10, true), sum = v.getUint32(p + 16, true), packed = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith("/")) continue;
    out.push({ name, size, async read() {
      if (size > MAX || at + 30 > b.length || v.getUint32(at, true) !== 0x04034b50) throw new Error("zip");
      const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = b.slice(from, from + packed);
      const whole = (x: Uint8Array) => { if (crc32(x) !== sum) throw new Error("zip"); return x; };
      if (method === 0) return whole(data);
      if (method !== 8) throw new Error("zip");
      // Never more than was announced: a small file cannot unpack into a huge one.
      const r = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), bytes = new Uint8Array(size); let k = 0;
      for (;;) { const { done, value } = await r.read(); if (done) break; if (k + value.length > size) { void r.cancel(); throw new Error("zip"); } bytes.set(value, k); k += value.length; }
      if (k !== size) throw new Error("zip");
      return whole(bytes);
    } });
  }
  return out;
}
/** The MusicXML text inside an .mxl, or the file itself when it is not packed. */
export async function musicXmlOf(b: Uint8Array): Promise<string> {
  if (b[0] !== 0x50 || b[1] !== 0x4b) return decode(b);
  const z = readZip(b), c = z.find((e) => e.name === "META-INF/container.xml"), root = c && /full-path="([^"]+)"/.exec(decode(await c.read()))?.[1];
  const e = z.find((x) => x.name === root) ?? z.find((x) => /\.(musicxml|xml)$/i.test(x.name) && !x.name.startsWith("META-INF"));
  if (!e) throw new Error("musicxml");
  return decode(await e.read());
}
function decode(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
  const head = new TextDecoder("latin1").decode(b.subarray(0, 120)), enc = /encoding=["']([\w-]+)["']/.exec(head)?.[1] ?? "utf-8";
  try { return new TextDecoder(enc).decode(b); } catch { return new TextDecoder().decode(b); }
}
