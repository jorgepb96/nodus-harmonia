/**
 * Prints scores of the library as pictures, reads them back and compares the notes.
 *   node … check-omr.mjs <folder of the models> <how many> [clean|photo] [font] [first]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as ort from "onnxruntime-web";
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { buildModel, type ScoreModel } from "../src/engine/model";
import { toMusicXml } from "../src/omr/musicxml";
import { readPage } from "../src/omr/page";
import { Reader } from "../src/omr/reader";
import type { Token } from "../src/omr/vocabulary";
const [, , models, many = "6", kind = "clean", font = "Leipzig", first = "0"] = process.argv, tmp = fs.mkdtempSync(path.join(os.tmpdir(), "omr-"));
ort.env.wasm.numThreads = 4; const file = (k: string) => fs.readFileSync(path.join(models, fs.readdirSync(models).find((f) => f.startsWith(k) && f.endsWith(".onnx"))!));
const reader = new Reader(ort, await ort.InferenceSession.create(file("encoder")), await ort.InferenceSession.create(file("decoder")));
const tk = new VerovioToolkit(await createVerovioModule({ print() {}, printErr() {} } as never) as never), modelOf = () => buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch);
/** Longest common subsequence, over a band around the diagonal. */
function common(a: string[], b: string[]) { let p = new Uint16Array(b.length + 1); for (const x of a) { const q = new Uint16Array(b.length + 1); for (let j = 1; j <= b.length; j++) q[j] = x === b[j - 1] ? p[j - 1] + 1 : Math.max(p[j], q[j - 1]); p = q; } return p[b.length]; }
const words = (m: ScoreModel, h: string, long: boolean) => { const start = new Map(m.measures.map((x, i) => [i, x.q])); return m.notes.filter((n) => n.hand === h && !n.grace).map((n) => (long ? `${n.midi}@${(n.q - start.get(n.m)!).toFixed(2)}` : String(n.midi))); };
const lib = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")), all = (Array.isArray(lib) ? lib : lib.works).flatMap((w: { id: string; versions: { id: string; bars: number; hands: number; level: number }[] }) => w.versions.filter((v) => v.bars > 12 && v.bars < 70 && v.hands === 2).map((v) => ({ ...v, name: w.id }))), step = 37, sums = [0, 0, 0, 0];
for (let i = 0; i < Number(many); i++) {
  const v = all[(Number(first) + i * step) % all.length], b = fs.readFileSync(`public/library/scores/${v.id}.mxl`), t0 = performance.now();
  tk.setOptions({ breaks: "auto", scale: 40, pageWidth: 2100, pageHeight: 2970, svgViewBox: true, font, header: "auto", footer: "none" } as never); tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); const truth = modelOf(), pages = Math.min(2, tk.getPageCount()), whole = pages === tk.getPageCount(), systems: Token[][] = []; let found = "";
  for (let p = 1; p <= pages; p++) {
    const f = path.join(tmp, `${v.id}-${p}`); fs.writeFileSync(`${f}.svg`, tk.renderToSVG(p)); execFileSync("rsvg-convert", ["-w", "1700", "-b", "white", "-o", `${f}.png`, `${f}.svg`], { stdio: "ignore" });
    const bad = kind === "photo" ? ["-virtual-pixel", "white", "-rotate", "1.6", "-distort", "Perspective", "0,0 40,30 %w,0 %[fx:w-70],0 0,%h 0,%h %w,%h %w,%[fx:h-25]", "-blur", "0x1.1", "(", "+clone", "-sparse-color", "Bilinear", "0,0 gray95 %w,0 gray60 0,%h gray80 %w,%h gray50", ")", "-compose", "multiply", "-composite", "-attenuate", "0.25", "+noise", "Gaussian", "-quality", "70"] : [];
    execFileSync("magick", [`${f}.png`, "-colorspace", "gray", ...bad, "-depth", "8", `${f}.pgm`]); const raw = fs.readFileSync(`${f}.pgm`), head = /^P5\s+(\d+)\s+(\d+)\s+255\s/.exec(raw.subarray(0, 40).toString("latin1"))!;
    const page = readPage({ w: Number(head[1]), h: Number(head[2]), px: new Uint8Array(raw.subarray(head[0].length)) }); found += ` ${page.staves}st/${page.images.length}sys`;
    page.images.forEach((im, k) => fs.writeFileSync(`${f}-${k}.pgm`, Buffer.concat([Buffer.from("P5 1280 256 255\n"), im]))); for (const im of page.images) systems.push(await reader.read(im));
  }
  const read = toMusicXml(systems, v.name), out = path.join(tmp, `${v.id}.musicxml`); fs.writeFileSync(out, read.xml); fs.writeFileSync(path.join(tmp, `${v.id}.tokens`), systems.map((s) => s.map((x) => Object.values(x).join(" ")).join("\n")).join("\n--\n"));
  let line = "does not open"; if (tk.loadData(read.xml)) { const m = modelOf(), score = (long: boolean) => { let c = 0, a = 0, z = 0; for (const h of ["R", "L"]) { const x = words(truth, h, long), y = words(m, h, long), cut = whole ? x : x.slice(0, Math.round(y.length * 1.05)); c += common(cut, y); a += cut.length; z += y.length; } return [c, a, z]; }, p = score(false), q = score(true); sums[0] += p[0]; sums[1] += Math.max(p[1], p[2]); sums[2] += q[0]; line = `pitch ${((100 * p[0]) / Math.max(p[1], p[2])).toFixed(1)}% with its beat ${((100 * q[0]) / Math.max(q[1], q[2])).toFixed(1)}%`; }
  console.log(v.name.slice(0, 40), v.id, `L${v.level}`, `bars ${read.bars}/${whole ? v.bars : "?"}`, found, line, `doubtful ${read.doubtful.length}`, `${((performance.now() - t0) / 1000).toFixed(0)} s`);
}
console.log(kind, font, `pitch ${((100 * sums[0]) / sums[1]).toFixed(1)}%, pitch and beat ${((100 * sums[2]) / sums[1]).toFixed(1)}%`, tmp); process.exit(0);
