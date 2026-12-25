/** Covers: the downloaded pictures at screen size, their credits, and which work wears which.
 *  node scripts/library/build_art.mjs <folder with art.json and img/> */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
const [dir] = process.argv.slice(2), root = path.resolve(import.meta.dirname, "../.."), lib = path.join(root, "public/library"), out = path.join(lib, "covers");
const got = JSON.parse(fs.readFileSync(path.join(dir, "art.json"), "utf8")), catalog = JSON.parse(fs.readFileSync(path.join(lib, "catalog.json"), "utf8"));
const names = new Map(fs.readFileSync(path.join(root, "scripts/library/art.txt"), "utf8").split("\n").filter((l) => l && l[0] !== "#").map((l) => { const [id, q] = l.split("|"); return [`a-${id}`, q.split(/;(?! )/)[0].replace(/ \((?:painting|paintings|[^)]*series|Van Gogh|Degas|Watteau|Fragonard|Vermeer|Hayez|Klimt|Monet|Renoir|Seurat|Rembrandt|Courbet|\d{4} painting)\)$/, "").replace(/ \([^)]*\)$/, "")]; }));
// Who uses it is read from the list, which may have grown since the pictures were fetched.
const wanted = new Map(fs.readFileSync(path.join(root, "scripts/library/art.txt"), "utf8").split("\n").filter((l) => l && l[0] !== "#").map((l) => { const [id, , u] = l.split("|"); return [`a-${id}`, u.split(",").map((x) => x.trim())]; }));
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
// Left out after looking at them one by one: the painter's portrait instead of the painting, a museum room, and child nudes.
const OUT = new Set("arab bells kids7 bumble jewish hungary danube marsei river classic70 troll gymno kids6".split(" ").map((x) => `a-${x}`));
const art = [], uses = new Map(), files = new Map();
for (const [key, a] of Object.entries(got)) {
  if (OUT.has(key)) continue;
  const id = slug(key), portrait = key.startsWith("c-"); let use = id;
  if (files.has(a.file)) use = files.get(a.file); // The same picture asked for twice is stored once.
  else {
    try {
      const img = sharp(path.join(dir, "img", path.basename(a.img)), { limitInputPixels: 1e8 }).rotate(), m = await img.metadata();
      if (Math.min(m.width, m.height) < 330) continue;
      await img.resize({ width: 560, height: 700, fit: "cover", position: portrait || m.height > m.width * 1.45 ? "top" : "attention" }).webp({ quality: 74 }).toFile(path.join(out, `${id}.webp`));
    } catch (e) { console.log("skipped", key, e.message); continue; }
    files.set(a.file, id);
    const plain = (s) => (s ?? "").replace(/\s+/g, " ").trim(), who = plain(a.artist).replace(/^(artist|painter|creator):?\s*/i, "").slice(0, 90);
    art.push({ id, file: `${id}.webp`, title: portrait ? key.slice(2) : names.get(key) ?? plain(a.title).slice(0, 90), artist: who || "Unknown", license: a.license, page: a.page, dark: true });
  }
  for (const u of wanted.get(key) ?? a.uses) uses.set(u, [...(uses.get(u) ?? []), use]);
}
// Its own picture first; if not, the composer's portrait for one work in four and, for the rest, the paintings of the genre in turn.
const turn = new Map(), next = (k) => { const l = uses.get(k); if (!l?.length) return; const n = turn.get(k) ?? 0; turn.set(k, n + 1); return l[n % l.length]; }, seen = new Map(), count = {};
for (const w of [...catalog.works].sort((a, b) => b.rank - a.rank)) {
  const own = w.work && uses.get(w.work), n = seen.get(w.composer) ?? 0; let how = "own", id = own?.[0];
  if (!id && w.composer) { seen.set(w.composer, n + 1); if (n % 4 === 0) { id = uses.get(`composer:${w.composer}`)?.[0]; how = "portrait"; } }
  if (!id) { id = next(`genre:${w.genre}`) ?? next("genre:classic"); how = "genre"; }
  if (id) w.art = id; else delete w.art; count[how] = (count[how] ?? 0) + 1;
}
const worn = new Set(catalog.works.map((w) => w.art)), kept = art.filter((a) => worn.has(a.id)); for (const a of art) if (!worn.has(a.id)) fs.rmSync(path.join(out, a.file));
fs.writeFileSync(path.join(lib, "art.json"), JSON.stringify(kept)); fs.writeFileSync(path.join(lib, "catalog.json"), JSON.stringify(catalog));
console.log(kept.length, "covers", (fs.readdirSync(out).reduce((s, f) => s + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(1), "MB", count);
