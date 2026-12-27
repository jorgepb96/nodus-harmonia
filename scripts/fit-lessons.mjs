/** Every step of every lesson on phones and tablets: says which ones need scrolling. Needs `npm run build:web`.
 *    node scripts/fit-lessons.mjs [device] [lesson]      HARMONIA_SHOTS=1 keeps pictures, HARMONIA_DARK=1 in the dark, HARMONIA_LANG=fr in another language */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright-core";
import { ROOT } from "./e2e-lib.mjs";
const DIST = path.join(ROOT, "dist-web"), OUT = path.join(ROOT, "test-results/fit"), SHOTS = process.env.HARMONIA_SHOTS === "1", [only = "", lesson = ""] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const course = path.join(OUT, "course.mjs"); await build({ entryPoints: [path.join(ROOT, "src/music/course.ts")], outfile: course, bundle: true, format: "esm", platform: "node" });
const { LESSONS } = await import(course);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png", ".webp": "image/webp", ".ogg": "audio/ogg", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html"); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const up = (top, bottom) => ({ top, bottom, left: 0, right: 0 }), side = (x, bottom) => ({ top: 0, bottom, left: x, right: x });
const DEVICES = [["small-side", "iPhone", 667, 375, side(0, 0)], ["phone-side", "iPhone", 874, 402, side(62, 20)], ["phone-up", "iPhone", 402, 874, up(62, 34)], ["small-up", "iPhone", 375, 667, up(20, 0)], ["tablet-side", "iPad", 1133, 744, up(24, 20)], ["tablet-up", "iPad", 744, 1133, up(24, 20)]];
const browser = await chromium.launch({ channel: process.env.HARMONIA_WEB_CHANNEL ?? "chrome", headless: true }); let bad = 0;
for (const [name, kind, width, height, insets] of DEVICES) {
  if (only && !name.includes(only)) continue;
  const c = await browser.newContext({ viewport: { width, height }, screen: { width, height }, locale: "es-ES", hasTouch: true, isMobile: true, deviceScaleFactor: 2, colorScheme: process.env.HARMONIA_DARK === "1" ? "dark" : "light", userAgent: `Mozilla/5.0 (${kind}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15` }), p = await c.newPage();
  await p.addInitScript(() => { const post = async (m) => (m.do === "start" ? { inputs: [], outputs: [] } : true); Object.defineProperty(window, "webkit", { value: { messageHandlers: { sync: { postMessage: post }, midi: { postMessage: post } } } }); window.__router = (go) => { window.__go = go; }; });
  const cdp = await c.newCDPSession(p); await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { ...insets, topMax: insets.top, bottomMax: insets.bottom, leftMax: insets.left, rightMax: insets.right } });
  const base = `http://127.0.0.1:${server.address().port}/`; await p.goto(base); await p.waitForSelector(".onboarding"); await p.evaluate(async (language) => window.harmonia.call("settingsSet", { onboarded: true, language, theme: "system", seenVersion: (await window.harmonia.call("appInfo")).version }), process.env.HARMONIA_LANG ?? "es"); await p.waitForTimeout(1500); await p.reload(); await p.waitForFunction(() => window.__go);
  for (const l of LESSONS) { if (lesson && !lesson.split(",").includes(l.id)) continue;
    await p.evaluate(() => window.__go({ at: "course" })); 
    for (let i = 0; i < l.steps.length; i++) {
      await p.evaluate(async ([id, step]) => { window.__go({ at: "course" }); await new Promise((r) => setTimeout(r, 30)); window.__go({ at: "lesson", id, step }); }, [l.id, i]);
      await p.waitForSelector(`.step[data-step="${i}"]`, { timeout: 5000 }).catch(async (e) => { await p.screenshot({ path: path.join(OUT, "stuck.png") }); throw e; }); await p.waitForFunction(() => [...document.querySelectorAll(".lesson [data-ready]")].every((e) => e.dataset.ready === "true"), null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(SHOTS ? 320 : 60);
      const over = await p.evaluate(() => { const m = document.querySelector(".lesson-main"); return m.scrollHeight - m.clientHeight; });
      if (over > 1) { bad++; console.log(`${name} ${l.id} ${i + 1} ${l.steps[i].do}: ${over}`); }
      const covered = await p.evaluate(() => {
        const out = [], main = document.querySelector(".lesson-main"), box = (e) => e.getBoundingClientRect(), parts = [...main.querySelectorAll("h1, h2, .lead, .drill-head p, .hands-figure svg, .demo svg[role=img], .demo figcaption, .staff-figure, .staff-card, .hear, .say:not(:empty), .choices button, .play-staff > .row, .board, .drill-foot > *:not(:empty), .tap-pad, .lesson-piece, .plate-figure")].filter((e) => box(e).height > 1);
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const a = box(parts[i]), b = box(parts[j]); if (parts[i].contains(parts[j]) || parts[j].contains(parts[i])) continue; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push(`${parts[i].className || parts[i].tagName} over ${parts[j].className || parts[j].tagName}`); }
        // What is drawn stays inside its card, unless the card scrolls on purpose.
        for (const c of main.querySelectorAll(".staff-figure, .staff-card")) { const v = c.querySelector(".sheet-scroll"); if (v && v.scrollHeight > v.clientHeight + 2) { out.push(`score scrolls ${v.clientHeight} of ${v.scrollHeight}`); continue; } const k = box(c); for (const e of c.querySelectorAll(".staff path, .notehead, .fing, .clef")) { const r = box(e); if (r.height > 0 && (r.top < k.top - 1 || r.bottom > k.bottom + 1 || r.left < k.left - 1 || r.right > k.right + 1)) { out.push("notes out of their card"); break; } } }
        // The number of the finger, the name of the note and the black keys, each in its own place.
        for (const k of main.querySelectorAll(".key.white[data-finger]")) { const q = box(k), c = getComputedStyle(k, "::before"), low = q.bottom - parseFloat(c.bottom), top = low - parseFloat(c.height), name = k.querySelector("span"), size = name ? parseFloat(getComputedStyle(name).fontSize) : 0, n = name && box(name), words = n && n.bottom - parseFloat(getComputedStyle(name).paddingBottom) - (n.height - parseFloat(getComputedStyle(name).paddingBottom) - size * 0.74) / 2 - size * 0.74; if (n && low > words + 0.5) out.push(`finger over the name by ${(low - words).toFixed(1)}`); const black = main.querySelector(".key.black"); if (black && top < box(black).bottom - 0.5) out.push(`finger under a black key by ${(box(black).bottom - top).toFixed(1)}`); }
        return [...new Set(out)];
      });
      for (const x of covered) { if (!x.startsWith("score scrolls")) bad++; console.log(`${name} ${l.id} ${i + 1} ${l.steps[i].do}: ${x}`); }
      if (SHOTS) await p.screenshot({ path: path.join(OUT, `${name}-${l.id}-${i + 1}.png`), scale: "css" });
    } }
  await c.close();
}
await browser.close(); server.close(); console.log(bad ? `${bad} faults` : "PASS every step fits and nothing is covered"); process.exitCode = bad ? 1 : 0;
