/**
 * Opens every score of the library in the real app, as a person would: its page, its version, Practise.
 * Checks that it is drawn, that it can be started and that the first notes asked for are taken as right.
 *   node scripts/scores-e2e.mjs [from] [to]     WORKERS=4
 */
import fs from "node:fs";
import path from "node:path";
import { open, ROOT } from "./e2e-lib.mjs";

const version = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version, works = JSON.parse(fs.readFileSync(path.join(ROOT, "public/library/catalog.json"), "utf8")).works.slice(Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1e9));
const WORKERS = Number(process.env.WORKERS ?? 4), bad = [], times = []; let scores = 0; const t0 = Date.now(); process.chdir(ROOT);
await Promise.all(Array.from({ length: WORKERS }, async (_, k) => {
  const mine = works.filter((_, i) => i % WORKERS === k); let h, page;
  const start = async () => { h = await open({ settings: { onboarded: true, language: "es", notes: "names", seenVersion: version } }); page = h.page; page.setDefaultTimeout(20000); };
  await start();
  for (const w of mine) for (const v of w.versions) {
    try {
      const t = Date.now(); await page.evaluate(([work, version]) => window.__go({ at: "practice", work, version, mode: "wait" }), [w.id, v.id]);
      await page.waitForFunction((id) => { const p = document.querySelector(".practice[data-ready=true]"); return p && p.dataset.version === id && document.querySelectorAll(".sheet svg .note").length > 0; }, v.id, { timeout: 20000 }); times.push(Date.now() - t);
      await page.getByTestId("play").click();
      const r = await page.evaluate(async () => { const s = window.__s; for (let i = 0; i < 100 && !s.running; i++) await new Promise((r) => setTimeout(r, 10)); let n = 0; for (let i = 0; i < 6 && s.active; i++) { const m = s.next.map((x) => x.midi); for (const x of m) { window.__piano.on(x); n++; } await new Promise((r) => setTimeout(r, 5)); for (const x of m) window.__piano.off(x); } await new Promise((r) => setTimeout(r, 40)); const d = document.querySelector(".practice")?.dataset; return { n, wrong: Number(d?.wrong ?? 0), hit: Number(d?.hit ?? 0), wide: document.querySelector(".sheet")?.scrollWidth, measures: document.querySelectorAll(".sheet svg .measure").length }; });
      if (r.wrong || !r.hit || !r.measures) bad.push(`${w.id} ${v.id} ${JSON.stringify(r)}`); if (h.errors.length) { bad.push(`${w.id} ${v.id} ${h.errors.splice(0)[0].slice(0, 200)}`); }
      scores++; if (scores % 200 === 0) console.log(`${scores} scores, ${Math.round((Date.now() - t0) / 1000)} s, ${bad.length} bad`);
      await page.evaluate(() => window.__go({ at: "home" }));
    } catch (e) { console.log(w.id, v.id, e.message.split("\n")[0]); bad.push(`${w.id} ${v.id} ${e.message.split("\n")[0]}`); await h.close().catch(() => {}); fs.rmSync(h.data, { recursive: true, force: true }); await start(); }
  }
  await h.close().catch(() => {}); fs.rmSync(h.data, { recursive: true, force: true });
}));
times.sort((a, b) => a - b); console.log(`${scores} scores opened in ${Math.round((Date.now() - t0) / 1000)} s; to be drawn: median ${times[times.length >> 1]} ms, 95 % ${times[Math.floor(times.length * 0.95)]} ms, slowest ${times.at(-1)} ms`); console.log(bad.length ? `${bad.length} with problems:\n${bad.join("\n")}` : "none with problems"); process.exit(bad.length ? 1 : 0);
