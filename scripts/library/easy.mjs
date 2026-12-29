// Writes the easy versions of scripts/library/easy.ts: their scores and their place in the catalogue.
//   node scripts/library/easy.mjs          writes
//   node scripts/library/easy.mjs --check  only measures and compares with the library
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
const DIR = "public/library/scores", CAT = "public/library/catalog.json", dry = process.argv.includes("--check"), out = `${import.meta.dirname}/easy.bundle.tmp.mjs`;
await build({ stdin: { contents: `export * from "./easy.ts"; export * from "./arrange.ts"; export { toMusicXml } from "../../src/music/notation.ts"; export { buildModel } from "../../src/engine/model.ts"; export { analyse } from "../../src/engine/difficulty.ts";`, resolveDir: import.meta.dirname, loader: "ts" }, bundle: true, platform: "node", format: "esm", packages: "external", outfile: out, logLevel: "error" });
const { SONGS, CLASSICS, make, toMusicXml, buildModel, analyse } = await import(out); fs.rmSync(out);
const { default: create } = await import("verovio/wasm"), { VerovioToolkit } = await import("verovio/esm");
const tk = new VerovioToolkit(await create({ print() {}, printErr() {} }));
const measure = (load) => { tk.setOptions({ breaks: "auto", scale: 40, pageWidth: 2100, adjustPageHeight: true, xmlIdSeed: 1, header: "none", footer: "none" }); if (!load()) throw new Error("load"); return analyse(buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }), tk.getMEI({}), (id) => tk.getMIDIValuesForElement(id).pitch)); };
const zipped = (to, xml) => execFileSync("python3", ["-I", "-c", `import sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name, data in (("META-INF/container.xml", '<?xml version="1.0" encoding="UTF-8"?><container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>'), ("score.xml", sys.stdin.read())):
        i = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; z.writestr(i, data)`, to], { input: xml });
const cat = JSON.parse(fs.readFileSync(CAT, "utf8")), byId = new Map(cat.works.map((w) => [w.id, w])), kept = new Set();
/** How much of the tune is in some score of the library: runs of five intervals. */
const grams = (s, n = 5) => Array.from({ length: Math.max(0, s.length - n + 1) }, (_, i) => s.slice(i, i + n));
for (const w of cat.works) w.versions = w.versions.filter((v) => !v.own);
for (const x of [...SONGS, ...CLASSICS]) {
  const w = byId.get(x.work); if (!w) throw new Error(`No work ${x.work}`); let known;
  const held = make({ ...x, style: "hold" });
  for (const [i, m] of make(x).entries()) {
    // The pace comes down, never below seven tenths, while that is what takes it out of its level.
    const top = m.own === "easy" ? 2 : 1, of = (bpm, from = m.example) => { const xml = toMusicXml({ ...from, bpm }); return { xml, a: measure(() => tk.loadData(xml)) }; }; let best = of(m.example.bpm);
    // If that is not enough, the left hand only holds.
    if (m.own !== "song") for (const from of [m.example, held[i].example]) for (let k = 1; best.a.level > top && k > 0.69; k -= 0.1) { const t = of(Math.round(m.example.bpm * k), from); if (t.a.level <= top) best = t; }
    const { xml, a } = best, hand = m.id === "nh-rhody" ? null : a.tune;
    if (hand && !known) { known = new Set(); for (const v of w.versions.filter((q) => !q.own)) { const b = fs.readFileSync(path.join(DIR, `${v.id}.mxl`)); try { for (const g of grams(measure(() => tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))).tune)) known.add(g); } catch { /* This one does not open; another will. */ } } }
    const g = grams(a.tune), same = hand ? Math.round((100 * g.filter((q) => known.has(q)).length) / g.length) : -1;
    console.log(`${m.id.padEnd(18)} level ${a.level} (R${a.levelR} L${a.levelL}) ${String(a.bars).padStart(2)} bars ${a.seconds}s ${a.bpm}bpm ${a.low}-${a.high} tune ${same}%`);
    kept.add(m.id); if (dry) continue;
    const file = path.join(DIR, `${m.id}.mxl`); zipped(file, xml);
    w.versions.push({ id: m.id, title: m.title, by: "Nodus Harmonia", own: m.own, url: "", license: "", arranger: "", size: fs.statSync(file).size, level: a.level, levelR: a.levelR, levelL: a.levelL, seconds: a.seconds, bars: a.bars, notes: a.notes, hands: a.hands, key: a.key, bpm: a.bpm, beats: a.beats, unit: a.unit, techniques: a.techniques, low: a.low, high: a.high });
  }
}
if (!dry) { for (const f of fs.readdirSync(DIR)) if (f.startsWith("nh-") && !kept.has(f.slice(0, -4))) fs.rmSync(path.join(DIR, f)); fs.writeFileSync(CAT, JSON.stringify(cat)); }
process.exit(0);
