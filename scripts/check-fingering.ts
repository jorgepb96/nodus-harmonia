/** Measures the automatic fingering against the numbers that editors printed in the library's own scores. */
import fs from "node:fs";
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { fingerings, printedFingers } from "../src/engine/fingering";
import { buildModel } from "../src/engine/model";
const tk = new VerovioToolkit(await createVerovioModule({ print() {}, printErr() {} } as never) as never), dir = "public/library/scores/";
let same = 0, all = 0, files = 0, slow = 0; const conf: Record<string, number> = {}, show = process.argv[2];
for (const f of fs.readdirSync(dir)) {
  if (show && !f.includes(show)) continue;
  const b = fs.readFileSync(dir + f); if (!tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)) continue;
  const mei = tk.getMEI({}), printed = printedFingers(mei); if (!show && printed.size < 20) continue; files++;
  const m = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, mei, (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch), t = performance.now(), mine = fingerings(m); slow = Math.max(slow, performance.now() - t);
  let s = 0, n = 0; const seen = new Set<string>(); for (const x of m.notes) { const p = printed.get(x.id); if (!p || seen.has(x.id)) continue; seen.add(x.id); n++; const k = mine.get(x.id); if (k === p) s++; else conf[`${p}>${k}`] = (conf[`${p}>${k}`] ?? 0) + 1; }
  same += s; all += n; console.log(f, m.notes.length, "notes", printed.size, "printed", `${Math.round((100 * s) / n)}%`);
}
console.log(files, "scores", all, "numbers, same finger", `${((100 * same) / all).toFixed(1)}%`, "slowest", Math.round(slow), "ms", JSON.stringify(Object.entries(conf).sort((a, b) => b[1] - a[1]).slice(0, 12)));
