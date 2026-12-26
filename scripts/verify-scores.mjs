/** `npm run test:scores`: every score of the library is opened and played whole. `-- word` limits it to some works. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { build } from "esbuild";
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "public/library"), catalog = JSON.parse(fs.readFileSync(path.join(dir, "catalog.json"), "utf8")), only = process.argv.slice(2);
const all = catalog.works.flatMap((work) => work.versions.map((version) => ({ work, version }))), [part, parts] = (process.env.SHARD ?? "1/1").split("/").map(Number), chosen = only.length ? all.filter((x) => only.some((w) => x.work.id.includes(w) || x.version.id === w)) : all, items = [...chosen].sort((a, b) => b.version.notes - a.version.notes).filter((_, i) => i % parts === part - 1), failures = [];
const files = fs.readdirSync(path.join(dir, "scores")), ids = new Set(all.map((x) => x.version.id));
if (ids.size !== all.length) failures.push("the catalogue repeats a score"); if (new Set(catalog.works.map((w) => w.id)).size !== catalog.works.length) failures.push("the catalogue repeats a work");
for (const f of files) if (!ids.has(f.replace(/\.mxl$/, ""))) failures.push(`${f} is not in the catalogue`);
const out = path.join(root, "test-results/scores"); fs.mkdirSync(out, { recursive: true });
await build({ entryPoints: [path.join(root, "scripts/verify-scores-worker.ts")], outfile: path.join(out, "worker.mjs"), bundle: true, platform: "node", format: "esm", external: ["verovio"], logLevel: "error" });
const n = Math.max(1, Math.min(items.length, Number(process.env.WORKERS) || os.cpus().length - 2)), heavy = [...items].sort((a, b) => b.version.notes - a.version.notes), seen = new Map(), totals = { notes: 0, steps: 0, fits: 0, moved: 0, dropped: 0 }; let done = 0; const t0 = Date.now();
await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, bad) => {
  const w = new Worker(path.join(out, "worker.mjs"), { workerData: { items: heavy.filter((_, k) => k % n === i), dir } });
  w.on("message", (m) => { done++; totals.notes += m.info.notes; totals.steps += m.info.steps; for (const k of ["fits", "moved", "dropped"]) totals[k] += m.info[k]; for (const b of m.bad) failures.push(`${m.work} (${m.id}): ${b}`); const k = seen.get(m.info.hash); if (k && m.info.hash) failures.push(`${m.id} has the same notes as ${k}`); seen.set(m.info.hash, m.id); if (done % 250 === 0) console.log(`${done}/${items.length}`); });
  w.on("error", bad); w.on("exit", ok);
})));
fs.writeFileSync(path.join(out, "failures.txt"), failures.join("\n"));
console.log(`${done} scores, ${totals.notes} notes, ${totals.steps} guided steps in ${Math.round((Date.now() - t0) / 1000)} s. ${failures.length} problems.`);
console.log(`${totals.fits} times fitted to a smaller keyboard: ${totals.moved} notes moved by octaves, ${totals.dropped} left out because they were already there.`);
for (const f of failures.slice(0, 40)) console.log("  " + f);
process.exit(failures.length || done !== items.length ? 1 : 0);
