// Loads every candidate in the engraver the app uses and measures it.
//   node scripts/library/analyse.mjs <candidates.json> <folder with .mxl> <out.json>
import fs from "node:fs";
import path from "node:path";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { buildModel } from "../../src/engine/model.ts";
import { analyse } from "../../src/engine/difficulty.ts";

export async function engraver() {
  const { default: create } = await import("verovio/wasm");
  const { VerovioToolkit } = await import("verovio/esm");
  const tk = new VerovioToolkit(await create({ print() {}, printErr() {} }));
  return tk;
}
export function open(tk, file) {
  const b = fs.readFileSync(file);
  tk.setOptions({ breaks: "auto", scale: 40, pageWidth: 2100, adjustPageHeight: true, xmlIdSeed: 1, header: "none", footer: "none" });
  if (!tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))) throw new Error("load");
  const pages = tk.getPageCount();
  if (!pages) throw new Error("no pages");
  const model = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }), tk.getMEI({}), (id) => tk.getMIDIValuesForElement(id).pitch);
  return { model, pages };
}
const LIMIT = 15000; // A score slower than this to open is not fit for the app.
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const [src, dir, out] = process.argv.slice(2);
  const queue = JSON.parse(fs.readFileSync(src)).map((x) => path.join(dir, path.basename(x.path))), res = {};
  const lane = async () => {
    let w = null;
    for (let f = queue.shift(); f; f = queue.shift()) {
      w ??= new Worker(fileURLToPath(import.meta.url), { workerData: { analyse: true } });
      const me = w;
      const r = await new Promise((ok) => {
        const t = setTimeout(() => done({ error: "too slow" }, true), LIMIT);
        const msg = (m) => done(m, Boolean(m.error)), bad = (e) => done({ error: String(e?.message ?? e) }, true), exit = () => done({ error: "crashed" }, true);
        const done = (v, kill) => {
          clearTimeout(t); me.off("message", msg); me.off("exit", exit);
          if (kill) { w = null; void me.terminate(); } else me.off("error", bad);
          ok(v);
        };
        me.on("message", msg); me.on("error", bad); me.on("exit", exit);
        me.postMessage(f);
      });
      if (Object.keys(res).length % 500 === 0) console.log(Object.keys(res).length);
      res[path.basename(f)] = r;
    }
    await w?.terminate();
  };
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length - 2) }, lane));
  fs.writeFileSync(out, JSON.stringify(res));
  const bad = Object.entries(res).filter(([, v]) => v.error);
  console.log(Object.keys(res).length, "read,", bad.length, "rejected", bad.slice(0, 40).map(([k, v]) => `${k}: ${v.error}`).join("\n"));
  process.exit(0);
} else if (!isMainThread && workerData?.analyse) {
  const tk = await engraver();
  parentPort.on("message", (f) => {
    try {
      const { model, pages } = open(tk, f);
      if (!tk.renderToSVG(1).includes('class="note')) throw new Error("no notes drawn");
      const raw = fs.readFileSync(f);
      parentPort.postMessage({ pages, ...analyse(model), sha256: createHash("sha256").update(raw).digest("hex"), size: raw.length });
    } catch (e) { parentPort.postMessage({ error: String(e?.message ?? e) }); }
  });
}
