/**
 * Turns pieces written with the AI composer into the examples the app brings.
 *   node scripts/examples.mjs <harmonia.db> [title…]     adds or replaces those of that library; without titles, all.
 * The score, the model, the settings and the model's own answer go exactly as they were kept.
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import os from "node:os";
const dir = path.join(import.meta.dirname, "../public/library/ai"), index = path.join(dir, "index.json"), [file, ...titles] = process.argv.slice(2);
const db = new DatabaseSync(file, { readOnly: true }), rows = db.prepare("select i.*, g.data as made from imports i join generated g on g.piece = i.id order by i.added").all().filter((r) => !titles.length || titles.includes(r.title));
/** Packed with Python, as the rest of the library is; always the same bytes for the same score. */
const pack = (xml) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-example-")), from = path.join(tmp, "score.musicxml"), to = path.join(tmp, "score.mxl"); fs.writeFileSync(from, xml);
  execFileSync("python3", ["-I", "-c", `import sys, zipfile
with zipfile.ZipFile(sys.argv[2], "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name, data in (("META-INF/container.xml", b'<?xml version="1.0" encoding="UTF-8"?><container><rootfiles><rootfile full-path="score.musicxml" media-type="application/vnd.recordare.musicxml+xml"/></rootfiles></container>'), ("score.musicxml", open(sys.argv[1], "rb").read())):
        i = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0)); i.compress_type = zipfile.ZIP_DEFLATED; z.writestr(i, data)`, from, to]);
  const data = fs.readFileSync(to); fs.rmSync(tmp, { recursive: true }); return data;
};
fs.mkdirSync(dir, { recursive: true });
const list = fs.existsSync(index) ? JSON.parse(fs.readFileSync(index, "utf8")) : [];
for (const r of rows) {
  const id = `ai-${r.id.replace(/^my-/, "").slice(0, 12)}`, xml = Buffer.from(r.data);
  const mxl = r.format === "mxl" ? xml : pack(xml);
  fs.writeFileSync(path.join(dir, `${id}.mxl`), mxl);
  const one = { id, title: r.title, composer: r.composer, added: r.added, analysis: JSON.parse(r.analysis), license: r.license, source: r.source, pack: "", format: "mxl", ai: JSON.parse(r.made) }, at = list.findIndex((x) => x.id === id);
  if (at < 0) list.push(one); else list[at] = one;
  console.log(id, r.title, `${Math.round(mxl.length / 1024)} KB`);
}
fs.writeFileSync(index, JSON.stringify(list) + "\n");
