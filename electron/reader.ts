/** Keeps the score recogniser: two files that are fetched once, when the player asks for them, and checked before use. */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { inflateRaw } from "node:zlib";
import type { ReaderState } from "../shared/api";

const BASE = "https://github.com/liebharc/homr/releases/download/onnx_checkpoints/", V = "pytorch_model_617-b37c78a93962ecd3b4d64c17c1e4e9452e695497";
/** homr's own weights (AGPL-3.0), as its authors publish them. */
const FILES = [
  { name: "encoder", url: `encoder_${V}.zip`, zip: 48274504, sha: "5d3e126bf82659119f043d02e175049fb6caee258d10722655baa2e5dbbc0101", size: 52827838 },
  { name: "decoder", url: `decoder_${V}.zip`, zip: 38458614, sha: "a9ec701ded132e720807b1d0910bc6ee0677cba1c2807a4d4c82cdf5ba48c691", size: 47357593 },
] as const;
export const READER_BYTES = FILES.reduce((s, f) => s + f.zip, 0);
export class ScoreReader {
  private going: AbortController | null = null; private done = 0; private error = "";
  constructor(private o: { dir: string; fetch: typeof fetch; changed: () => void; base?: string }) {}
  file(name: string) { return path.join(this.o.dir, `${name}.onnx`); }
  state(): ReaderState { return { ready: FILES.every((f) => { try { return fs.statSync(this.file(f.name)).size === f.size; } catch { return false; } }), busy: Boolean(this.going), done: this.done, total: READER_BYTES, error: this.error }; }
  cancel() { this.going?.abort(); return this.state(); }
  remove() { this.cancel(); fs.rmSync(this.o.dir, { recursive: true, force: true }); return this.state(); }
  get() { if (!this.going && !this.state().ready) { this.error = ""; this.done = 0; this.going = new AbortController(); void this.run(this.going.signal).catch((e: Error) => { if (e.name !== "AbortError") this.error = e.message; }).finally(() => { this.going = null; this.o.changed(); }); } return this.state(); }
  private async run(signal: AbortSignal) {
    fs.mkdirSync(this.o.dir, { recursive: true }); let last = 0;
    for (const f of FILES) {
      const r = await this.o.fetch((this.o.base ?? BASE) + f.url, { signal, headers: { "User-Agent": "NodusHarmonia" } }); if (!r.ok || !r.body) throw new Error("No se ha podido descargar el lector de partituras.");
      const parts: Uint8Array[] = []; let n = 0; for (const it = r.body.getReader(); ;) { const { done, value } = await it.read(); if (done) break; parts.push(value); n += value.length; this.done += value.length; if (n > f.zip) break; if (this.done - last > 1.5e6) { last = this.done; this.o.changed(); } }
      const data = await first(Buffer.concat(parts), f.size).catch(() => null);
      if (!data || createHash("sha256").update(data).digest("hex") !== f.sha) throw new Error("La descarga del lector de partituras está dañada. Prueba otra vez.");
      const tmp = this.file(f.name) + ".part"; fs.writeFileSync(tmp, data); fs.renameSync(tmp, this.file(f.name));
    }
  }
}
/** The model inside its zip: the only entry that is not a folder. */
async function first(zip: Buffer, size: number) {
  let e = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (e < 0) throw new Error("zip"); const n = zip.readUInt16LE(e + 10); let at = zip.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    const method = zip.readUInt16LE(at + 10), packed = zip.readUInt32LE(at + 20), full = zip.readUInt32LE(at + 24), nl = zip.readUInt16LE(at + 28), xl = zip.readUInt16LE(at + 30), cl = zip.readUInt16LE(at + 32), local = zip.readUInt32LE(at + 42);
    if (full === size) { e = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28); const d = zip.subarray(e, e + packed); return method === 0 ? d : await promisify(inflateRaw)(d, { maxOutputLength: size }); }
    at += 46 + nl + xl + cl;
  }
  throw new Error("zip");
}
