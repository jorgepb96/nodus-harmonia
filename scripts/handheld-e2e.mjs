/** Every screen on phones and tablets, upright and on their side, with the notch and the home bar. Needs `npm run build:web`.
 *  The app's native half is pretended. Fails when something to press or read is cut, covered or under the notch, with no way to scroll to it.
 *    node scripts/handheld-e2e.mjs            HARMONIA_SHOTS=1 also keeps a picture of each */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { ROOT } from "./e2e-lib.mjs";

const DIST = path.join(ROOT, "dist-web"), OUT = path.join(ROOT, "test-results/handheld"), SHOTS = process.env.HARMONIA_SHOTS === "1", ONLY = process.argv[2]; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ogg": "audio/ogg", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => { const f = path.join(DIST, decodeURIComponent(new URL(q.url, "http://x").pathname).slice(1) || "index.html"); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); const URL0 = `http://127.0.0.1:${server.address().port}/`;
const up = (top, bottom) => ({ top, bottom, left: 0, right: 0 }), side = (x, bottom) => ({ top: 0, bottom, left: x, right: x });
const DEVICES = [["small phone", "iPhone", 375, 667, up(20, 0), side(0, 0)], ["phone", "iPhone", 402, 874, up(62, 34), side(62, 20)], ["big phone", "iPhone", 440, 956, up(62, 34), side(62, 20)], ["mini tablet", "iPad", 744, 1133, up(24, 20), { top: 24, bottom: 20, left: 0, right: 0 }], ["big tablet", "iPad", 1032, 1376, up(24, 20), { top: 24, bottom: 20, left: 0, right: 0 }]];
/** The half of the app that is not a page. */
const native = () => {
  const post = async (m) => (m.do === "start" ? { inputs: [], outputs: [] } : m.do === "name" ? "iPhone" : m.do === "pair" ? { code: "123456", name: "Mac" } : m.do === "confirm" ? m.ok : true);
  Object.defineProperty(window, "webkit", { value: { messageHandlers: { sync: { postMessage: post }, midi: { postMessage: post } } } }); window.__router = (go) => { window.__go = go; };
};
const look = ({ left, right }) => {
  const out = [], W = innerWidth, H = innerHeight, name = (e) => `${e.tagName.toLowerCase()}${e.dataset.testid ? `#${e.dataset.testid}` : ""}.${String(e.className?.baseVal ?? e.className).split(" ")[0]} «${(e.getAttribute("aria-label") || e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 34)}»`;
  const top = [...document.querySelectorAll(".more-sheet, dialog[open], :popover-open")].at(-1);
  for (const e of (top ?? document).querySelectorAll("button, a, select, input, h1, h2, .lead, [role=radio]")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 2 || r.height < 2 || s.visibility === "hidden" || s.opacity === "0" || !e.checkVisibility({ opacityProperty: true })) continue; if (e.closest("[aria-hidden=true], .keyboard, .key-window, svg")) continue;
    let box = { l: r.left, t: r.top, r: r.right, b: r.bottom }, x = false, y = false;
    for (let p = e.parentElement; p; p = p.parentElement) {
      const c = getComputedStyle(p), q = p.getBoundingClientRect(); if (/auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 1) y = true; if (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 1) x = true;
      if (c.overflowY !== "visible" && !y) box = { ...box, t: Math.max(box.t, q.top), b: Math.min(box.b, q.bottom) }; if (c.overflowX !== "visible" && !x) box = { ...box, l: Math.max(box.l, q.left), r: Math.min(box.r, q.right) }; if (c.position === "fixed") break;
    }
    if (!y) box = { ...box, t: Math.max(box.t, 0), b: Math.min(box.b, H) }; if (!x) box = { ...box, l: Math.max(box.l, 0), r: Math.min(box.r, W) };
    if ((!y && box.b - box.t < r.height - 2) || (!x && box.r - box.l < r.width - 2)) { out.push(`cut: ${name(e)}`); continue; }
    if (!x && (r.left < left - 3 || r.right > W - right + 3)) out.push(`under the notch: ${name(e)}`);
    if (!x && !y && /^(BUTTON|A|SELECT|INPUT)$/.test(e.tagName)) { const at = document.elementFromPoint((box.l + box.r) / 2, (box.t + box.b) / 2); if (at && !(at.closest(".whats-new-backdrop") && !e.closest(".whats-new-backdrop")) && !e.contains(at) && !at.contains(e)) out.push(`covered: ${name(e)} by ${name(at)}`); }
    if (e.scrollWidth > e.clientWidth + 2 && s.overflowX === "hidden" && s.textOverflow !== "ellipsis" && /^(BUTTON|H1)$/.test(e.tagName)) out.push(`text cut: ${name(e)}`);
  }
  for (const e of document.querySelectorAll("*")) { const s = getComputedStyle(e); if (/auto|scroll/.test(s.overflowY) && e.clientWidth > W * 0.4 && e.clientHeight > 0 && e.clientHeight < 120 && e.scrollHeight > e.clientHeight * 1.6 && !e.closest("textarea")) out.push(`little room: ${name(e).slice(0, 40)} ${e.clientHeight} of ${e.scrollHeight}`); }
  if (document.documentElement.scrollWidth > W + 1) out.push("the page is wider than the screen"); return [...new Set(out)];
};
const ROUTES = [["home", { at: "home" }], ["course", { at: "course" }], ["lesson", { at: "lesson", id: "high-low" }], ["lesson-read", { at: "lesson", id: "what-is-sound" }], ["placement", { at: "placement" }], ["theory", { at: "theory" }], ["topic", { at: "theory", topic: "major-scale" }], ["exercises", { at: "exercises" }], ["exercise", { at: "exercises", type: "treble" }], ["rhythm", { at: "exercises", type: "rhythm" }], ["technique", { at: "technique", family: "scale" }], ["study", { at: "technique", study: "st.scale.major.7.1.p.1" }], ["improvise", { at: "improvise" }], ["jam", { at: "improvise", id: "wheel" }], ["progress", { at: "progress" }], ["library", { at: "library" }], ["piece", { at: "piece", work: "greensleeves" }], ["sight", { at: "sight" }], ...["piano", "sound", "practice", "general", "data", "about"].map((tab) => [`settings-${tab}`, { at: "settings", tab }])];
const browser = await chromium.launch({ channel: process.env.HARMONIA_WEB_CHANNEL ?? "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required"] }), bad = [], errors = [];
for (const [device, kind, w, h, upright, lying] of DEVICES) for (const [pose, width, height, insets] of [["upright", w, h, upright], ["on its side", h, w, lying]]) {
  const where = `${device}, ${pose}`; if (ONLY && !where.includes(ONLY)) continue;
  const c = await browser.newContext({ viewport: { width, height }, screen: { width, height }, locale: "es-ES", hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: `Mozilla/5.0 (${kind}; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15` }), p = await c.newPage(); p.on("pageerror", (e) => errors.push(`${where}: ${e.message}`)); await p.addInitScript(native);
  const cdp = await c.newCDPSession(p); await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { ...insets, topMax: insets.top, bottomMax: insets.bottom, leftMax: insets.left, rightMax: insets.right } });
  const check = async (screen) => { await p.waitForTimeout(260); const found = await p.evaluate(look, insets); for (const x of found) bad.push(`${where} · ${screen} · ${x}`); if (SHOTS || found.length) await p.screenshot({ path: path.join(OUT, `${where}-${screen}.png`.replaceAll(/[ ,]+/g, "-")), scale: "css" }); };
  const next = () => p.getByTestId("next").click({ timeout: 4000 });
  try {
    await p.goto(URL0); await p.waitForSelector(".onboarding"); await p.locator("[data-language=es]").click(); await check("1-language"); await next(); await check("2-link"); await p.getByTestId("link-look").click(); await p.evaluate(() => dispatchEvent(new CustomEvent("harmonia-sync", { detail: { found: [{ id: "a", name: "Mac de casa" }], blocked: false } }))); await check("2-link-found"); await p.getByTestId("sync-join").click(); await p.getByTestId("sync-yes").waitFor(); await check("2-link-number"); await p.getByTestId("sync-no").click(); await p.waitForSelector(".sync-code", { state: "detached" }); await p.getByTestId("skip").click();
    await p.waitForSelector("[data-page=playing]"); await check("3-playing"); await p.locator("[data-playing]").nth(2).click(); await next(); await check("4-quiz"); await p.getByTestId("skip").click(); await check("5-known"); await next(); await check("6-theory"); await next(); await check("7-goal"); await next(); await check("8-keys"); await p.locator('[data-keys="61"]').click(); await next(); await check("9-piano"); await next(); await p.waitForTimeout(3200); await check("10-end"); await p.getByTestId("begin").click({ timeout: 4000 }); await p.waitForSelector(".lesson"); await check("11-first-lesson");
    await p.evaluate(async () => window.harmonia.call("settingsSet", { onboarded: true, seenVersion: (await window.harmonia.call("appInfo")).version }));
    for (const [n, r] of ROUTES) { await p.evaluate((x) => window.__go(x), r); await p.waitForTimeout(500); await check(n); }
    await p.evaluate(() => window.__go({ at: "piece", work: "greensleeves" })); await p.getByTestId("practise").click(); await p.waitForSelector(".practice[data-ready=true]"); await check("practice"); await p.evaluate(() => window.__go({ at: "improvise", id: "wheel" })); await p.getByTestId("jam-play").click(); await p.waitForTimeout(3600); await check("jam-playing"); assert.ok(await p.locator(".jam-board .keyboard").evaluate((k) => k.getBoundingClientRect().bottom <= innerHeight), "the keyboard is in sight while improvising"); await p.getByTestId("jam-stop").click(); await p.evaluate(() => window.__go({ at: "piece", work: "greensleeves" })); await p.getByTestId("practise").click(); await p.waitForSelector(".practice[data-ready=true]"); await p.getByTestId("pencil").click(); await check("pencil"); await p.locator(".sheet .measure").first().click({ force: true }); await check("pencil-bars"); await p.evaluate(() => window.__go({ at: "piece", work: "greensleeves" })); await p.getByTestId("stage").click(); await p.waitForSelector(".stage[data-ready=true]"); await check("stage"); await p.getByRole("button", { name: "Más opciones" }).click(); await check("stage-options");
    await p.evaluate(() => window.__go({ at: "library" })); await p.getByTestId("filters").click(); await check("filters"); await p.locator("[data-ask=level]").click(); await check("filters-level"); await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
    await p.evaluate(() => window.__go({ at: "home" })); await p.locator(".nodus-badge").click(); await check("profiles"); await p.keyboard.press("Escape");
    // iOS makes text bigger on its own when the phone is turned, and Chrome does not: the page has to say no. What is new gets most of the window, and an exercise shows its keyboard whole.
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).webkitTextSizeAdjust ?? getComputedStyle(document.documentElement).textSizeAdjust), "100%", "iOS would make the text bigger");
    if (pose === "on its side") { await p.evaluate(() => window.__go({ at: "exercises", type: "find" })); await p.waitForTimeout(400); assert.ok(await p.locator(".gym-card .keyboard").evaluate((k) => k.getBoundingClientRect().bottom <= innerHeight), "the keyboard of an exercise is cut"); }
    if (await p.locator(".tab-bar").count()) { await p.locator(".tab-bar button").last().click(); await p.waitForTimeout(300); await check("more"); }
    await p.evaluate(() => window.harmonia.call("settingsSet", { seenVersion: "0.3.1" })); await p.waitForTimeout(1500); await p.reload(); await p.locator(".whats-new-cinema").waitFor(); await p.waitForTimeout(700); await check("news"); assert.ok(await p.locator(".whats-new-scroll").evaluate((e) => e.clientHeight > innerHeight * 0.45), "little room for what is new"); await p.locator(".whats-new-close").click(); await p.locator(".whats-new-cinema").waitFor({ state: "detached" });
  } catch (e) { bad.push(`${where} · STOPPED: ${e.message.split("\n")[0]}`); await p.screenshot({ path: path.join(OUT, `${where}-STOPPED.png`.replaceAll(/[ ,]+/g, "-")), scale: "css" }).catch(() => {}); }
  await c.close();
}
await browser.close(); server.close();
if (bad.length || errors.length) { console.error([...bad, ...new Set(errors)].join("\n")); console.error(`FAIL handheld: ${bad.length} on ${new Set(bad.map((x) => x.split(" · ").slice(0, 2).join())).size} screens`); process.exit(1); }
console.log("ok   every screen on phones and tablets");
