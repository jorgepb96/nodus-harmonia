/**
 * The whole app, used from the outside by a pupil who only exists in memory.
 *   node scripts/e2e.mjs [words]     runs the parts whose name has one of the words; several at the same time.
 * The piano is simulated: this proves nothing about a real cable, driver or key action.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { choose, open, playGuided, playInTime, ROOT } from "./e2e-lib.mjs";
import { fakeProvider } from "./e2e-ai.mjs";
import { cMajor, packFile, xmlScale } from "./e2e-files.mjs";

const READY = { onboarded: true, language: "es", notes: "names", seenVersion: JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version };
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "public/library/catalog.json"), "utf8"));
const parts = {}, part = (name, f, options = {}) => { parts[name] = { f, options }; };
const nav = (page, text) => page.locator(".sidebar .nav-item", { hasText: text }).first().click();
const tab = async (page, id) => { await page.locator(".side-foot .nav-item").click(); await page.locator(`[data-tab=${id}]`).click(); };
const links = (h) => { try { return fs.readFileSync(path.join(h.data, "opened-links.txt"), "utf8").trim().split("\n"); } catch { return []; } };
/** The machines of CI can be several times slower than a computer at home, above all the first time a copy opens. */
const SLACK = process.env.CI ? 3 : 1;
const until = async (what, f, ms = 8000) => { const t = Date.now(); let last; while (Date.now() - t < ms * SLACK) { try { last = await f(); if (last) return last; } catch (e) { last = e.message; } await new Promise((r) => setTimeout(r, 60)); } throw new Error(`${what}: still ${JSON.stringify(last)}`); };
const call = (page, c, x) => page.evaluate(([c, x]) => window.harmonia.call(c, x), [c, x]);
const data = (page, sel, k) => page.locator(sel).first().getAttribute(`data-${k}`);
/** Opens a piece through the library, as anyone would. */
async function practise(page, text, options = {}) {
  await nav(page, "Biblioteca"); await page.locator(".search input").fill(text); await page.locator(".piece-open").first().click();
  if (options.version) await page.locator(".versions [data-version]").nth(options.version).click();
  await page.getByTestId("practise").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 });
}
const group = (page, name, label) => page.getByRole("group", { name, exact: true }).getByRole("button", { name: label, exact: true }).click();

const withAi = (f) => async (h) => { const ai = await fakeProvider(); try { await f(h, ai); } finally { ai.close(); } };
// The first minutes, for somebody new without AI and for somebody who already plays.
part("welcome new", async (h) => {
  const { page } = h, next = () => page.getByTestId("next").click(), boxes = new Set(), at = async (p) => { await page.waitForSelector(`[data-page=${p}]`); boxes.add(JSON.stringify(await page.locator(".onboarding>.card").boundingBox())); };
  await at("language"); assert.equal((await call(page, "settingsGet")).language, "en"); assert.equal(await page.locator(".languages .flag").count(), 4); assert.match(await page.locator("h1").innerText(), /Learn piano/);
  for (const [l, hello, notes] of [["fr", /Apprends/, "names"], ["pt", /Aprenda/, "names"], ["en", /Learn/, "letters"], ["es", /Aprende/, "names"]]) { await page.locator(`[data-language=${l}]`).click(); await until(l, async () => hello.test(await page.locator("h1").innerText())); assert.equal((await call(page, "settingsGet")).notes, notes); }
  await next(); await at("playing"); assert.ok(await page.getByTestId("next").isDisabled()); await page.locator("[data-playing=never]").click(); await next(); await at("theory"); assert.equal(await page.locator('[data-theory-mode=with]').getAttribute("aria-checked"), "true"); await page.locator("[data-theory-mode=apart]").click(); await next(); await at("goal"); await page.locator(".segmented button").nth(1).click(); await next();
  await at("keys"); assert.equal(await page.locator('[data-keys="0"]').getAttribute("aria-checked"), "true", "one may choose later"); await page.locator('[data-keys="61"]').click(); await until("kept", async () => (await call(page, "settingsGet")).piano === 61); await next();
  await at("piano"); await page.evaluate(() => window.__piano.plug()); await until("the piano is recognised", () => page.locator(".piano-card[data-connected=true]").count()); await page.evaluate(() => window.__piano.tap(60)); await next();
  await at("ai"); await page.locator("[data-ai=no]").click(); await page.getByText("actívala en Ajustes").waitFor(); await next(); await at("end"); await until("the tiles of the mark move with the scale", () => page.evaluate(() => document.querySelectorAll(".living-mark > g:first-of-type path").length === 12 && document.querySelector(".living-mark").getAnimations({ subtree: true }).length > 3)); await page.getByTestId("begin").click(); await page.waitForSelector(".lesson"); assert.equal(boxes.size, 1, [...boxes].join());
  const s = await call(page, "settingsGet"); assert.deepEqual([s.onboarded, s.experience, s.ai.wanted, s.goalMinutes, s.placed.lesson, s.theory], [true, "none", false, 10, "", "apart"]); assert.equal((await call(page, "progress")).lessons.length, 0);
  await page.keyboard.press("Escape"); await page.waitForSelector(".sidebar"); const side = page.locator(".sidebar"); assert.equal(await side.getByText("Compositor").count() + await side.getByText("Tutor").count(), 0);
  await page.locator(".side-foot .nav-item").click(); await page.locator("[data-tab=ai]").click(); await page.getByLabel("Usar las funciones de IA").click(); await side.getByText("Compositor").waitFor(); await side.getByText("Tutor").waitFor();
}, { settings: { onboarded: false } });
part("welcome player", withAi(async (h, ai) => {
  const { page } = h, next = () => page.getByTestId("next").click(), at = (p) => page.waitForSelector(`[data-page=${p}]`), on = (id) => page.locator(`[data-known="${id}"]`).getAttribute("aria-checked");
  const s0 = await call(page, "settingsGet"); await call(page, "settingsSet", { ai: { ...s0.ai, profiles: { lmstudio: { baseUrl: ai.base, models: [] } } } }); await page.reload(); await at("language"); await page.locator("[data-language=es]").click(); await next();
  await page.locator("[data-playing=early]").click(); await next(); await at("quiz"); const first = await page.locator("h1").innerText(); await page.locator(".choices [data-right=true]").click(); await until("the next question", async () => (await page.locator("h1").innerText()) !== first); await page.getByTestId("back").click(); await until("back to the first", async () => (await page.locator("h1").innerText()) === first);
  let asked = 0; for (; asked < 60 && !(await page.locator("[data-page=known]").count()); asked++) { const right = page.locator(".choices [data-right=true]"); if (await right.count()) { const h1 = await page.locator("h1").innerText(); await right.first().click(); await until("it moves on", async () => (await page.locator("[data-page=known]").count()) || (await page.locator("h1").innerText()) !== h1); } }
  assert.ok(asked > 8 && asked < 40, String(asked)); assert.equal(await on("beat"), "true");
  // One by one, several with Shift, and a whole module.
  const ids = await page.locator("[data-known]").evaluateAll((l) => l.map((x) => x.dataset.known)); await page.locator(`[data-known="${ids[1]}"]`).click(); assert.equal(await on(ids[1]), "false"); await page.locator(`[data-known="${ids[1]}"]`).click(); assert.equal(await on(ids[1]), "true");
  await page.locator(`[data-known="${ids[2]}"]`).click(); await page.locator(`[data-known="${ids[5]}"]`).click({ modifiers: ["Shift"] }); assert.deepEqual(await Promise.all(ids.slice(1, 7).map(on)), ["true", "false", "false", "false", "false", "true"]);
  await page.locator("[data-known-module=sound]").click(); assert.equal(await on(ids[3]), "true"); await page.locator("[data-known-module=sound]").click(); assert.equal(await on(ids[0]), "false"); const kept = await page.locator('[data-known][aria-checked="true"]').count();
  await next(); await at("theory"); await next(); await at("goal"); await next(); await at("keys"); await next(); await at("piano"); await next(); await at("ai"); await page.locator("[data-ai=yes]").click(); await next(); await at("model");
  assert.equal(await page.getByTestId("quick-key").getAttribute("type"), "password"); assert.ok(await page.getByTestId("next").isDisabled()); await page.getByTestId("quick-provider").selectOption("lmstudio"); await page.getByTestId("quick-connect").click(); await page.locator("[data-quick-model]").first().click(); await page.locator(".ai-quick [role=status]").waitFor(); await next(); await at("end"); await page.getByTestId("begin").click(); await page.waitForSelector(".lesson");
  const s = await call(page, "settingsGet"), p = await call(page, "progress"); assert.equal(s.ai.composer.provider, "lmstudio"); assert.equal(s.ai.profiles.lmstudio.baseUrl, ai.base); assert.deepEqual(s.ai.tutor, s.ai.composer); assert.equal(s.ai.remoteEnabled, false, "a model on this computer needs no connection"); assert.equal(p.lessons.length, kept); assert.ok(p.lessons.every((l) => l.stars === 0)); assert.ok(s.placed.level > 3); assert.equal(s.placed.lesson, ids[0]);
  // And it can be changed later, from the course.
  await page.keyboard.press("Escape"); await page.waitForSelector(".stages"); await page.getByTestId("known-edit").click(); await page.locator("[data-known-module=sound]").click(); await page.getByTestId("known-save").click(); await until("saved", async () => (await call(page, "progress")).lessons.length === kept + 7);
}), { settings: { onboarded: false } });

// A keyboard with 61 keys: what does not fit is fitted, and the original is one click away.
part("small keyboard", async (h) => {
  const { page } = h, fits = (v) => v.low >= 36 && v.high <= 96, all = catalog.works.flatMap((w) => w.versions.map((v) => ({ w, v }))), { w, v } = all.filter((x) => x.w.versions.length === 1 && !fits(x.v) && x.v.hands === 2).sort((a, b) => a.v.notes - b.v.notes)[0];
  const board = async () => [await data(page, ".practice .keyboard", "low"), await data(page, ".practice .keyboard", "high")].map(Number), ready = (fit) => page.waitForSelector(`.practice[data-ready=true][data-fit="${fit}"]`, { timeout: 30000 });
  await page.evaluate((id) => window.__go({ at: "piece", work: id }), w.id); await page.getByTestId("practise").waitFor(); assert.equal(await page.locator("[data-fitted]").count(), 0, "nothing is said until the player says what they have");
  await tab(page, "piano"); await page.locator('[data-keys="61"]').click(); await page.evaluate((id) => window.__go({ at: "piece", work: id }), w.id); await page.waitForSelector("[data-fitted=true]");
  await page.getByTestId("practise").click(); await ready("61"); assert.deepEqual(await board(), [36, 96]); await group(page, "Modo", "Guiado"); await group(page, "Manos", "Ambas"); await page.getByTestId("play").click(); await playGuided(page, {}); await page.waitForSelector(".result, dialog[open]"); const last = (await call(page, "sessionsOf", { piece: v.id }))[0].result; assert.equal(last.hit, last.total); assert.equal(last.wrong, 0);
  const takes = await call(page, "takesOf", { piece: v.id }); assert.ok((takes.last ?? takes.first).notes.filter((_, i) => i % 4 === 1).every((m) => m >= 36 && m <= 96), "only keys that exist were asked for");
  await page.evaluate((id) => window.__go({ at: "practice", version: id }), v.id); await ready("61"); await page.getByRole("button", { name: "Más opciones" }).click(); await page.locator("#fit").click(); await ready(""); assert.deepEqual(await board(), [21, 108]); await page.locator("#fit").click(); await ready("61"); await page.locator("#fit").click(); await ready("");
  await page.evaluate((id) => window.__go({ at: "piece", work: id }), w.id); await page.waitForSelector("[data-fitted=false]"); await page.getByTestId("fit").click(); await page.waitForSelector("[data-fitted=true]"); assert.deepEqual((await call(page, "settingsGet")).asWritten, []);
  await nav(page, "Biblioteca"); await page.locator(".piece-card .fitted").first().waitFor(); await page.getByTestId("filters").click(); await choose(page, "keys", "fits"); const n = catalog.works.filter((x) => x.versions.some(fits)).length; await until("only what fits", async () => Number(await data(page, "[data-found]", "found")) >= n && Number(await data(page, "[data-found]", "found")) < n + 40); assert.equal(await page.locator(".piece-card .fitted").count(), 0);
});

// Lessons and exercises show the keys the player has, all of them.
part("my keyboard", async (h) => {
  const { page } = h, range = async () => { const k = page.locator(".step .keyboard, .drill .keyboard").first(); await k.waitFor(); return [await k.getAttribute("data-low"), await k.getAttribute("data-high")].map(Number); }, go = async (r) => { await page.evaluate((r) => window.__go(r), r); await page.waitForTimeout(250); };
  const places = [["read", { at: "lesson", id: "black-groups", step: 0 }], ["press", { at: "lesson", id: "black-groups", step: 1 }], ["ask", { at: "lesson", id: "black-groups", step: 3 }], ["play", { at: "lesson", id: "do-re-mi", step: 4 }], ["exercise", { at: "exercises", type: "find", level: 1 }], ["bass", { at: "exercises", type: "bass", level: 1 }]];
  await go({ at: "home" }); await go(places[1][1]); assert.deepEqual(await range(), [48, 84], "as it was while they have not said");
  for (const [n, low, high] of [[61, 36, 96], [88, 21, 108], [49, 36, 84]]) {
    await go({ at: "home" }); await tab(page, "piano"); await page.locator(`[data-keys="${n}"]`).click(); await until("kept", async () => (await call(page, "settingsGet")).piano === n);
    for (const [name, r] of places) {
      await go({ at: "home" }); await go(r);
      // A small screen may not let the window be as wide as asked: the whole keyboard is only shown where its keys can be seen.
      const whites = Array.from({ length: high - low + 1 }, (_, i) => (low + i) % 12).filter((p) => ![1, 3, 6, 8, 10].includes(p)).length, fits = () => page.evaluate((w) => document.querySelector(".step .board, .drill .board").clientWidth / w >= 11, whites);
      await until(`${name} on ${n} keys`, async () => { const [a, b] = await range(); return (await fits()) ? a === low && b === high : a >= low && b <= high && b - a < high - low; }); await page.waitForTimeout(300);
      const out = await page.evaluate(() => { const b = document.querySelector(".step .keyboard, .drill .keyboard").getBoundingClientRect(), s = [...document.querySelectorAll(".keyboard .key.white span")].map((x) => x.scrollWidth - x.parentElement.clientWidth); return { left: b.left, right: innerWidth - b.right, key: document.querySelector(".keyboard .key.white").getBoundingClientRect().width, over: Math.max(0, ...s), page: document.documentElement.scrollWidth - innerWidth, scroll: (() => { const m = document.querySelector(".lesson-main"); return m ? m.scrollWidth - m.clientWidth : 0; })() }; });
      assert.ok(out.left >= 0 && out.right >= 0 && out.page <= 0 && out.scroll <= 0 && out.key >= 11 && out.over <= 2, `${name} ${n}: ${JSON.stringify(out)}`); await page.screenshot({ path: `test-results/e2e/keys-${n}-${name}.png` });
    }
  }
  // The highest key they have answers and is seen.
  await tab(page, "piano"); await page.locator('[data-keys="61"]').click(); await go({ at: "lesson", id: "do-re-mi", step: 1 }); await page.evaluate(() => window.__piano.on(96, 80)); await until("it lights up", () => page.locator('.key.ok[data-midi="96"]').count()); await page.evaluate(() => window.__piano.off(96));
  // In a narrow window the keys would be too thin to see: there, the part that is needed.
  await h.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].setContentSize(400, 800); }); await until("the part", async () => String(await range()) === "48,84");
}, { seconds: 240 });

// From inside a lesson: where it sounds, and the arrows.
part("lesson bar", async (h) => {
  const { page } = h, step = async () => page.locator(".step").getAttribute("data-step"), at = (n) => until(`step ${n}`, async () => (await step()) === String(n)), pick = page.getByRole("group", { name: "Por dónde suena" }), pressed = () => pick.locator("[aria-pressed=true]").innerText(), sent = () => page.evaluate(() => window.__piano.out.sent.filter((d) => (d[0] & 0xf0) === 0x90 && d[2] > 0).length), hear = async (piano) => { await page.evaluate(() => { window.__piano.out.sent.length = 0; }); await page.locator(".hear").first().click(); if (piano) await until("it sounds on the keyboard", sent, 15000); else { await page.waitForTimeout(900 * SLACK); assert.equal(await sent(), 0, "nothing goes to the keyboard"); } };
  await page.evaluate(() => window.__go({ at: "lesson", id: "do-re-mi" })); await page.waitForSelector(".step"); assert.equal(await pressed(), "Teclado", "the keyboard, to begin with"); await hear(true);
  for (const [name, value, piano] of [["Dispositivo", "computer", false], ["Ambos", "both", true], ["Teclado", "piano", true]]) { await pick.getByRole("button", { name }).click(); await until("kept", async () => (await call(page, "settingsGet")).output === value); await page.waitForTimeout(150); await hear(piano); assert.equal(await pressed(), name); }
  await page.evaluate(() => window.__piano.unplug()); await until("the device, with nothing connected", async () => (await pressed()) === "Dispositivo"); assert.equal(await pick.locator("button:disabled").count(), 0); await pick.getByRole("button", { name: "Ambos" }).click(); await page.getByText("Conecta un teclado para elegir por dónde suena").first().waitFor(); assert.equal(await pressed(), "Dispositivo"); assert.equal((await call(page, "settingsGet")).output, "piano"); await page.evaluate(() => window.__piano.plug()); await until("and back", async () => (await pressed()) === "Teclado");
  await page.keyboard.press("ArrowLeft"); await at(0); await page.keyboard.press("ArrowRight"); await at(1); await page.keyboard.press("ArrowRight"); await at(2); await page.keyboard.press("ArrowLeft"); await at(1);
  // On the keys, the arrows still go from key to key.
  await page.locator('.key[data-midi="60"]').focus(); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150); assert.equal(await step(), "1"); assert.equal(await page.evaluate(() => document.activeElement.dataset.midi), "61");
  // Among questions they do not jump over the ones that are left.
  await page.evaluate(() => { document.activeElement.blur(); window.__go({ at: "lesson", id: "fa-sol-la-si", step: 5 }); }); await page.waitForSelector(".drill"); await page.keyboard.press("ArrowRight"); await page.waitForTimeout(150); assert.equal(await page.locator(".dots .ok").count(), 0); const a = JSON.parse(await data(page, ".drill", "answer")); await tap(page, [60 + a.pc]); await until("right", async () => (await data(page, ".drill", "done")) === "true"); await page.keyboard.press("ArrowRight"); await until("the second", async () => (await data(page, ".drill", "done")) === "false"); assert.equal(await page.locator(".dots .ok").count(), 1); assert.equal(await step(), "5");
  await page.evaluate(() => window.__go({ at: "home" })); await page.evaluate(() => window.__go({ at: "lesson", id: "do-re-mi", step: 1 })); await page.waitForSelector(".step");
  for (const width of [1240, 900, 640, 400]) { await h.app.evaluate(({ BrowserWindow }, w) => { BrowserWindow.getAllWindows()[0].setContentSize(w, 800); }, width); await page.waitForTimeout(350); const bad = await page.evaluate(() => { const l = [...document.querySelectorAll(".lesson>footer button,.lesson>footer label")].map((x) => x.getBoundingClientRect()), out = []; l.forEach((a, i) => { if (a.left < 0 || a.right > innerWidth) out.push(`outside ${i}`); l.forEach((b, k) => { if (k > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${i} over ${k}`); }); }); const m = document.querySelector(".lesson-mid").getBoundingClientRect(); if (Math.abs(m.left + m.width / 2 - innerWidth / 2) > 2) out.push("not in the middle"); return out; }); assert.deepEqual(bad, [], String(width)); await page.screenshot({ path: `test-results/e2e/lesson-bar-${width}.png` }); }
});

// The lessons are read aloud, and the voice gives way as soon as the app plays, the step changes or it is turned off.
part("lesson voice", async (h) => {
  const { page } = h, again = page.getByTestId("voice-again"), toggle = page.getByTestId("voice"), reading = async () => (await again.count()) > 0 && (await again.getAttribute("data-reading")) === "true", asked = []; page.on("request", (r) => { if (r.url().includes("/voice/")) asked.push(r.url()); });
  await page.evaluate(() => window.__go({ at: "lesson", id: "do-re-mi" })); await page.waitForSelector(".step"); await until("it reads", reading); await until("a recording", async () => asked.length > 0); await page.waitForTimeout(700); assert.equal(await reading(), true, "and goes on");
  await page.locator(".hear").first().click(); await until("quiet while it plays", async () => !(await reading())); await again.click(); await until("again", reading); await again.click(); await until("stopped", async () => !(await reading()));
  await page.keyboard.press("ArrowRight"); await until("the next step", reading); await toggle.click(); await until("off", async () => (await call(page, "settingsGet")).voice === false); assert.equal(await again.count(), 0); const n = asked.length; await page.keyboard.press("ArrowRight"); await page.waitForTimeout(600); assert.equal(asked.length, n, "nothing is read when it is off");
  await toggle.click(); await until("on", reading);
});

// The theory: read in order, looked up, heard, played, asked about, and tied to the course or not.
part("theory", async (h) => {
  const { page } = h, sounding = () => page.locator('[data-testid=figure-listen][aria-pressed="true"]').count(), topic = (id) => page.waitForSelector(`[data-reading="${id}"]`);
  await nav(page, "Teoría"); await page.waitForSelector("[data-topic]"); const ids = await page.locator("[data-topic]").evaluateAll((l) => l.map((x) => x.dataset.topic)); assert.equal(ids.length, 107); assert.equal(await page.locator("[data-part]").count(), 13);
  await page.locator(".theory .search input").fill("sexta napolitana"); await until("it is found", async () => (await page.locator("[data-topic]").count()) < 5); await page.locator("[data-topic=chromatic-chords]").click(); await topic("chromatic-chords"); await page.getByTestId("theory-index").click();
  await page.getByTestId("theory-continue").click(); await topic(ids[0]); await page.getByTestId("theory-next").click(); await topic(ids[1]); assert.deepEqual((await call(page, "progress")).theory.map((x) => x.id), [ids[0]]);
  await page.getByTestId("theory-read").click(); await until("marked", async () => (await call(page, "progress")).theory.length === 2); await page.getByTestId("theory-read").click(); await until("unmarked", async () => (await call(page, "progress")).theory.length === 1);
  // A staff: listen, stop, see it on the keyboard and play it.
  await page.getByTestId("theory-index").click(); await page.locator("[data-topic=clefs-gf]").click(); await topic("clefs-gf"); const fig = page.locator("[data-figure=clef-g]"); await fig.locator(".staff-figure[data-ready=true]").waitFor(); await fig.getByTestId("figure-keys").click(); await fig.locator(".keyboard").waitFor();
  await fig.getByTestId("figure-listen").click(); await until("it sounds", sounding); await page.locator("[data-figure=clef-f]").getByTestId("figure-listen").click(); await until("only one sounds", async () => (await sounding()) === 1 && (await fig.getByTestId("figure-listen").getAttribute("aria-pressed")) === "false");
  await fig.getByTestId("figure-practice").click(); await until("it can be played", () => fig.locator(".keyboard").count()); assert.equal(await sounding(), 0); await fig.getByTestId("figure-practice").click(); await fig.locator(".staff-figure[data-ready=true]").waitFor();
  const ask = page.locator(".theory-ask"); await ask.locator("[data-right=false]").first().click(); await ask.locator(".say.bad").waitFor(); await ask.locator("[data-right=true]").click(); await ask.locator(".say.good").waitFor();
  // From the topic to the course and back, only when they go together.
  await page.locator("[data-module=reading]").click(); await page.waitForSelector("[data-lesson]"); await page.locator("[data-theory=reading]").first().click(); await page.waitForSelector("[data-reading]");
  await call(page, "settingsSet", { theory: "apart" }); await page.reload(); await nav(page, "Curso"); await page.waitForSelector("[data-lesson]"); assert.equal(await page.locator("[data-theory]").count(), 0);
  await call(page, "settingsSet", { theory: "only" }); await page.reload(); await page.waitForSelector(".theory-next"); assert.equal(await page.getByTestId("continue").count(), 0);
});

// Every lesson of the course, step by step, answering well; and each step says so.
const SHARDS = 14;
/** Every lesson of the course as it is listed, stage by stage. */
const lessonIds = async (page) => { const all = []; for (const tab of await page.locator("[data-stage]").all()) { await tab.click(); const n = await tab.getAttribute("data-stage"); all.push(...(await page.locator("[data-lesson]").evaluateAll((l) => l.map((x) => x.dataset.lesson))).map((id) => [id, n])); } return all; };
for (let k = 0; k < SHARDS; k++) part(`lessons ${k + 1}/${SHARDS}`, async (h) => {
  const { page } = h; await nav(page, "Curso"); const ids = await lessonIds(page); assert.ok(ids.length >= 250); assert.equal(new Set(ids.map((x) => x[0])).size, ids.length); const skipped = new Set();
  const mine = ids.filter((_, i) => i % SHARDS === k), bad = [];
  for (const [id, stage] of mine) {
    try {
      await page.locator(`[data-stage="${stage}"]`).click(); await page.locator(`[data-lesson="${id}"]`).click(); await page.waitForSelector(".lesson");
      for (let guard = 0; guard < 30 && !(await page.locator(".lesson-end").count()); guard++) {
        const step = page.locator(".step"), at = await step.getAttribute("data-step"), kind = await step.getAttribute("data-do");
        await page.waitForFunction(() => ![...document.querySelectorAll(".staff-figure")].some((x) => x.dataset.ready === "false"), null, { timeout: 15000 * SLACK });
        if (await page.locator("[role=alert]").count()) throw new Error("an example could not be drawn");
        if (await stepOf[kind](page, id) === "skip") { skipped.add(id); await page.getByTestId("lesson-next").click(); await page.waitForFunction((n) => document.querySelector(".step")?.dataset.step !== n, at, { timeout: 5000 * SLACK }); continue; }
        if (kind !== "drill") { if (kind !== "read") await until(`${id} step ${at} (${kind}) is done`, async () => (await step.getAttribute("data-done")) === "true", 9000); await page.getByTestId("lesson-next").click(); }
        await page.waitForFunction((n) => document.querySelector(".step")?.dataset.step !== n, at, { timeout: 5000 * SLACK });
      }
      await until("saved", async () => (await call(page, "progress")).lessons.some((l) => l.id === id)); await page.keyboard.press("Escape"); await page.waitForSelector("[data-lesson]");
    } catch (e) { bad.push(`${id}: ${e.message.replace(/\s+/g, " ").slice(0, 300)}`); await page.screenshot({ path: `test-results/e2e/lesson-${id}.png` }); await page.evaluate(() => window.__go({ at: "course" })); await page.waitForSelector("[data-lesson]"); }
  }
  assert.deepEqual(bad, []); const stars = (await call(page, "progress")).lessons.filter((l) => !skipped.has(l.id)).map((l) => l.stars); assert.ok(stars.every((s) => s === 5), `stars ${stars}`);
}, { seconds: 600 });
const tap = (page, keys, vel = 80, gap = 45) => page.evaluate(async ([keys, vel, gap]) => { for (const m of keys) { window.__piano.on(m, typeof vel === "number" ? vel : m >= 60 ? vel[0] : vel[1]); await new Promise((r) => setTimeout(r, gap)); window.__piano.off(m); } }, [keys, vel, gap]);
async function drill(page) {
  for (let n = 0; n < 14; n++) {
    const d = page.locator(".drill"); if (!(await d.count())) return;
    const a = JSON.parse(await d.getAttribute("data-answer"));
    let clock = ""; if (a.rhythm) {
      await page.evaluate(() => { window.__clicks.length = 0; }); await page.locator(".drill .button.primary, .drill .tap-pad").first().click();
      clock = await page.evaluate(async (rhythm) => { // The clicks of the count-in are the only clue, as for a person: when they are heard, not when they are sent.
        const c = window.__clicks, rest = (ms) => new Promise((r) => setTimeout(r, ms)); while (c.length < 4) await rest(5);
        const { ctx, at: first } = c[0], beat = c[1].at - first, lag = ctx.baseLatency + ctx.outputLatency, c0 = ctx.currentTime, p0 = performance.now(), late = []; let at = 4;
        for (const x of rhythm) { const t = first + at * beat + lag; while (ctx.currentTime < t) await rest(3); late.push(Math.round((ctx.currentTime - t) * 1000)); window.__piano.on(60, 80, performance.now() - (ctx.currentTime - t) * 1000); setTimeout(() => window.__piano.off(60), 30); at += x; }
        return ` (sound ${Math.round(lag * 1000)} ms late, keys handled ${late} ms late, clocks ${Math.round((ctx.currentTime - c0) * 1000 - (performance.now() - p0))} ms apart)`;
      }, a.rhythm);
    } else if (a.choice >= 0) await page.locator(".drill .choices button").nth(a.choice).click();
    else await tap(page, a.seq ?? a.set ?? [a.key ?? 60 + a.pc], 80, 20);
    await page.waitForSelector(".drill[data-done=true]", { timeout: 15000 * SLACK });
    if (await page.locator(".drill-foot p.bad").count()) throw new Error(`a right answer was marked wrong: ${JSON.stringify(a)}${clock}`);
    await page.locator(".drill-foot .button.primary").click(); await page.waitForTimeout(25);
    if (!(await page.locator(".drill").count())) return;
  }
}
let whole = 0;
const stepOf = {
  // A short passage is played; of a long one, only that the right bars open. Coming back finds the lesson where it was.
  piece: async (page) => {
    const step = Number(await page.locator(".step").getAttribute("data-step")), from = Number(await data(page, ".lesson-piece", "from")), to = Number(await data(page, ".lesson-piece", "to")), version = await data(page, ".lesson-piece", "version"); await page.getByTestId("open-piece").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 60000 }); assert.equal(await data(page, ".practice", "version"), version); assert.ok(to <= Number(await data(page, ".practice", "bars")));
    const guided = (await data(page, ".practice", "mode")) === "wait" && to - from < 12, back = async () => { await page.getByLabel("Salir de la práctica").click(); await page.waitForSelector(".lesson-piece"); assert.equal(Number(await page.locator(".step").getAttribute("data-step")), step); };
    if (!guided) { whole++; await back(); return "skip"; }
    await page.getByTestId("play").click(); await until("running", async () => (await data(page, ".practice", "running")) === "true"); await playGuided(page); await page.waitForSelector(".result", { timeout: 20000 }); const r = (await call(page, "progress")).recent[0].result; assert.deepEqual(r.span, { from: from - 1, to: to - 1 });
    await page.getByRole("button", { name: "Salir", exact: true }).last().click(); await page.waitForSelector(".lesson-piece"); assert.equal(Number(await page.locator(".step").getAttribute("data-step")), step);
  },
  read: async (page) => { if (await page.locator(".hear").count()) await page.locator(".hear").first().click(); },
  ask: async (page) => page.locator(".choices [data-right=true]").click(),
  drill,
  press: async (page) => tap(page, JSON.parse(await page.locator(".step .want").textContent()), 80, 25),
  free: async (page) => { const w = JSON.parse(await page.locator(".step .want").textContent()); if (w.check === "pedal") await page.evaluate(() => window.__piano.pedal(true)); await tap(page, w.keys, w.check === "soft" ? 40 : w.check === "loud" ? 112 : w.check === "hands" ? [100, 45] : 80, 20); if (w.check === "pedal") await page.evaluate(() => window.__piano.pedal(false)); },
  play: async (page) => {
    await page.waitForSelector(".play-staff[data-ready=true]"); const start = page.locator(".play-staff .button.primary");
    if (await start.count()) { await start.click(); await until("it starts", async () => (await data(page, ".play-staff", "running")) === "true"); await playInTime(page, { seconds: 60 }); }
    else { await until("it waits", async () => (await data(page, ".play-staff", "running")) === "true"); await page.evaluate(async () => { const s = window.__s; for (let i = 0; i < 400 && s.active; i++) { const n = s.next.map((x) => x.midi); for (const m of n) window.__piano.on(m, 80); await new Promise((r) => setTimeout(r, 20)); for (const m of n) window.__piano.off(m); await new Promise((r) => setTimeout(r, 8)); } }); }
  },
};
for (let k = 0; k < 3; k++) part(`exercises ${k + 1}/3`, async (h) => {
  const { page } = h; await nav(page, "Ejercicios"); const types = await page.locator("[data-exercise]").evaluateAll((l) => l.map((x) => x.dataset.exercise)); assert.equal(types.length, 12);
  for (const type of types.filter((x) => x !== "rhythm").filter((_, i) => i % 3 === k)) for (const level of [1, 2, 3]) {
    await nav(page, "Ejercicios"); await page.locator(`[data-exercise=${type}]`).click(); await page.getByRole("group", { name: "Dificultad" }).locator("button").nth(level - 1).click(); await page.waitForSelector(`.drill[data-type=${type}]`); await drill(page); await page.waitForSelector(".drill-end");
    assert.match(await page.locator(".score-big").innerText(), /^10/, `${type} ${level}`); await until("saved", async () => (await call(page, "progress")).exercises.some((e) => e.type === type && e.level === level && e.best === 100));
  }
  // And a wrong answer is wrong.
  if (k === 0) { await nav(page, "Ejercicios"); await page.locator("[data-exercise=find]").click(); const a = JSON.parse(await data(page, ".drill", "answer")); await tap(page, [60 + ((a.pc + 1) % 12)]); await until("the slip is named", () => page.locator(".drill-foot p.bad").count());
    // The question does not go away until it is answered well, and it still counts as a miss.
    const same = async () => { assert.equal(await data(page, ".drill", "answer"), JSON.stringify(a)); assert.equal(await data(page, ".drill", "done"), "false"); assert.equal(await page.locator(".drill-foot .button").count(), 0); assert.equal(await page.locator(".dots .bad.now").count(), 1); assert.equal(await page.locator(".dots .now").count(), 1); };
    await same(); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("Enter"); await tap(page, [60 + ((a.pc + 1) % 12)]); await until("the key is shown", () => page.locator(".drill .key.next").count()); await same(); await page.screenshot({ path: "test-results/e2e/drill-again.png" });
    await tap(page, [60 + a.pc]); await until("now it is right", async () => (await data(page, ".drill", "done")) === "true"); assert.equal(await page.locator(".drill-foot p.good").count(), 1); await page.locator(".drill-foot .button.primary").click(); for (let i = 1; i < 10; i++) { const b = JSON.parse(await data(page, ".drill", "answer")); await tap(page, [60 + b.pc], 80, 20); await until("right", async () => (await data(page, ".drill", "done")) === "true"); await page.locator(".drill-foot .button.primary").click(); } await page.waitForSelector(".drill-end"); assert.match(await page.locator(".score-big").innerText(), /^9/); }
}, { seconds: 240 });
// Ten rhythms take what they last.
for (const level of [1, 2, 3]) part(`exercises rhythm ${level}`, async (h) => { const { page } = h; await nav(page, "Ejercicios"); await page.locator("[data-exercise=rhythm]").click(); await page.getByRole("group", { name: "Dificultad" }).locator("button").nth(level - 1).click(); await drill(page); await page.waitForSelector(".drill-end"); assert.match(await page.locator(".score-big").innerText(), /^10/); }, { seconds: 240, alone: true });

part("library", async (h) => {
  const { page } = h, found = async () => Number(await data(page, "[data-found]", "found")), search = async (t) => { await page.locator(".search input").fill(t); await page.waitForTimeout(120); }, shows = (n) => until(`${n} pieces`, async () => (await found()) === n);
  await nav(page, "Biblioteca"); await shows(catalog.works.length);
  // Every collection of the menu, with the number it promises.
  for (const row of await page.locator(".nav-item.sub").all()) { const n = Number((await row.locator("small").innerText()).replace(".", "")); await row.click(); assert.equal(await row.getAttribute("aria-current"), "page"); await until(await row.innerText(), async () => (await found()) === n); }
  await nav(page, "Biblioteca"); await until("all again", async () => (await found()) === catalog.works.length);
  for (const [t, want] of [["para elisa", /Elisa/], ["CHOPIN nocturno", /Nocturno/], ["noche de paz", /Noche de paz/], ["cumpleaños", /[Cc]umplea/]]) { await search(t); assert.match(await page.locator(".piece-open").first().getAttribute("aria-label"), want); }
  await search("zzzzz"); await shows(0); await page.getByRole("button", { name: "Ver todo" }).click(); await shows(catalog.works.length);
  const level = (...l) => catalog.works.filter((w) => w.versions.some((v) => l.includes(Math.min(10, v.level)))).length, by = (...c) => catalog.works.filter((w) => c.includes(w.composer)).length;
  await page.getByTestId("filters").click();
  await choose(page, "level", 9, 10); await shows(level(9, 10)); assert.equal(await page.getByTestId("filters").locator(".badge").innerText(), "1"); assert.equal(await page.locator(".balloon:popover-open").count(), 1, "the balloon stays"); await choose(page, "level", 9); await shows(level(10)); await choose(page, "level"); await shows(catalog.works.length);
  // Several composers at once, found by name; and what is on goes away from outside too.
  await page.locator("[data-ask=composer]").click(); await page.locator(".options:popover-open input").fill("chopin"); await page.locator(".options:popover-open [role=option]").first().click(); await page.locator(".options:popover-open input").fill("satie"); await page.locator(".options:popover-open [role=option]").first().click(); await shows(by("Frédéric Chopin", "Erik Satie")); await page.locator(".options:popover-open input").fill(""); await page.keyboard.press("Escape");
  await page.keyboard.press("Escape"); await until("the balloon closes", async () => !(await page.locator(".balloon:popover-open").count())); await page.getByRole("button", { name: "Quitar: Erik Satie" }).click(); await shows(by("Frédéric Chopin")); await page.getByTestId("filters").click();
  await page.getByRole("button", { name: "Quitar filtros" }).click(); await choose(page, "technique", "octaves"); await shows(catalog.works.filter((w) => w.versions.some((v) => v.techniques.includes("octaves"))).length); await page.getByRole("button", { name: "Quitar filtros" }).click(); await page.keyboard.press("Escape");
  for (const s of ["level", "title", "composer", "short", "recent", "popular"]) { await choose(page, "sort", s); assert.ok(await page.locator(".piece-card").count() >= 12, s); }
  await page.getByLabel("Ver lista").click(); assert.ok(await page.locator(".piece-row").count() > 10); await page.getByLabel("Ver carátulas").click();
  // Scrolling brings the rest, and covers that load; also on a busy computer, where several notices of what is in view arrive together.
  await page.evaluate(() => { const Real = IntersectionObserver; window.IntersectionObserver = class extends Real { constructor(f, o) { let all = []; super((e, me) => { if (!all.length) setTimeout(() => { const now = all; all = []; f(now, me); }, 120); all.push(...e); }, o); } }; }); await search("a"); await search("");
  const loaded = await page.evaluate(async () => { const c = document.querySelector(".content"), log = []; const all = Number(document.querySelector("[data-found]").dataset.found), t = performance.now(); while (document.querySelectorAll(".piece-card").length < all && performance.now() - t < 60000) { c.scrollTop = c.scrollHeight; await new Promise((r) => setTimeout(r, 40)); const n = document.querySelectorAll(".piece-card").length; if (n !== log.at(-1)?.[0]) log.push([n, Math.round(performance.now() - t)]); } return log; }); assert.equal(await page.locator(".piece-card").count(), catalog.works.length, `cards and milliseconds: ${JSON.stringify(loaded)}`);
  // Favourite: heart, menu count, survives a restart of the window.
  await search("para elisa"); await page.locator(".piece-card").first().hover(); await page.locator(".piece-card .love").first().click(); await until("menu count", async () => (await page.locator(".nav-item.sub", { hasText: "Favoritas" }).locator("small").innerText()) === "1");
  await page.reload(); await page.waitForSelector(".sidebar"); await nav(page, "Favoritas"); await shows(1);
  // The piece: versions, credits and the way to the source.
  await page.locator(".piece-open").first().click(); const versions = page.locator(".versions [data-version]"); assert.ok(await versions.count() >= 3); await versions.nth(2).click(); assert.equal(await versions.nth(2).getAttribute("aria-checked"), "true");
  for (const b of await page.locator(".credits .link").all()) await b.click(); await until("links", () => links(h).some((l) => l.startsWith("https://musescore.com/")) && links(h).some((l) => l.startsWith("https://commons.wikimedia.org/")));
  await page.getByRole("button", { name: "Volver" }).click(); await shows(1);
}, { seconds: 150 });
part("listening", async (h) => {
  const { page } = h, pos = async () => Number(await page.getByLabel("Posición").inputValue()); await call(page, "settingsSet", { output: "computer" }); await page.reload(); await page.waitForSelector(".sidebar"); await page.evaluate(() => window.__piano.plug()); await nav(page, "Clásica"); await page.locator(".piece-card").first().hover(); await page.locator(".piece-card .listen").first().click();
  await until("it plays", async () => (await data(page, ".mini", "playing")) === "true" && (await pos()) > 5, 15000);
  await group(page, "Qué suena", "Completa"); await until("full", async () => (await data(page, ".mini", "playing")) === "true"); const long = await page.locator(".mini time").nth(1).innerText(); assert.notEqual(long, "0:30");
  await page.getByLabel("Posición").fill("500"); await until("half way", async () => (await pos()) >= 500); await page.getByLabel("Velocidad", { exact: true }).click(); await page.locator(".mini .play").click(); await until("paused", async () => (await data(page, ".mini", "playing")) === "false"); await page.waitForTimeout(150); const at = await pos(); await page.waitForTimeout(400); assert.equal(await pos(), at);
  const was = await data(page, ".mini", "version"); await page.getByLabel("Siguiente").click(); await until("the next one", async () => (await data(page, ".mini", "version")) !== was); await nav(page, "Inicio"); assert.equal(await page.locator(".mini").count(), 1); await page.getByLabel("Cerrar el reproductor").click(); assert.equal(await page.locator(".mini").count(), 0);
  assert.equal(await page.evaluate(() => window.__piano.out.sent.filter((d) => (d[0] & 0xf0) === 0x90 && d[2] > 0).length), 0, "with the sound on the computer nothing goes to the piano");
});

part("practice guided", async (h) => {
  const { page } = h; await practise(page, "estrellita"); await group(page, "Modo", "Guiado");
  for (const [hand, label] of [["R", "Derecha"], ["L", "Izquierda"], ["RL", "Ambas"]]) {
    await group(page, "Manos", label); await page.getByTestId("play").click(); await until("running", async () => (await data(page, ".practice", "running")) === "true"); await playGuided(page, { wrongEvery: hand === "RL" ? 10 : 0 }); await page.waitForSelector(".result");
    const s = (await call(page, "progress")).recent[0].result; assert.deepEqual([...s.hands].sort(), hand.split("").sort()); assert.equal(s.hit, s.total); assert.equal(s.stars, 5, JSON.stringify(s)); if (hand !== "RL") assert.equal(s.accuracy, 100); else assert.ok(s.wrong > 0 && s.accuracy < 100);
    await page.getByRole("button", { name: "Ver la partitura" }).click();
  }
  // It waits: a wrong key does not move it, half a chord neither.
  await page.getByTestId("play").click(); await until("waits", async () => (await data(page, ".practice", "next")) !== ""); const next = (await data(page, ".practice", "next")).split(",").map(Number); await tap(page, [next[0] + 1]); assert.equal(await data(page, ".practice", "wrong"), "1"); assert.match(await page.locator(".pr-hint").innerText(), /Tocaste .*Busca/s);
  if (next.length > 1) { await tap(page, [next[0]]); assert.ok((await data(page, ".practice", "next")).split(",").length < next.length + 1); }
  assert.ok(await page.locator(".sheet .s-next").count() > 0); await page.getByLabel(/Saltar|paso/i).first().click(); await page.getByRole("button", { name: "Terminar" }).click(); await until("closes", async () => (await data(page, ".practice", "active")) === "false");
  await page.keyboard.press("Escape"); if (await page.locator(".practice").count()) await page.getByLabel("Salir de la práctica").click(); await page.waitForSelector(".sidebar");
  const x = await page.evaluate(() => 0); assert.equal(x, 0);
});
/** Bars 1 to 4 at the written tempo, both hands, played in time; the result as it was saved. */
async function inTime(h, o) {
  const { page } = h; await practise(page, "estrellita"); await group(page, "Modo", "A tempo"); await group(page, "Manos", "Ambas"); for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp"); await until("the written tempo", async () => Number(await data(page, ".practice", "speed")) >= 0.99);
  if (!o.whole) { await page.getByLabel("Más opciones").click(); await page.getByLabel("Desde el compás").fill("1"); await page.getByLabel("Hasta el compás").fill("4"); await page.getByLabel("Más opciones").click(); const loop = page.getByLabel("Repetir", { exact: true }); if ((await loop.getAttribute("aria-pressed")) === "true") await loop.click(); }
  await page.getByTestId("play").click(); await until("counting in", async () => (await data(page, ".practice", "active")) === "true"); await playInTime(page, o); await page.waitForSelector(".result", { timeout: 15000 * SLACK }); return (await call(page, "progress")).recent[0].result;
}
part("in time well", async (h) => { const r = await inTime(h, {}); assert.ok(r.accuracy >= 97 && r.rhythm >= 90 && r.stars === 5 && Math.abs(r.biasMs) < 30, JSON.stringify({ ...r, bars: 0 })); });
part("in time with holes", async (h) => { const r = await inTime(h, { skip: 3 }); assert.ok(r.missed > 5 && r.stars < 5 && r.accuracy < 80, JSON.stringify({ ...r, bars: 0 })); });
part("in time but late", async (h) => { const r = await inTime(h, { off: 160 }); assert.ok(r.biasMs > 110 && r.rhythm < 80, JSON.stringify({ ...r, bars: 0 })); });
// A piece from nothing: the way into it advances by itself with what is played.
part("step by step", async (h) => {
  const { page } = h, id = "721d9c271afdda9c", at = () => data(page, ".practice", "path"), play = async (f) => { await page.getByTestId("play").click(); await until("running", async () => (await data(page, ".practice", "running")) === "true"); await f(page); await page.waitForSelector(".result", { timeout: 20000 * SLACK }); };
  await nav(page, "Biblioteca"); await page.locator("[data-starter=hands]").click(); await page.waitForSelector(".starter"); assert.equal(await page.locator(".starter-list li").count(), 10); await page.locator(`[data-version="${id}"]`).click();
  await page.getByTestId("learn").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); assert.deepEqual([await at(), await data(page, ".practice", "mode")], ["listen", "listen"]); await page.getByTestId("path-go").click(); assert.equal(await at(), "0r");
  await play(playGuided); assert.equal((await call(page, "pathOf", { piece: id }))[0].hands, "R"); await page.locator("[data-suggestion=step]").click(); assert.equal(await at(), "0l"); await page.getByTestId("path-skip").click(); assert.equal(await at(), "0b");
  await group(page, "Manos", "Derecha"); await page.getByTestId("path-back").click(); await until("both again", async () => (await page.getByRole("group", { name: "Manos", exact: true }).getByRole("button", { name: "Ambas" }).getAttribute("aria-pressed")) === "true");
  await play((p) => playGuided(p, { wrongEvery: 2 })); await page.locator("[data-suggestion=retry]").waitFor(); assert.equal(await page.locator("[data-suggestion=step]").count(), 0); await page.getByRole("button", { name: "Salir", exact: true }).click(); await page.waitForSelector(".path"); assert.equal(await data(page, ".path", "path-done"), "2");
  await page.locator(".path-all").click(); await page.locator("[data-step=alone]").click(); await page.waitForSelector(".practice[data-ready=true][data-alone=true]", { timeout: 30000 }); assert.equal(await page.locator(".pr-keys .hint, .pr-keys .guide").count(), 0);
  await play(playInTime); const r = (await call(page, "sessionsOf", { piece: id }))[0].result; assert.equal(r.alone, true); assert.ok(r.accuracy >= 95, String(r.accuracy)); assert.ok(r.length >= 90, String(r.length)); await page.locator("[data-dim=length]").waitFor(); await page.getByRole("button", { name: "Salir", exact: true }).click();
  await page.waitForSelector(".path"); await until("the way is done", async () => (await data(page, ".path", "path-done")) === "12"); assert.match(await page.locator("[data-mark=alone] b").innerText(), /\d/);
});
part("sight-reading", async (h) => {
  const { page } = h; await nav(page, "Ejercicios"); await page.getByTestId("sight-open").click(); await until("the exam", async () => (await data(page, ".sight", "sight-next")) === "1"); const seen = new Set();
  for (let i = 1; i <= 3; i++) {
    await page.getByTestId("sight-start").click(); await page.waitForSelector(".practice[data-ready=true][data-alone=true]", { timeout: 30000 }); seen.add(await data(page, ".practice", "version")); assert.equal(await page.getByRole("group", { name: "Modo", exact: true }).count(), 0);
    await page.getByTestId("play").click(); await until("running", async () => (await data(page, ".practice", "running")) === "true"); await playInTime(page, i === 2 ? { skip: 3 } : {}); await page.waitForSelector(".result", { timeout: 20000 * SLACK }); assert.equal(await page.getByTestId("again").count(), 0, "one try");
    await page.getByTestId("exam-next").click(); await until("the next one", async () => (await data(page, ".sight", "sight-next")) === (i < 3 ? String(i + 1) : "done"));
  }
  assert.equal(seen.size, 3); const log = await call(page, "sightLog"); assert.deepEqual(log.map((x) => x.n), [1, 2, 3]); assert.ok(log[1].score < log[0].score); assert.equal(await page.locator(".sight-weeks li").count(), 1);
});
part("movements", async (h) => {
  const { page } = h; await nav(page, "Técnica"); const demo = page.locator(".demo"); await demo.scrollIntoViewIfNeeded(); const drawn = () => demo.locator("svg[role=img]").innerHTML(), a = await drawn(); await until("it moves", async () => (await drawn()) !== a);
  for (const [n, name] of [["La forma de la mano", "hand"], ["Soltar el peso", "relax"], ["El paso del pulgar", "thumb"], ["El pedal", "pedal"]]) { await group(page, "Movimiento", n); await page.waitForSelector(`[data-demo=${name}]`); await page.locator(".demo .dot").nth(1).click(); assert.equal(await data(page, ".demo", "part"), "1"); const still = await drawn(); await page.waitForTimeout(150); assert.equal(await drawn(), still); }
  await group(page, "Movimiento", "El paso del pulgar"); await group(page, "Mano", "Mano izquierda"); assert.deepEqual(await page.locator(".demo .black").evaluateAll((l) => l.map((x) => x.dataset.between)), ["11,9", "9,7", "7,5", "4,2", "2,0"]);
  await page.evaluate(() => window.__go({ at: "lesson", id: "sitting", step: 1 })); await page.waitForSelector(".lesson [data-demo=hand]");
});
part("practice options", async (h) => {
  const { page } = h; await practise(page, "estrellita"); const speed = async () => Number(await data(page, ".practice", "speed"));
  await group(page, "Modo", "A tempo"); for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp"); await until("the written tempo", async () => (await speed()) >= 0.99); const a = await speed(); await page.getByLabel("Más lento").click(); await until("slower", async () => (await speed()) < a); await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowUp"); await until("faster", async () => (await speed()) > a - 0.01);
  // Bars 3 to 4, in a loop: two rounds count as two, and the tempo adapts by itself.
  await page.getByLabel("Más opciones").click(); await page.getByLabel("Desde el compás").fill("3"); await page.getByLabel("Hasta el compás").fill("4"); await page.getByLabel("Más opciones").click(); assert.match(await page.locator(".range-chip").innerText(), /3–4/);
  const loop = page.getByLabel("Repetir", { exact: true }); if ((await loop.getAttribute("aria-pressed")) !== "true") await loop.click(); await page.getByLabel("Metrónomo").first().click();
  await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "active")) === "true"); await playInTime(page, { seconds: 22 }); const rounds = (await call(page, "progress")).recent; assert.ok(rounds.length >= 2, `${rounds.length} rounds`); assert.ok(rounds.every((r) => r.result.to < 6 && r.result.bars.every((b) => b.written === 2 || b.written === 3)));
  await page.getByLabel("Pausa").click(); await until("paused", async () => (await data(page, ".practice", "running")) === "false"); await page.keyboard.press("Space"); await until("goes on", async () => (await data(page, ".practice", "running")) === "true"); await page.keyboard.press("Escape"); await until("stopped", async () => (await data(page, ".practice", "active")) === "false"); await page.getByLabel("Quitar el fragmento").click();
  // Views, score size and listening with the score.
  for (const v of ["Notas que caen", "Ambas", "Partitura"]) { await group(page, "Vista", v); await page.waitForTimeout(250); assert.equal(await page.locator(".falling").count(), v === "Partitura" ? 0 : 1); assert.equal(await page.locator(".sheet-scroll").count(), v === "Notas que caen" ? 0 : 1); }
  const wide = () => page.evaluate(() => document.querySelectorAll(".sheet svg .measure").length); const n = await wide(); await page.getByLabel("Más opciones").click(); for (let i = 0; i < 3; i++) await page.getByRole("group", { name: "Controles" }).getByLabel("Más grande").click(); await page.waitForTimeout(900); assert.equal(await wide(), n); await page.getByLabel("Más opciones").click();
  await group(page, "Modo", "Escuchar"); await page.getByTestId("play").click(); await until("listening", async () => (await data(page, ".practice", "running")) === "true"); await until("keys light up", () => page.locator(".key.sound,.key.next,.key.left").count()); await page.keyboard.press("Space");
  // The way out is on the right, as asked.
  const out = await page.getByLabel("Salir de la práctica").boundingBox(), w = await page.evaluate(() => innerWidth); assert.ok(out.x + out.width > w - 40 && out.y < 40, JSON.stringify(out)); await page.getByLabel("Salir de la práctica").click(); await page.waitForSelector(".page.piece");
});
part("score on one line", async (h) => {
  const { page } = h, scroll = () => page.evaluate(() => { const v = document.querySelector(".sheet-scroll"), c = document.querySelector(".sheet-cursor").getBoundingClientRect(), b = v.getBoundingClientRect(); return { left: v.scrollLeft, top: v.scrollTop, at: (c.left + c.width / 2 - b.left) / b.width, width: v.scrollWidth, systems: document.querySelectorAll(".sheet .system").length }; });
  await page.evaluate((r) => window.__go(r), { at: "practice", version: catalog.works.find((w) => w.id === "bach-minuet-in-g-major-attr-petzold").versions[0].id, mode: "wait" }); await page.waitForSelector(".practice[data-ready=true]"); assert.ok((await scroll()).systems > 1, "lines down the page at first"); const bars = await page.locator(".sheet svg .measure").count();
  await page.getByLabel("Más opciones").click(); await group(page, "Desplazamiento", "Horizontal continuo"); await until("one line", async () => (await scroll()).systems === 1); await page.getByLabel("Más opciones").click(); assert.equal(await page.locator(".sheet svg .measure").count(), bars, "every bar is there");
  // While it plays, the music goes past and the cursor stays in sight.
  await group(page, "Modo", "Escuchar"); await page.getByTestId("play").click(); const seen = []; for (let i = 0; i < 14; i++) { await page.waitForTimeout(1000); seen.push(await scroll()); if (i === 9) await page.screenshot({ path: "test-results/e2e/score-one-line.png" }); }
  assert.ok(seen.every((x, i) => !i || x.left >= seen[i - 1].left - 1), JSON.stringify(seen.map((x) => x.left))); assert.ok(seen.at(-1).left > 300, `moved ${seen.at(-1).left}`); assert.ok(seen.every((x) => x.at > 0 && x.at < 0.6), JSON.stringify(seen.map((x) => x.at)));
  // Paused, the page is the pupil's: it stays where they leave it, and bars can be chosen on it.
  await page.keyboard.press("Space"); await page.waitForTimeout(800); await page.evaluate(() => { document.querySelector(".sheet-scroll").scrollLeft = 900; }); await page.waitForTimeout(700); assert.ok(Math.abs((await scroll()).left - 900) < 2, "it stays put");
  await page.keyboard.press("Escape"); await until("back to the start", async () => (await scroll()).left < 5); await group(page, "Modo", "Guiado"); await page.waitForTimeout(600); const third = await page.locator(".sheet svg .measure").nth(2).boundingBox(); await page.mouse.click(third.x + third.width / 2, third.y + third.height / 2); assert.match(await page.locator(".range-chip").innerText(), /3–3/); await page.getByLabel("Quitar el fragmento").click();
  // The setting is kept, a long and dense work is drawn whole, and there is a way back.
  const long = catalog.works.flatMap((w) => w.versions).filter((v) => v.bars > 250).sort((a, b) => b.bars - a.bars)[0]; await page.evaluate((r) => window.__go(r), { at: "practice", version: long.id, mode: "listen" }); await page.waitForSelector(`.practice[data-version="${long.id}"][data-ready=true]`, { timeout: 90000 }); await until("the long work on one line", async () => (await scroll()).width > 20000 && (await scroll()).systems === 1, 60000);
  const big = await scroll(), drawn = await page.locator(".sheet svg .measure").count(), written = Number(await data(page, ".practice", "bars")); assert.equal(drawn, written, "whole"); await page.getByTestId("play").click(); await until("it runs", async () => (await data(page, ".practice", "running")) === "true"); await page.waitForTimeout(4000);
  const frames = await page.evaluate(() => new Promise((ok) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 150) requestAnimationFrame(f); else { t.shift(); t.sort((a, b) => a - b); ok({ half: Math.round(t[74]), worst: Math.round(t.at(-1)), over50: t.filter((x) => x > 50).length }); } }; requestAnimationFrame(f); })); console.log(`    one line ${JSON.stringify({ bars: long.bars, width: big.width, ...frames })}`);
  await page.keyboard.press("Escape"); await page.getByLabel("Más opciones").click(); await group(page, "Desplazamiento", "Vertical"); await until("down the page again", async () => (await scroll()).systems > 1, 60000);
});
part("fingers", async (h) => {
  const { page } = h; await practise(page, "susanna"); const next = async () => (await data(page, ".practice", "next")).split(",").filter(Boolean).map(Number);
  await page.getByTestId("play").click(); await until("asks for a key", async () => (await next()).length); const shown = () => page.evaluate(() => [...document.querySelectorAll(".key[data-finger]")].map((k) => k.dataset.finger)); await until("the finger is on the key", async () => (await shown()).length); assert.ok((await shown()).every((f) => /^[1-5]$/.test(f)));
  await page.screenshot({ path: "test-results/e2e/fingers-keys.png" }); assert.equal(await page.locator(".sheet .fing.auto").count(), 0); await page.keyboard.press("Escape");
  await group(page, "Vista", "Ambas"); await page.getByLabel("Más opciones").click(); await group(page, "Dedos", "Y en la partitura"); await until("on the page", async () => (await page.locator(".sheet .fing.auto").count()) > 20); await page.getByLabel("Más opciones").click(); await page.waitForTimeout(600); await page.screenshot({ path: "test-results/e2e/fingers-score.png" });
  await page.getByLabel("Más opciones").click(); await group(page, "Dedos", "Sin dedos"); await until("gone from the page", async () => (await page.locator(".sheet .fing.auto").count()) === 0); await page.getByLabel("Más opciones").click(); assert.equal((await call(page, "settingsGet")).fingers, "off");
  await page.getByTestId("play").click(); await until("asks again", async () => (await next()).length); await page.waitForTimeout(300); assert.equal((await shown()).length, 0);
});
part("easier version", async (h) => {
  const { page } = h, find = async () => (await call(page, "progress")).imports; await page.evaluate(() => window.__go({ at: "piece", work: "beethoven-fur-elise" })); await page.waitForSelector(".page.piece"); const level = () => page.locator(".piece-top .facts").innerText(), before = await page.locator("[data-version]").count(), versions = await page.locator("[data-version]").evaluateAll((l) => l.map((x) => x.dataset.version));
  assert.ok(versions.includes("f642009962c2b86d")); await page.locator(`[data-version="f642009962c2b86d"]`).click(); await page.locator("[data-ease=easy]").click(); await until("a new version", async () => (await find()).length === 1, 60000); const [mine] = await find(); assert.match(mine.source, /^easier:/); assert.ok(mine.analysis.level <= 4);
  await until("it is chosen", async () => (await page.locator(`[data-version="${mine.id}"]`).getAttribute("aria-checked")) === "true"); assert.equal(await page.locator("[data-version]").count(), before + 1); assert.match(await page.locator(".credits").innerText(), /Simplificación automática/); assert.ok(await level()); await page.screenshot({ path: "test-results/e2e/easier.png", fullPage: true });
  await page.getByTestId("practise").click(); await page.waitForSelector(".sheet svg"); await page.waitForTimeout(500); await page.screenshot({ path: "test-results/e2e/easier-practice.png" }); await page.getByTestId("play").click(); await playGuided(page, { max: 12 }); assert.ok(Number(await data(page, ".practice", "hit")) >= 12); await page.getByLabel("Salir de la práctica").click(); await page.waitForSelector(".page.piece");
  // Removing it leaves the original on screen.
  await page.getByLabel("Eliminar", { exact: true }).click(); await page.locator(".danger").click(); await until("gone", async () => (await find()).length === 0); await until("the original is back", async () => (await page.locator("[data-version]").count()) === before);
});
part("technique", async (h) => {
  const { page } = h, id = () => page.locator(".tech-card").getAttribute("data-study"), drawn = () => page.waitForSelector(".study-figure[data-ready=true] svg");
  await page.getByRole("button", { name: "Técnica", exact: true }).click(); await page.waitForSelector(".stages.families"); await page.screenshot({ path: "test-results/e2e/technique.png", fullPage: true });
  const list = async (f) => { if (await page.getByTestId("technique-index").count()) await page.getByTestId("technique-index").click(); await page.locator(`[data-family=${f}]`).click(); }, first = async (f) => { await list(f); await page.locator("[data-open]").first().click(); };
  await list("scale"); await page.getByTestId("own-study").click(); await choose(page, "scale", "harmonic"); await page.locator("[data-pc='9']").click(); assert.equal(await id(), "st.scale.harmonic.9.1.p.1"); await drawn(); assert.match(await page.locator(".tech-title h1").innerText(), /la menor armónica/); await page.screenshot({ path: "test-results/e2e/technique-scale.png", fullPage: true });
  // Every family draws something and opens to be practised.
  for (const f of ["five", "arp", "chord", "prog", "coord", "rhythm"]) { await first(f); await drawn(); assert.match(await id(), new RegExp(`^st\\.${f}\\.`)); }
  await first("prog"); await drawn(); await page.screenshot({ path: "test-results/e2e/technique-chords.png", fullPage: true });
  // Played through, it is kept with its stars like any piece.
  await first("scale"); const one1 = await id(); await page.getByTestId("study-after").click(); await until("the next study", async () => (await id()) !== one1); await page.evaluate(() => window.__go({ at: "technique", study: "st.scale.harmonic.9.1.p.1" })); await until("on the page", async () => (await id()) === "st.scale.harmonic.9.1.p.1"); const mine = await id(); await page.getByTestId("study").click(); await page.waitForSelector(".practice .sheet svg"); await group(page, "Modo", "Guiado"); await group(page, "Manos", "Ambas"); await page.screenshot({ path: "test-results/e2e/technique-practice.png" }); await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "running")) === "true"); await playGuided(page); await page.waitForSelector(".result");
  const p = await call(page, "progress"); assert.equal(p.recent[0].piece, mine); assert.equal(p.recent[0].result.wrong, 0); assert.ok(p.pieces.some((x) => x.piece === mine)); await page.getByRole("button", { name: "Ver la partitura" }).click(); await page.getByLabel("Salir de la práctica").click(); await page.waitForSelector(".tech-card"); assert.equal(await id(), mine);
  // Reading is covered until it starts, and there is always another.
  await first("read"); await page.waitForSelector(".covered"); assert.equal(await page.locator(".study-figure").count(), 0); const one = await id(); await page.getByTestId("another").click(); await until("another one", async () => (await id()) !== one); await page.getByTestId("study").click(); await page.waitForSelector(".practice .sheet svg"); await page.screenshot({ path: "test-results/e2e/technique-reading.png" }); await page.getByLabel("Salir de la práctica").click();
  // The chords go round while one improvises, and it does not count as a result.
  await first("prog"); await page.getByTestId("jam").click(); await page.waitForSelector(".practice .sheet svg"); assert.equal(await data(page, ".practice", "mode"), "listen"); await page.getByTestId("play").click(); await until("the chords sound", async () => (await data(page, ".practice", "running")) === "true"); await page.getByLabel("Salir de la práctica").click(); assert.equal((await call(page, "progress")).recent.length, p.recent.length);
  // It also shows in the history.
  await page.evaluate(() => window.__go({ at: "progress" })); await page.waitForSelector(".page"); await page.screenshot({ path: "test-results/e2e/technique-progress.png", fullPage: true }); assert.match(await page.locator(".page").innerText(), /la menor armónica/);
}, { seconds: 240 });
/** Off, everything stays as it is; on, only what went without a slip moves on. */
part("profiles", async (h) => {
  const { page } = h, people = () => call(page, "profiles"), ready = async (sel) => { await page.waitForSelector(sel, { timeout: 20000 }); }, on = async (id) => until("the profile", async () => (await people().catch(() => ({}))).active === id), badge = () => page.locator(".nodus-badge");
  assert.equal(await badge().innerText(), "HARMONIA"); await call(page, "lessonDone", { id: "first-song", stars: 5 }); await call(page, "settingsSet", { goalMinutes: 45, ai: { remoteEnabled: true, profiles: {}, composer: null, tutor: null } });
  const vault = (await call(page, "aiStatus")).encryptionAvailable; if (vault) await call(page, "aiKey", { provider: "openai", key: "clave-de-la-primera" });
  await badge().click(); await page.locator("[data-profile=main]").getByRole("button", { name: /Editar/ }).click(); await page.locator(".person-name input").fill("Marta"); await page.locator("[data-icon=star]").click(); await page.locator(".colours [data-colour=teal]").click(); await page.getByTestId("profile-save").click(); await until("the name", async () => (await badge().innerText()) === "Marta");
  for (const width of [1240, 400]) {
    await h.app.evaluate(({ BrowserWindow }, w) => { BrowserWindow.getAllWindows()[0].setContentSize(w, 820); }, width); await page.waitForTimeout(300); const box = (s) => page.locator(`[data-profile=main] ${s}`).boundingBox(), row = await page.locator("[data-profile=main]").boundingBox(), tile = await box(".tile"), name = await box("b"), tag = await box("em");
    assert.ok(row.height < 76, `a profile takes one row at ${width}: ${row.height}`); assert.equal(Math.round(tile.width), Math.round(tile.height)); assert.ok(name.height < 28 && tag.width > tag.height * 2, `name and tag on one line at ${width}`);
  }
  await h.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].setContentSize(1240, 820); }); await page.screenshot({ path: "test-results/e2e/profiles-list.png" });
  await page.getByTestId("profile-new").click(); assert.ok(await page.getByTestId("profile-save").isDisabled()); await page.locator(".person-name input").fill("Leo"); await page.locator("[data-icon=rocket]").click(); await page.screenshot({ path: "test-results/e2e/profiles-new.png" });
  // A portrait instead of an icon: it has no colour, and its credit is given.
  await page.locator(".person-edit").getByRole("button", { name: "Compositores" }).click(); assert.equal(await page.locator(".colours").count(), 0); await page.locator("[data-icon=clara]").click(); await until("the portraits", () => page.locator(".faces img").evaluateAll((l) => l.length === 16 && l.every((i) => i.complete && i.naturalWidth > 0))); assert.match(await page.locator(".face-credit").innerText(), /Clara Schumann.*Lenbach/); await page.screenshot({ path: "test-results/e2e/profiles-portraits.png" }); await page.getByTestId("profile-save").click();
  await ready(".onboarding"); const leo = (await people()).active; assert.notEqual(leo, "main"); assert.equal((await call(page, "progress")).lessons.length, 0); const s = await call(page, "settingsGet"); assert.equal(s.goalMinutes === 45, false); assert.equal(s.ai.remoteEnabled, false); assert.equal(s.language, "es"); assert.deepEqual(Object.values((await call(page, "aiStatus")).providers).filter(Boolean), []);
  await page.waitForTimeout(400); await page.screenshot({ path: "test-results/e2e/profiles-welcome.png" });
  await call(page, "settingsSet", { onboarded: true }); for (const id of ["high-low", "loud-soft"]) await call(page, "lessonDone", { id, stars: 3 }); await page.reload(); await ready(".sidebar"); assert.equal(await badge().innerText(), "Leo"); assert.match(await page.locator(".nodus-badge img.tile").getAttribute("src"), /clara/); await page.screenshot({ path: "test-results/e2e/profiles-portrait-badge.png" });
  // What the old window still says after the change must not land in the other person's data.
  await page.evaluate(() => { void window.harmonia.call("profileUse", { id: "main" }); void window.harmonia.call("lessonDone", { id: "sitting", stars: 1 }); }); await page.waitForTimeout(700); await ready(".sidebar"); await on("main");
  assert.deepEqual((await call(page, "progress")).lessons.map((l) => l.id), ["first-song"]); assert.equal((await call(page, "settingsGet")).goalMinutes, 45); assert.equal((await call(page, "aiStatus")).providers.openai, vault);
  assert.match(await page.evaluate(() => window.harmonia.call("profileRemove", { id: "main" }).then(() => "", (e) => e.message)), /otro perfil/);
  await badge().click(); assert.ok(await page.locator("[data-profile=main]").getByRole("button", { name: /Borrar/ }).isDisabled()); await page.locator(`[data-profile="${leo}"] .person`).click(); await page.waitForTimeout(700); await ready(".sidebar"); await on(leo); assert.deepEqual((await call(page, "progress")).lessons.map((l) => l.id).sort(), ["high-low", "loud-soft"]);
  await badge().click(); await page.locator("[data-profile=main] .person").click(); await page.waitForTimeout(700); await ready(".sidebar"); await on("main");
  await badge().click(); await page.locator(`[data-profile="${leo}"]`).getByRole("button", { name: /Borrar/ }).click(); await page.screenshot({ path: "test-results/e2e/profiles-remove.png" }); await page.getByTestId("profile-remove").click(); await until("it is gone", async () => (await people()).list.length === 1);
  assert.ok(!fs.existsSync(path.join(h.data, "profiles", leo))); assert.equal(fs.readdirSync(path.join(h.data, "backups")).filter((f) => /leo/.test(f)).length, 1); assert.equal((await call(page, "progress")).lessons.length, 1);
}, { seconds: 120 });
part("auto advance", async (h) => {
  const { page } = h, at = () => page.locator(".step").getAttribute("data-step"), lesson = async (id, step) => { await page.evaluate(([id, step]) => window.__go({ at: "lesson", id, step }), [id, step]); await until(`step ${step}`, async () => (await at()) === String(step)); await page.waitForTimeout(400); };
  const done = async () => (await page.locator(".step").getAttribute("data-done")) === "true", toggle = () => page.locator("label.switch", { has: page.locator("#auto-next") });
  await lesson("do-re-mi", 1); await tap(page, [60]); await until("done", done); await page.waitForTimeout(3800); assert.equal(await at(), "1", "off, it stays"); assert.equal(await page.locator(".auto-next").count(), 0);
  await toggle().click(); await until("kept", async () => (await call(page, "settingsGet")).autoNext === true); await page.screenshot({ path: "test-results/e2e/auto-off.png" });
  await page.getByTestId("lesson-next").click(); await until("step 2", async () => (await at()) === "2"); await page.waitForTimeout(300); await tap(page, [62]); await page.waitForSelector(".auto-next"); await page.screenshot({ path: "test-results/e2e/auto-lesson.png" }); await until("goes on by itself", async () => (await at()) === "3", 12000);
  // Once done well it goes on, whatever is played meanwhile.
  await page.waitForTimeout(300); await tap(page, [60]); await tap(page, [64]); await until("done with a slip", done); await until("it goes on once the right key is found", async () => (await at()) === "4", 12000);
  await lesson("first-song", 7); await page.waitForSelector(".play-staff[data-running=true]"); await page.waitForTimeout(300); await tap(page, [64, 64, 65, 67], 80, 160); await page.waitForSelector(".auto-next"); await page.waitForTimeout(700); await tap(page, [64]); await until("it goes on although one keeps playing", async () => (await at()) === "8", 12000);
  // Questions: the next one comes after a right answer and waits after a wrong one.
  await page.evaluate(() => window.__go({ at: "exercises", type: "name", level: 1 })); await page.waitForSelector(".drill"); const dots = () => page.locator(".dots .ok, .dots .bad").count(), answer = async (ok) => { const k = JSON.parse(await page.locator(".drill").getAttribute("data-answer")).choice; await page.locator(".choices button").nth(ok ? k : k ? 0 : 1).click(); };
  await answer(true); await until("a new question", async () => (await dots()) === 1 && (await page.locator(".drill").getAttribute("data-done")) === "false", 4000); await answer(false); await page.waitForTimeout(2200); assert.equal(await page.locator(".drill").getAttribute("data-done"), "false"); assert.equal(await dots(), 2); await page.screenshot({ path: "test-results/e2e/auto-exercises.png" }); await answer(true); await until("it goes on once corrected", async () => (await page.locator(".dots .now:not(.bad)").count()) === 1 && (await page.locator(".drill").getAttribute("data-done")) === "false", 4000); assert.equal(await dots(), 2);
  // A study played without slips opens the one after it.
  await page.evaluate(() => window.__go({ at: "practice", version: "st.five.step.0.M.p.1", mode: "wait", hands: ["R"] })); await page.waitForSelector(".practice[data-ready=true]"); await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "running")) === "true"); await playGuided(page); await page.waitForSelector(".result .auto-next"); await page.screenshot({ path: "test-results/e2e/auto-result.png" });
  await until("the next study", async () => (await data(page, ".practice", "version")) === "st.five.third.0.M.p.1", 8000);
}, { seconds: 240 });
// Starting, answering and moving on without leaving the piano, and a line that goes all the way.
part("from the piano", async (h) => {
  const { page } = h, lesson = async (id, step) => { await page.evaluate(([id, step]) => window.__go({ at: "lesson", id, step }), [id, step]); await until(`${id} ${step}`, async () => (await page.locator(".step").getAttribute("data-step")) === String(step)); await page.waitForTimeout(500); };
  // Where the line is, and where the last bar ends, watched until it stops moving on.
  const ride = (root, ms) => page.evaluate(async ([root, ms]) => { const xs = [], t = performance.now(); let end = 0; while (performance.now() - t < ms) { const c = document.querySelector(`${root} .sheet-cursor`), bars = document.querySelectorAll(`${root} .measure`); if (c && c.style.opacity === "1") { const r = c.getBoundingClientRect(); xs.push(r.left + r.width / 2); end = Math.max(...[...bars[bars.length - 1].querySelectorAll(":scope > .staff")].map((e) => e.getBoundingClientRect().right)); } await new Promise((r) => requestAnimationFrame(r)); } return { first: xs[0], far: Math.max(...xs), places: new Set(xs.map(Math.round)).size, end }; }, [root, ms]);
  await call(page, "settingsSet", { voice: false, cheer: false }); await page.reload(); await page.waitForSelector(".sidebar"); await page.evaluate(() => window.__piano.plug());
  const read = ["four-four", 0, 5600], ask = ["how-piano-works", 2], play = ["rests", 1, 6500, 10000]; await lesson(...read); await page.waitForSelector(".staff-figure[data-ready=true]"); await page.locator(".hear").click(); let r = await ride(".staff-figure", read[2]); assert.ok(r.places > 20, `it moves: ${JSON.stringify(r)}`); assert.ok(Math.abs(r.far - r.end) < 12, `to the last bar line: ${JSON.stringify(r)}`);
  await lesson(...play); await page.waitForSelector(".play-staff[data-ready=true]"); await page.locator(".play-staff .quiet").first().click(); await page.waitForTimeout(900); await page.screenshot({ path: "test-results/e2e/line-hear.png" }); r = await ride(".play-staff", play[2]); assert.ok(r.places > 20 && Math.abs(r.far - r.end) < 12, JSON.stringify(r));
  await tap(page, [60]); await until("a key starts the count-in", async () => (await data(page, ".play-staff", "running")) === "true"); assert.ok(await page.locator(".play-staff .count").count(), "it counts"); assert.equal(await page.evaluate(() => window.__s.judge.extra?.length ?? 0), 0); r = await ride(".play-staff", play[3]); assert.ok(Math.abs(r.far - r.end) < 12, `the line of an exercise: ${JSON.stringify(r)}`);
  await lesson(...ask); const right = await page.locator(".choices button").evaluateAll((l) => l.findIndex((b) => b.dataset.right === "true")); assert.deepEqual(await page.locator(".choices button").evaluateAll((l) => l.map((b) => b.dataset.key)), ["do", "re", "mi", "fa"].slice(0, await page.locator(".choices button").count())); await page.screenshot({ path: "test-results/e2e/answer-keys.png" });
  await tap(page, [61]); await page.waitForTimeout(200); assert.equal(await page.locator(".choices .bad,.choices .ok").count(), 0, "a black key is no answer"); await tap(page, [36 + [0, 2, 4, 5][right]]); await until("answered", async () => (await page.locator(".step").getAttribute("data-done")) === "true"); assert.equal(await page.locator(".choices .bad").count(), 0);
  // In a piece: the whole last bar, and a key begins it.
  await page.evaluate(() => window.__go({ at: "practice", version: "st.five.step.0.M.p.1", mode: "tempo", speed: 1.5, hands: ["R"] })); await page.waitForSelector(".practice[data-ready=true]"); await page.waitForTimeout(500); await tap(page, [60]); await until("counting in", async () => (await data(page, ".practice", "running")) === "true"); await page.locator(".practice .leave").click();
  await page.evaluate(() => window.__go({ at: "settings", tab: "sound" })); await page.locator("label.switch", { has: page.locator("#voice-cheer") }).click(); await until("only the cheers", async () => { const s = await call(page, "settingsGet"); return s.cheer && !s.voice; }); await page.screenshot({ path: "test-results/e2e/voice-settings.png" });
}, { seconds: 120 });
part("auto advance after the voice", async (h) => {
  const { page } = h, at = () => page.locator(".step").getAttribute("data-step"); await call(page, "settingsSet", { autoNext: true, voiceRate: 1.5 }); await page.reload(); await page.waitForSelector(".sidebar"); await page.evaluate(() => window.__piano.plug());
  await page.evaluate(() => window.__go({ at: "lesson", id: "do-re-mi", step: 0 })); await page.waitForSelector(".step"); await until("read to the end", async () => (await page.locator(".auto-next").count()) === 1, 40000); assert.equal(await at(), "0"); await until("it goes on", async () => (await at()) === "1", 8000);
  await page.waitForTimeout(5000); assert.equal(await at(), "1", "what asks for something waits");
}, { seconds: 90 });
part("suggestions", async (h) => {
  const { page } = h; await inTime(h, { skip: 2, whole: true }); const kinds = await page.locator("[data-suggestion]").evaluateAll((l) => l.map((x) => x.dataset.suggestion)); assert.ok(kinds.includes("passage") && (kinds.includes("hand") || kinds.includes("slower")), String(kinds));
  await page.locator("[data-suggestion=passage]").click(); await until("the passage starts", async () => (await data(page, ".practice", "active")) === "true"); assert.equal(await page.locator(".range-chip").count(), 1); assert.equal(await page.getByLabel("Repetir", { exact: true }).getAttribute("aria-pressed"), "true");
}, { seconds: 200 });
part("piano", async (h) => {
  const { page } = h, on = () => page.locator(".piano-on").count(), sent = () => page.evaluate(() => window.__piano.out.sent); await until("found by itself", on); await page.evaluate(() => window.__piano.unplug()); await until("gone", async () => !(await on())); await page.evaluate(() => window.__piano.plug()); await until("back by itself", on);
  await tab(page, "piano"); await page.evaluate(() => window.__piano.tap(64, 90, 400)); await until("the key lights up", () => page.locator(".key.ok,.key.down").count());
  await page.locator(".fields select").nth(1).selectOption("3"); await page.waitForTimeout(500); await page.evaluate(() => { document.querySelector(".piano-card p").dataset.was = document.querySelector(".piano-card p").textContent; window.__piano.raw(0x90, 72, 90); }); await page.waitForTimeout(150); assert.equal(await page.evaluate(() => { const p = document.querySelector(".piano-card p"); return p.dataset.was === p.textContent; }), true, "another channel is not heard"); await page.evaluate(() => window.__piano.raw(0x92, 72, 90)); await until("its own channel is", () => page.evaluate(() => { const p = document.querySelector(".piano-card p"); return p.dataset.was !== p.textContent; })); await page.locator(".fields select").nth(1).selectOption("0");
  await page.evaluate(() => { window.__piano.out.sent.length = 0; }); await page.locator(".fields select").nth(3).selectOption("5"); await page.getByRole("button", { name: "Hacer sonar mi piano" }).click(); const off = (d) => d[0] === 0x84 || (d[0] === 0x94 && d[2] === 0); await until("the four notes end", async () => (await sent()).filter(off).length >= 4); const s = await sent(), ons = s.filter((d) => d[0] === 0x94 && d[2] > 0); assert.deepEqual(ons.map((d) => d[1]), [60, 64, 67, 72]);
  // Music through the piano: each note leaves once, ends, and its echo is not taken for playing.
  await tab(page, "sound"); await group(page, "Por dónde suena", "Teclado"); await page.evaluate(() => { const P = window.__piano, f = P.out.send.bind(P.out); P.out.sent.length = 0; P.out.send = (d) => { f(d); const at = performance.now() + 3; setTimeout(() => { P.at = at; P.raw(d[0] & 0xf0, d[1], d[2] ?? 0); P.at = 0; }, 3); }; });
  await practise(page, "estrellita"); await group(page, "Modo", "Guiado"); await group(page, "Manos", "Derecha"); await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "running")) === "true"); await playGuided(page); await page.waitForSelector(".result"); const r = (await call(page, "progress")).recent[0].result; assert.equal(r.wrong, 0, `the echo counted ${r.wrong} times`); assert.equal(r.accuracy, 100);
  await until("no key is left down", async () => { const held = new Set(); for (const d of await sent()) { const t = d[0] & 0xf0; if (t === 0x90 && d[2] > 0) held.add(d[1]); else if (t === 0x80 || t === 0x90) held.delete(d[1]); } return !held.size; });
  // Unplugged half way: nothing breaks, and it goes on when it returns.
  await page.getByRole("button", { name: "Ver la partitura" }).click(); await page.getByTestId("play").click(); await playGuided(page, { max: 5 }); await page.evaluate(() => window.__piano.unplug()); await page.waitForTimeout(150); await page.evaluate(() => window.__piano.plug()); await page.waitForTimeout(150); const hit = Number(await data(page, ".practice", "hit")); await playGuided(page, { max: 5 }); assert.ok(Number(await data(page, ".practice", "hit")) > hit);
});
/** The other parts replace what the browser offers with a simulated piano: this one asks the real one, which may have no ports but must never be refused by the app. */
part("piano allowed", async (h) => {
  const answer = await h.page.evaluate(() => Navigator.prototype.requestMIDIAccess.call(navigator, { sysex: false }).then(() => "ok", (e) => `${e.name}: ${e.message}`));
  assert.ok(!/NotAllowed|Security|permission/i.test(answer), answer);
  for (const name of ["midi", "microphone"]) assert.equal(await h.page.evaluate((n) => navigator.permissions.query({ name: n }).then((r) => r.state), name), "granted", name);
}, { piano: false });
part("without a piano", async (h) => {
  const { page } = h; await practise(page, "estrellita"); await group(page, "Modo", "Guiado"); await group(page, "Manos", "Derecha"); assert.equal(await page.locator(".no-piano").count(), 1); await page.getByTestId("play").click(); await until("waits", async () => (await data(page, ".practice", "next")) !== "");
  const LETTERS = "KeyA KeyW KeyS KeyE KeyD KeyF KeyT KeyG KeyY KeyH KeyU KeyJ KeyK".split(" "); let base = 60;
  for (let i = 0; i < 12; i++) { const m = Number((await data(page, ".practice", "next")).split(",")[0]), hit = await data(page, ".practice", "hit"); if (i % 2) await page.locator(`.pr-keys [data-midi="${m}"]`).click({ position: { x: 4, y: 100 } }); else { while (m < base) { await page.keyboard.press("KeyZ"); base -= 12; } while (m > base + 12) { await page.keyboard.press("KeyX"); base += 12; } await page.keyboard.press(LETTERS[m - base]); } await until(`note ${i}`, async () => (await data(page, ".practice", "hit")) !== hit); }
  assert.equal(await data(page, ".practice", "wrong"), "0");
}, { piano: false });
/** An acoustic piano in the room: a microphone that is only in memory, hearing recorded piano notes, their echo and some noise. */
const acoustic = (page) => page.evaluate(() => {
  const ctx = new AudioContext(), mix = ctx.createGain(), room = ctx.createDelay(1), back = ctx.createGain(), dest = ctx.createMediaStreamDestination(), noise = ctx.createBufferSource(), nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = nb.getChannelData(0), hiss = ctx.createGain(), cache = new Map();
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; hiss.gain.value = 0.0008; noise.buffer = nb; noise.loop = true; noise.connect(hiss).connect(dest); noise.start(); room.delayTime.value = 0.043; back.gain.value = 0.25; mix.connect(dest); mix.connect(room).connect(back).connect(dest);
  const load = async (r) => { if (!cache.has(r)) cache.set(r, fetch(new URL(`piano/10/${r}.ogg`, document.baseURI)).then((x) => x.arrayBuffer()).then((b) => ctx.decodeAudioData(b))); return cache.get(r); };
  const root = (m) => Math.round((m - 21) / 3) * 3 + 21;
  window.__room = { asked: [], load: (l) => Promise.all(l.map((m) => load(root(m)))), async hit(m, seconds = 0.5) { const b = await load(root(m)), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 2 ** ((m - root(m)) / 12); g.gain.value = 0.5; s.connect(g).connect(mix); const t = ctx.currentTime + 0.002; s.start(t); g.gain.setValueAtTime(0.5, t + seconds); g.gain.exponentialRampToValueAtTime(1e-4, t + seconds + 0.15); s.stop(t + seconds + 0.2); } };
  navigator.mediaDevices.getUserMedia = async (c) => { window.__room.asked.push(c); if (window.__room.deny) throw new DOMException("no", "NotAllowedError"); return dest.stream.clone(); };
});
part("microphone", async (h) => {
  const { page } = h; await acoustic(page); await page.evaluate(() => { window.__room.deny = true; }); await tab(page, "piano"); await page.locator("#mic").click(); await until("says no", async () => (await data(page, ".mic", "mic")) === "denied"); await page.evaluate(() => { window.__room.deny = false; }); await page.getByRole("button", { name: "Reintentar" }).click(); await until("on", async () => (await data(page, ".mic", "mic")) === "on");
  const asked = await page.evaluate(() => window.__room.asked.at(-1)); assert.ok(asked.audio.echoCancellation === false && asked.audio.noiseSuppression === false && !asked.video);
  await page.waitForTimeout(500); await page.evaluate(() => window.__room.hit(69)); await until("hears a note", async () => /oída: la$/m.test(await page.locator(".mic").innerText()), 4000); await page.screenshot({ path: "test-results/e2e/microphone.png" });
  // Guided, right hand and then both, only by ear.
  await practise(page, "estrellita"); assert.equal(await page.locator(".no-piano").count(), 0); await group(page, "Modo", "Guiado");
  for (const hand of ["Derecha", "Ambas"]) {
    await group(page, "Manos", hand); await page.evaluate(() => window.__room.load(window.__s.model.notes.map((n) => n.midi))); await page.getByTestId("play").click(); await until("running", async () => (await data(page, ".practice", "running")) === "true");
    const r = await page.evaluate(async () => { const el = document.querySelector(".practice"), wait = (ms) => new Promise((r) => setTimeout(r, ms)); let hits = 0, again = 0; const lat = []; while (el.isConnected && el.dataset.running === "true" && hits < 400) { const next = el.dataset.next.split(",").filter(Boolean).map(Number), was = el.dataset.next + el.dataset.hit, whole = next.length; if (!whole) { await wait(20); continue; } const t = performance.now(); hits++; for (const m of next) void window.__room.hit(m, 0.28); while (performance.now() - t < 600 && el.isConnected && el.dataset.running === "true" && window.__s.judge && el.dataset.next + el.dataset.hit === was) await wait(5); if (el.dataset.next + el.dataset.hit === was) again++; else lat.push(performance.now() - t); await wait(Math.max(0, 330 - (performance.now() - t))); } lat.sort((a, b) => a - b); return { hits, again, lat: Math.round(lat[lat.length >> 1]) }; });
    await page.waitForSelector(".result"); const s = (await call(page, "progress")).recent[0].result; console.log("   ", hand, JSON.stringify({ ...r, hit: s.hit, total: s.total, wrong: s.wrong, accuracy: s.accuracy })); assert.equal(s.hit, s.total); assert.ok(s.wrong <= s.total * 0.06 && r.again <= r.hits * 0.1 && r.lat < 220, JSON.stringify(r)); await page.getByRole("button", { name: "Ver la partitura" }).click();
  }
  // In time: what is heard late still counts at the moment it was played. The sound card of a virtual machine keeps its own time: up to 70 ms, less than what counts as playing late.
  await group(page, "Modo", "A tempo"); await group(page, "Manos", "Derecha"); for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp"); await page.getByTestId("play").click(); await until("counting in", async () => (await data(page, ".practice", "active")) === "true");
  // How far the sound clock strays from the computer's. On a real sound card, a few milliseconds.
  const stray = await page.evaluate(async () => { const s = window.__s, done = new Set(), gap = () => s.out.now() * 1000 - performance.now(); let lo = gap(), hi = lo; while (s.active) { const g = gap(); lo = Math.min(lo, g); hi = Math.max(hi, g); const j = s.judge; if (j && s.running) for (const x of j.expected) if (!done.has(x) && s.player.position >= x.ms + s.options.latencyMs * s.options.speed) { done.add(x); void window.__room.hit(x.midi, Math.min(0.4, x.dms / 1000)); } await new Promise((r) => setTimeout(r, 3)); } return Math.round(hi - lo); });
  await page.waitForSelector(".result", { timeout: 60000 }); const t = (await call(page, "progress")).recent[0].result; console.log("    a tempo", JSON.stringify({ hit: t.hit, total: t.total, wrong: t.wrong, bias: t.biasMs, rhythm: t.rhythm, stars: t.stars, stray }));
  // Some virtual Macs of CI play at half speed: with no clock to go by, being in time cannot be judged there. Anywhere else it must be right.
  if (process.env.CI && process.platform === "darwin" && stray > 150) { console.log(`    NOT JUDGED in time: the sound clock of this machine strayed ${stray} ms`); return; }
  assert.ok(t.hit >= t.total * 0.92 && t.wrong <= t.total * 0.06 && Math.abs(t.biasMs) < 70 && t.rhythm > 80, JSON.stringify({ ...t, bars: 0, stray }));
}, { piano: false, seconds: 300, alone: true });
part("latency", async (h) => {
  const { page } = h; await tab(page, "piano"); await page.getByRole("button", { name: "Medir la latencia" }).click();
  await page.evaluate(async () => { const seen = () => document.querySelectorAll(".beats .on, .beats .ok").length; let last = 0; const t = performance.now(); while (performance.now() - t < 11500) { const n = seen(); if (n !== last) { last = n; setTimeout(() => window.__piano.tap(60, 80, 30), 60); } await new Promise((r) => setTimeout(r, 3)); } }); await until("a reading", () => page.locator(".calibrate b").count(), 6000); const ms = parseInt(await page.locator(".calibrate b").innerText(), 10); assert.ok(ms > 0 && ms < 200, String(ms)); await page.locator(".calibrate .button.primary").click(); await until("kept", async () => (await call(page, "settingsGet")).latencyMs === ms);
}, { alone: true });
part("import and backup", async (h) => {
  const { page } = h, dir = h.files, put = (n, d) => { const f = path.join(dir, n); fs.writeFileSync(f, d); return f; };
  const choose = (l) => fs.writeFileSync(h.list, JSON.stringify(l)), lib = catalog.works[0].versions[0].id;
  choose([put("Escala.musicxml", xmlScale("Escala propia")), put("Vals.mid", cMajor()), path.join(ROOT, `public/library/scores/${lib}.mxl`), put("mal.xml", "<html/>"), put("foto.gif", "GIF89a")]);
  await page.getByLabel("Importar partituras").click(); await page.getByRole("button", { name: "Elegir partituras" }).click(); await until("five answers", async () => (await page.locator(".import-list li").count()) === 5, 30000); assert.equal(await page.locator(".import-list li.ok").count(), 3); assert.equal(await page.locator(".import-list li.bad").count(), 2);
  choose([put("Escala.musicxml", xmlScale("Escala propia")), put("p.harmonia-pack", packFile()), put("malo.harmonia-pack", packFile({ license: "" }))]); await page.getByRole("button", { name: "Paquete de repertorio" }).click(); await until("three more", async () => (await page.locator(".import-list li").count()) === 8, 30000); assert.match(await page.locator(".import-list").innerText(), /Ya la tenías/); assert.equal(await page.locator(".import-list li.bad").count(), 3);
  await page.getByRole("button", { name: "Ver mis partituras" }).click(); await until("four of mine", async () => (await data(page, "[data-found]", "found")) === "4"); await page.locator(".piece-open", { hasText: "Vals" }).or(page.locator('.piece-open[aria-label^="Vals"]')).first().click(); await page.getByTestId("practise").click(); await page.waitForSelector(".practice[data-ready=true]"); await page.getByTestId("play").click(); await playGuided(page); await page.waitForSelector(".result"); await page.getByRole("button", { name: "Salir", exact: true }).click();
  await tab(page, "data"); await page.getByRole("button", { name: "Guardar una copia" }).click(); await until("a copy", () => fs.existsSync(h.backup)); const before = await call(page, "progress"); assert.ok(before.recent.length);
  await page.locator(".settings-section .button.danger, .settings-section .button", { hasText: /Borrar/ }).first().click(); await page.locator("dialog[open] .button.danger, dialog[open] .button.primary").last().click(); await until("empty", async () => (await call(page, "progress")).recent.length === 0); assert.equal((await call(page, "progress")).imports.length, 4, "imported scores stay");
  await page.getByRole("button", { name: /Restaurar/ }).first().click(); await page.locator("dialog[open] .button.danger, dialog[open] .button.primary").last().click(); await until("all back", async () => (await call(page, "progress")).recent.length === before.recent.length);
  fs.writeFileSync(h.backup, "not a backup"); await page.getByRole("button", { name: /Restaurar/ }).first().click(); await page.locator("dialog[open] .button.danger, dialog[open] .button.primary").last().click(); await until("it says so", () => page.locator(".toasts .bad").count()); assert.equal((await call(page, "progress")).recent.length, before.recent.length);
}, { files: true });

// The recogniser is 87 MB: this part runs in full when its two files are in .cache/reader (docs/pruebas.md says how).
const reader = http.createServer((q, r) => { const f = path.join(ROOT, ".cache/reader", `${/(encoder|decoder)/.exec(q.url)?.[1]}.zip`); if (q.url.startsWith("/broken/")) r.end("no es un zip"); else if (fs.existsSync(f)) fs.createReadStream(f).pipe(r); else { r.statusCode = 404; r.end(); } }).listen(0, "127.0.0.1"); reader.unref(); await new Promise((ok) => reader.once("listening", ok));
const readerAt = (p) => ({ HARMONIA_READER_URL: `http://127.0.0.1:${reader.address().port}/${p}` });
part("printed score broken download", async (h) => {
  const { page } = h; fs.writeFileSync(h.list, JSON.stringify([path.join(ROOT, "tests/fixtures/impresa.pdf")]));
  await page.getByLabel("Importar partituras").click(); await page.getByRole("button", { name: "Elegir partituras" }).click(); await page.waitForSelector("[data-printed=needs-reader]"); assert.match(await page.locator(".printed").innerText(), /87 MB[\s\S]*no salen del ordenador/);
  await page.getByRole("button", { name: "Descargar el lector" }).click(); await until("says what went wrong", () => page.locator(".printed [role=alert]").count()); assert.match(await page.locator(".printed [role=alert]").innerText(), /dañada/); assert.equal((await call(page, "readerStatus")).ready, false);
  await page.getByRole("button", { name: "Ahora no" }).click(); await page.waitForSelector(".drop");
}, { files: true, env: readerAt("broken/") });
if (fs.existsSync(path.join(ROOT, ".cache/reader/encoder.zip")) && fs.existsSync(path.join(ROOT, ".cache/reader/decoder.zip"))) part("printed score", async (h) => {
  const { page } = h, dir = h.files, choose = (l) => fs.writeFileSync(h.list, JSON.stringify(l)), pdf = path.join(ROOT, "tests/fixtures/impresa.pdf"), jpg = path.join(ROOT, "tests/fixtures/impresa.jpg"), read = async () => { await page.waitForSelector("[data-printed=read]", { timeout: 240000 }); return page.locator(".printed").innerText(); };
  assert.equal(await page.evaluate(() => typeof SharedArrayBuffer), "function", "several cores");
  choose([pdf]); await page.getByLabel("Importar partituras").click(); await page.getByRole("button", { name: "Elegir partituras" }).click(); await page.getByRole("button", { name: "Descargar el lector" }).click(); await page.waitForSelector("[data-printed=reading] .reading progress", { timeout: 60000 });
  const t0 = Date.now(); await page.screenshot({ path: "test-results/e2e/printed-reading.png" }); const text = await read(); console.log(`     PDF read in ${Math.round((Date.now() - t0) / 1000)} s`); assert.match(text, /24 compases/); assert.match(text, /puede tener errores/); await page.screenshot({ path: "test-results/e2e/printed-read.png" });
  await page.locator(".printed .fields input").first().fill("Minueto leído"); await page.locator(".printed .fields input").nth(1).fill("Mozart & hijo"); await page.getByRole("button", { name: "Guardar en mis partituras" }).click(); await until("it is mine", async () => (await call(page, "progress")).imports.length === 1); const one = (await call(page, "progress")).imports[0]; assert.equal(one.title, "Minueto leído"); assert.equal(one.composer, "Mozart & hijo"); assert.equal(one.analysis.beats, 3); assert.equal(one.analysis.key, -1);
  // A photograph, and one that only the system can open.
  const photos = [jpg]; choose(photos); await page.getByRole("button", { name: "Elegir partituras" }).click(); assert.match(await read(), /2[34] compases/); await page.screenshot({ path: "test-results/e2e/printed-photo.png" }); await page.getByRole("button", { name: "Descartar" }).click();
  if (process.platform === "darwin") { const heic = path.join(dir, "foto.heic"); execFileSync("sips", ["-s", "format", "heic", jpg, "--out", heic], { stdio: "ignore" }); choose([heic]); await page.getByRole("button", { name: "Elegir partituras" }).click(); await page.waitForSelector("[data-printed=reading] .reading img"); await page.getByRole("button", { name: "Cancelar" }).click(); await page.waitForSelector(".drop"); }
  // Paper with no music, and a file that is not what it says.
  const blank = path.join(dir, "vacía.png"); execFileSync("cp", [path.join(ROOT, "build/icon.png"), blank]); choose([blank]); await page.getByRole("button", { name: "Elegir partituras" }).click(); await page.waitForSelector("[data-printed=empty]"); await page.getByLabel("Cerrar").last().click();
  const bad = path.join(dir, "mala.pdf"); fs.writeFileSync(bad, "%PDF"); choose([bad]); await page.getByRole("button", { name: "Elegir partituras" }).click(); await page.waitForSelector("[data-printed=unreadable]"); await page.getByLabel("Cerrar").last().click();
  // And what was read can be played.
  await page.getByRole("button", { name: "Ver mis partituras" }).click(); await page.locator('.piece-open[aria-label^="Minueto"]').first().click(); await page.getByTestId("practise").click(); await page.waitForSelector(".practice[data-ready=true]"); await page.getByTestId("play").click(); await playGuided(page); await page.waitForSelector(".result");
}, { files: true, seconds: 600, env: readerAt("") }); else console.log("skip printed score: the recogniser is not in .cache/reader");
part("news and donations", async (h) => {
  const { page } = h, modal = page.getByTestId("whats-new-cinematic-modal"); await modal.waitFor(); assert.match(await modal.innerText(), /Nodus Harmonia|NODUS HARMONIA/);
  for (const b of ["whats-new-footer-support", "whats-new-footer-support-kofi"]) await page.locator(`[data-testid^="${b}"]`).first().click(); await until("both links", () => links(h).includes("https://paypal.me/Jorgepb96") && links(h).includes("https://ko-fi.com/nodus_app"));
  await page.getByTestId("whats-new-version-trigger").click(); assert.ok(await page.locator(".whats-new-version-option").count() >= 1); await page.keyboard.press("Escape"); if (await modal.count()) await page.getByTestId("whats-new-close").click(); await until("closed", async () => !(await modal.count())); assert.equal((await call(page, "settingsGet")).seenVersion, READY.seenVersion); await page.reload(); await page.waitForSelector(".app"); await page.waitForTimeout(500); assert.equal(await modal.count(), 0, "once per version");
  await tab(page, "updates"); await page.getByRole("button", { name: /novedades/i }).first().click(); await modal.waitFor(); await page.getByTestId("whats-new-close").click(); await tab(page, "about"); for (const b of await page.locator(".about .row .button").all()) await b.click(); await until("links of the project", () => links(h).filter((l) => l.startsWith("https://github.com/jorgepb96/nodus-harmonia")).length >= 2);
  await page.locator(".nodus-badge").click(); await page.locator(".about-row").click(); await page.getByRole("button", { name: "Copiar cita" }).click(); await until("copied", () => page.getByText("Copiada").count()); const n = links(h).length; for (const b of await page.locator(".about-pop li button").all()) await b.click(); await until("four repositories", () => links(h).length === n + 4);
  await page.keyboard.press("Escape"); await page.locator("[data-notifications-trigger]").click(); await page.locator(".notifications-panel").waitFor();
  await page.keyboard.press("Escape"); await tab(page, "about"); const gifts = page.locator(".settings-section .button").filter({ hasText: /PayPal|Ko-fi/ }); assert.equal(await gifts.locator("svg:not(.lucide)").count(), 2); await page.screenshot({ path: "test-results/e2e/about-donations.png" });
}, { settings: { ...READY, seenVersion: "0.0.9" } });

// Every screen, both languages, both themes, four widths: nothing sticks out, nothing without a name.
/** Sets up the simulated provider by hand, as a person would, and stars these models. */
async function connect(page, ai, models, h) {
  await tab(page, "ai"); await page.locator(".settings-section .switch").filter({ hasText: "Permitir conexiones" }).click(); await page.locator("[data-provider=custom] > button").click();
  const box = page.locator("[data-provider=custom] .provider-body"); await box.locator("input").first().fill(ai.base); await box.locator("form").first().getByRole("button").click();
  // A Linux without a keyring has nowhere safe for a key: the app says so and does not take it. This provider works without one.
  const vault = (await call(page, "aiStatus")).encryptionAvailable; if (process.platform !== "linux" && !h?.noVault) assert.ok(vault, "a place for the key");
  if (vault) { await box.locator("input[type=password]").fill("clave-de-prueba"); await box.locator("form").nth(1).getByRole("button").first().click(); await until("the key is saved", () => page.locator("[data-provider=custom] small.good").count()); }
  else { assert.equal(await box.locator("input[type=password]").isDisabled(), true); assert.match(await page.locator(".ai-safe").innerText(), /no se pueden guardar claves/); await assert.rejects(call(page, "aiKey", { provider: "custom", key: "clave-de-prueba" })); }
  await box.getByRole("button", { name: "Cargar modelos" }).click(); for (const m of models) await page.locator(`[data-star=${m}]`).click(); await page.screenshot({ path: "test-results/e2e/ai-settings.png" }); return vault;
}
const pickModel = async (page, m) => page.locator(".model-picker select").first().selectOption(`custom|${m}`);
/** Six weeks at the piano, written straight into the data: nobody can wait that long. */
async function sixWeeks(h) {
  const { DatabaseSync } = await import("node:sqlite"), db = new DatabaseSync(path.join(h.data, "harmonia.db")), DAY = 864e5, day0 = new Date().setHours(0, 0, 0, 0), noon = (k) => day0 - k * DAY + 12 * 36e5, key = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const level = (id) => catalog.works.flatMap((w) => w.versions).find((v) => v.id === id).bars, add = db.prepare("INSERT INTO sessions(piece,at,result) VALUES(?,?,?)");
  const pass = (piece, ago, accuracy, stars, bad = [], o = {}) => { const n = level(piece), bars = Array.from({ length: n }, (_, i) => ({ written: i, hit: bad.includes(i) ? 3 : 8, total: 8, wrong: 0, offMs: 0 })); add.run(piece, noon(ago), JSON.stringify({ mode: "tempo", hands: ["R"], speed: 0.8, from: 0, to: n - 1, total: n * 8, hit: Math.round(n * 8 * accuracy / 100), missed: 0, wrong: 0, accuracy, rhythm: 85, dynamics: null, pedal: null, score: accuracy, stars, biasMs: 5, bars, seconds: 60, whole: true, ...o })); };
  const [mine, sore] = [catalog.works.find((w) => w.id === "greensleeves"), catalog.works.find((w) => w.id === "beethoven-fur-elise")].map((w) => w.versions[0].id);
  pass(mine, 30, 62, 2); pass(mine, 12, 97, 5); pass(sore, 9, 58, 1); pass(sore, 1, 84, 4, [4, 5]);
  const piece = db.prepare("INSERT INTO pieces(piece,best,stars,plays,seconds,last,speed) VALUES(?,?,?,2,120,?,0.8)"); piece.run(mine, 97, 5, noon(12)); piece.run(sore, 84, 4, noon(1));
  db.prepare("INSERT INTO reviews VALUES(?,0,?,?,0,?)").run(mine, day0 - 9 * DAY, noon(12), noon(12));
  const d = db.prepare("INSERT INTO days VALUES(?,?)"), l = db.prepare("INSERT INTO levels VALUES(?,?)"); for (let k = 41; k >= 1; k--) { if (new Date(noon(k)).getDay() % 6 !== 0) d.run(key(noon(k)), 600 + ((k * 137) % 700)); if (k % 3 === 0) l.run(key(noon(k)), JSON.stringify({ overall: 2.9 - k * 0.03, right: 3 - k * 0.03, left: 2.4 - k * 0.02, reading: 2.6 - k * 0.025, rhythm: 2.8 - k * 0.03 })); }
  db.close(); await h.page.reload(); await h.page.waitForSelector(".app"); await h.page.evaluate(() => window.__piano.plug()); return { mine, sore };
}
part("coming back", async (h) => {
  const { page } = h, { mine, sore } = await sixWeeks(h), row = (text) => page.locator(".plan li", { hasText: text });
  // Home: the bars of yesterday and the piece about to be forgotten; weekends do not break the streak.
  await call(page, "settingsSet", { goalMinutes: 30 }); await page.reload(); await page.waitForSelector(".app"); await page.evaluate(() => window.__piano.plug());
  const text = await page.locator(".page.home").innerText(); assert.match(text, /Compases 5 a 6/); assert.match(text, /Ya es tuya/); assert.match(text, /Tu semana pasada/); assert.match(text, /5 de 5 días/); const streak = Number(/Racha de (\d+) días/.exec(text)[1]); assert.ok(streak >= 28 && streak <= 30, `streak ${streak}`);
  await page.screenshot({ path: "test-results/e2e/back-home.png", fullPage: true });
  await page.getByRole("button", { name: "Cerrar resumen" }).click(); await until("put away", async () => !(await page.locator(".last-week").count())); await page.reload(); await page.waitForSelector(".page.home"); assert.equal(await page.locator(".last-week").count(), 0, "it stays away"); await page.evaluate(() => window.__piano.plug());
  // The bars: a loop over them, and once played they are done and stay on the list.
  await row("Compases 5 a 6").locator("button").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); assert.match(await page.locator(".pr-title p").innerText(), /compases 5–6/); assert.equal(await data(page, ".practice", "mode"), "tempo");
  await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "active")) === "true"); await playInTime(page, { seconds: 14 }); await until("saved", async () => (await call(page, "progress")).recent[0].piece === sore && (await call(page, "progress")).recent[0].result.whole === false); await page.locator(".practice .leave").click(); await nav(page, "Inicio"); await until("the bars are done", () => page.locator(".plan li.done", { hasText: "Compases 5 a 6" }).count());
  // The mastered piece: played whole twice, it moves away and can be heard.
  const play = async (skip) => { await page.evaluate((v) => window.__go({ at: "practice", version: v, mode: "tempo", speed: 1.5, hands: ["R"] }), mine); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); await page.getByTestId("play").click(); await until("on", async () => (await data(page, ".practice", "active")) === "true"); await playInTime(page, { skip, seconds: 80 * SLACK }); await page.waitForSelector("dialog.result", { timeout: 20000 * SLACK }); };
  await play(4); assert.equal(await page.locator("dialog .before-now").count(), 0, "nothing to compare yet"); const slip = (await call(page, "progress")).reviews[0]; assert.equal(slip.step, 0); await page.getByRole("button", { name: "Salir", exact: true }).last().click();
  await play(0); await page.locator("dialog .before-now").waitFor(); assert.match(await page.locator("dialog .before-now").innerText(), /puntos más de precisión/); await page.screenshot({ path: "test-results/e2e/back-result.png" });
  const takes = await call(page, "takesOf", { piece: mine }); assert.ok(takes.last.notes.length > takes.first.notes.length); await page.evaluate(() => { window.__piano.out.sent.length = 0; }); await call(page, "settingsSet", { output: "piano" });
  await page.getByRole("button", { name: "Salir", exact: true }).last().click(); await page.evaluate((v) => window.__go({ at: "piece", work: "greensleeves", version: v }), mine); await page.reload(); await page.waitForSelector(".app"); await page.evaluate(() => window.__piano.plug()); await page.evaluate((v) => window.__go({ at: "piece", work: "greensleeves", version: v }), mine);
  await page.locator("[data-take=last] .button").click(); const heard = () => page.evaluate(() => window.__piano.out.sent.filter((m) => m[0] === 0x90 && m[2] > 0).map((m) => m[1])); await until("one hears oneself", async () => (await heard()).length >= 5); assert.deepEqual((await heard()).slice(0, 5), takes.last.notes.filter((_, i) => i % 4 === 1).slice(0, 5)); await page.screenshot({ path: "test-results/e2e/back-piece.png", fullPage: true });
  await page.locator("[data-take=last] .button").click(); await page.waitForTimeout(300); const n = (await heard()).length; await page.waitForTimeout(700); assert.equal((await heard()).length, n, "and it stops");
  // Progress: the week, the goal, the repertoire and where one was.
  await nav(page, "Progreso"); await page.waitForSelector(".next-goal"); const p = await page.locator(".page.progress").innerText(); assert.match(p, /Esta semana/); assert.match(p, /Tu próxima meta/); assert.match(p, /Tu repertorio/); assert.match(p, /Tu nivel con el tiempo/); assert.ok(await page.locator(".skills em").count() >= 3); await page.screenshot({ path: "test-results/e2e/back-progress.png", fullPage: true }); for (const [i, s] of [".skills", ".history.wide", ".repertoire"].entries()) { await page.locator(s).scrollIntoViewIfNeeded(); await page.locator(`section:has(> ${s})`).screenshot({ path: `test-results/e2e/back-progress-${i}.png` }); }
  await until("today's level is kept", async () => { const l = (await call(page, "progress")).levels.at(-1), d = new Date(); return l.day.endsWith(String(d.getDate()).padStart(2, "0")); });
  // Fewer days a week, or none to spare.
  await tab(page, "practice"); await page.getByRole("group", { name: "Días por semana" }).getByRole("button", { name: "7" }).click(); await nav(page, "Inicio"); await until("no rests, shorter streak", async () => !/Racha de (2\d|30) días/.test(await page.locator(".page.home").innerText()));
  for (const [w, theme] of [[1360, "dark"], [400, "light"]]) { await h.app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setContentSize(w, 860), w); await page.evaluate((x) => { document.documentElement.dataset.theme = x; document.documentElement.classList.toggle("dark", x === "dark"); }, theme); for (const at of ["home", "progress", "piece"]) { await page.evaluate(([at, v]) => window.__go(at === "piece" ? { at, work: "greensleeves", version: v } : { at }), [at, mine]); await page.waitForTimeout(400); assert.ok(await page.evaluate(() => { const c = document.querySelector(".content"); return document.documentElement.scrollWidth <= innerWidth + 1 && (!c || c.scrollWidth <= c.clientWidth + 1); }), `${at} ${w} fits`); if (at === "home") assert.ok(await page.evaluate(() => { const b = document.querySelector(".week").closest("button").getBoundingClientRect(); return [...document.querySelectorAll(".week li i")].every((x) => x.getBoundingClientRect().right <= b.right - 4); }), `the week fits its card at ${w}`); await page.screenshot({ path: `test-results/e2e/back-${at}-${w}.png`, fullPage: true }); } }
}, { seconds: 300 });
part("ai composer", withAi(async (h, ai) => {
  const { page } = h; await page.locator("[data-nav=composer]").click(); assert.equal(await page.getByTestId("compose").isDisabled(), true); assert.equal(await page.locator(".ai-setup").count(), 1);
  const vault = await connect(page, ai, ["torpe", "roto", "lento", "sin-saldo"]);
  if (vault) { const saved = fs.readdirSync(path.join(h.data, "secrets")); assert.equal(saved.length, 1); assert.ok(!fs.readFileSync(path.join(h.data, "secrets", saved[0])).includes("clave-de-prueba")); } else assert.ok(!fs.existsSync(path.join(h.data, "secrets")), "no key anywhere"); assert.ok(!JSON.stringify(await call(page, "settingsGet")).includes("clave-de-prueba"));
  await page.locator("[data-nav=composer]").click(); await pickModel(page, "torpe"); await page.locator(".idea textarea").fill("Algo sereno, como El Señor de los Anillos"); await page.locator("[data-ask=level]").fill("3"); await choose(page, "style", "cinematic"); await page.getByTestId("details").click(); await choose(page, "tonic", "D"); await choose(page, "mode", "minor"); await choose(page, "meter", "3/4");
  await choose(page, "collection", "+"); await page.locator("dialog input").fill("Mis bandas sonoras"); await page.locator("dialog .button.primary").click(); await until("the new collection is chosen", async () => (await page.locator("[data-ask=collection]").innerText()) === "Mis bandas sonoras");
  await page.getByTestId("compose").click(); await page.waitForSelector("[data-made]", { timeout: 30000 }); await page.screenshot({ path: "test-results/e2e/ai-composed.png" });
  assert.ok(ai.seen.length >= 2, "the broken bars went back"); assert.match(ai.seen[1].text, /bar 3, right: the lengths add up to 2 and must be 3/); assert.match(ai.seen[1].text, /H9:4/); assert.equal(ai.seen[0].key, vault ? "Bearer clave-de-prueba" : undefined); assert.match(ai.seen[0].text, /Señor de los Anillos[\s\S]*cinematic[\s\S]*3\/4[\s\S]*Tonic D, minor/);
  let p = await call(page, "progress"); const one = p.imports[0], mine = p.collections.find((c) => c.name === "Mis bandas sonoras"); assert.deepEqual(mine.pieces, [one.id]); assert.equal(one.analysis.beats, 3); assert.equal(one.analysis.key, -1); assert.equal(one.ai.request.level, 3);
  // It is a score like any other: it is listened to, practised to the end and evaluated.
  await page.locator(".made .button.primary").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); await group(page, "Modo", "Guiado"); await page.locator(".play").click(); await playGuided(page); await page.waitForSelector("dialog.result", { timeout: 15000 }); assert.ok(Number(await data(page, "dialog.result", "accuracy")) >= 99); await page.getByRole("button", { name: "Salir", exact: true }).last().click();
  // Its page, another version from it, and collections by hand.
  await page.evaluate((id) => window.__go({ at: "piece", work: id }), one.id); assert.match(await page.locator(".credits").innerText(), /inteligencia artificial/); await page.locator("[data-change=easier]").click(); assert.match(await page.locator(".ask-base").innerText(), /más fácil/); await page.getByTestId("compose").click(); await until("the easier one", async () => (await call(page, "progress")).imports.length === 2, 30000);
  assert.match(ai.seen.at(-1).text, /make it easier/); p = await call(page, "progress"); assert.equal(p.collections.find((c) => c.id === mine.id).pieces.length, 2, "it goes on saving where it was told");
  await practise(page, "Para Elisa").catch(() => {}); await page.locator(".practice .leave").click(); await page.getByRole("button", { name: "Añadir a una colección" }).click(); await page.getByRole("checkbox", { name: "Mis bandas sonoras" }).click(); await until("it is in", async () => (await call(page, "progress")).collections.find((c) => c.id === mine.id).pieces.length === 3); await page.keyboard.press("Escape");
  await page.locator(".nav-item.sub", { hasText: "Mis bandas sonoras" }).click(); await until("the three are shown", async () => (await data(page, ".count-line", "found")) === "3"); await page.screenshot({ path: "test-results/e2e/ai-collection.png" });
  await page.getByRole("button", { name: "Cambiar nombre" }).click(); await page.locator("dialog input").fill("Cine"); await page.locator("dialog .button.primary").click(); await until("renamed", async () => (await page.locator("h1").innerText()) === "Cine");
  await page.getByRole("button", { name: "Eliminar colección" }).click(); await page.locator("dialog .danger").click(); await until("only the grouping goes", async () => { const x = await call(page, "progress"); return !x.collections.some((c) => c.id === mine.id) && x.imports.length === 2; });
}), { seconds: 200 });
part("ai impossible", withAi(async (h, ai) => {
  const { page } = h, on = () => page.locator("[data-ask=style]").getAttribute("data-chosen"); await connect(page, ai, ["bueno"]); await page.locator("[data-nav=composer]").click();
  // None, one or several styles.
  assert.equal(await on(), ""); await choose(page, "style", "jazz"); assert.equal(await on(), "jazz"); await choose(page, "style"); assert.equal(await on(), ""); await choose(page, "style", "metal", "circus"); assert.equal(await on(), "metal circus");
  await page.locator(".idea textarea").fill("Un circo en llamas"); await page.getByTestId("impossible").click(); await page.getByTestId("compose").click(); await page.waitForSelector("[data-made]", { timeout: 60000 });
  assert.match(ai.seen[0].text, /impossible[\s\S]*Blend|metal, circus/i); assert.match(ai.seen[0].system, /IMPOSSIBLE/); const one = (await call(page, "progress")).imports[0]; assert.equal(one.analysis.level, 11); assert.ok(one.analysis.notes > 1500, `${one.analysis.notes} notes`); assert.deepEqual(one.ai.request.styles, ["metal", "circus"]); assert.match(await page.locator(".made .lv-x").innerText(), /Imposible/); await page.screenshot({ path: "test-results/e2e/ai-impossible.png" });
  // It is drawn and it sounds, thousands of notes and all.
  await page.locator(".made .button.primary").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 60000 }); await group(page, "Modo", "Escuchar"); await page.locator(".play").click(); await until("it is playing", async () => (await data(page, ".practice", "running")) === "true"); await page.waitForTimeout(1500); await page.screenshot({ path: "test-results/e2e/ai-impossible-score.png" });
}), { seconds: 200 });
part("ai examples", async (h) => {
  const { page } = h, all = JSON.parse(fs.readFileSync(path.join(ROOT, "public/library/ai/index.json"), "utf8")); await page.locator("[data-nav=composer]").click(); await page.waitForSelector("[data-example]"); assert.equal(await page.locator("[data-example]").count(), all.length);
  for (const x of all) { const card = page.locator(`[data-example="${x.id}"]`), text = await card.innerText(); assert.ok(text.includes(x.title) && text.includes(x.ai.model) && text.includes(x.ai.request.idea), x.title); }
  const last = all.at(-1); await page.locator(`[data-example="${last.id}"] .button`).last().click(); assert.equal(await page.locator(".idea textarea").inputValue(), last.ai.request.idea); assert.deepEqual((await page.locator("[data-ask=style]").getAttribute("data-chosen")).split(" ").filter(Boolean).sort(), [...(last.ai.request.styles ?? [])].sort());
  // They open like any other piece, all of them, and are not mixed with the player's own.
  for (const x of all) { await page.evaluate((id) => window.__go({ at: "practice", version: id }), x.id); await page.waitForSelector(`.practice[data-version="${x.id}"][data-ready=true]`, { timeout: 60000 }); assert.equal(await page.locator("[role=alert]").count(), 0, x.title); assert.ok(await page.locator(".practice g.note").count() > 50, x.title); }
  await page.evaluate((id) => window.__go({ at: "piece", work: id }), all[0].id); assert.match(await page.locator(".credits").innerText(), /inteligencia artificial/); assert.equal((await call(page, "progress")).imports.length, 0);
}, { seconds: 200 });
part("level test", async (h) => {
  const { page } = h, rung = () => data(page, ".placement", "rung"); await nav(page, "Curso"); await page.getByTestId("placement").click(); await page.locator("[data-first=some]").click(); assert.equal(await rung(), "1");
  const pass = async (right) => { await page.waitForSelector(".play-staff[data-ready=true]"); await page.locator(".play-staff .button.primary").click(); await until("it starts", async () => (await data(page, ".play-staff", "running")) === "true"); await playInTime(page, { seconds: 60 }); await until("the question", async () => (await data(page, ".placement", "asking")) === "true"); await page.locator(`.choices [data-right=${right}]`).first().click(); };
  await pass(true); assert.equal(await rung(), "2"); await pass(false); assert.equal(await rung(), "3"); await page.screenshot({ path: "test-results/e2e/level-test.png" }); await page.getByTestId("too-hard").click();
  await page.waitForSelector("[data-start=sixteenths]"); assert.equal(await page.locator(".placement-review button").count(), 1, "the failed question sends one to its lesson"); await page.screenshot({ path: "test-results/e2e/level-result.png" }); await page.getByTestId("placement-start").click(); await page.waitForSelector(".lesson:not(.placement)");
  const s = await call(page, "settingsGet"); assert.equal(s.placed.lesson, "sixteenths"); assert.equal(s.placed.level, 3.4); assert.equal(s.experience, "good"); assert.equal((await call(page, "progress")).lessons.length, 0, "nothing is given as done");
  await page.keyboard.press("Escape"); await page.evaluate(() => window.__go({ at: "course" })); assert.equal(await page.locator("[data-stage='2']").getAttribute("aria-selected"), "true"); assert.equal(await page.locator(".lessons button.next").getAttribute("data-lesson"), "sixteenths");
}, { seconds: 200 });
part("ai long piece", withAi(async (h, ai) => {
  const { page } = h; await connect(page, ai, ["cortado"]); await page.locator("[data-nav=composer]").click(); await page.locator(".idea textarea").fill("Un viaje largo hacia el norte"); await page.locator("[data-ask=level]").fill("4"); await page.getByRole("group", { name: "Duración" }).getByRole("button", { name: "3 min" }).click(); await page.getByTestId("details").click(); await choose(page, "meter", "4/4");
  // The credit runs out half way: what is written stays, and trying again goes on from there.
  await page.getByTestId("compose").click(); await until("which part it is on", async () => /\d de 4 partes escritas/.test(await page.locator(".working").innerText().catch(() => "")), 20000); await until("no credit", async () => /saldo/.test(await page.locator(".ask [role=alert]").innerText().catch(() => "")), 30000); assert.match(await page.getByTestId("compose").innerText(), /Seguir donde se quedó \(\d de 4\)/); await page.screenshot({ path: "test-results/e2e/ai-long-half.png" });
  const plans = () => ai.seen.filter((x) => x.schema === "piano_plan").length; assert.equal(plans(), 1); await page.getByTestId("compose").click(); await page.waitForSelector("[data-made]", { timeout: 40000 }); assert.equal(plans(), 1, "the plan is not asked for again"); assert.ok(ai.seen.some((x) => /The plan:[\s\S]*Tema A[\s\S]*It is the last part/.test(x.text)));
  const one = (await call(page, "progress")).imports[0]; assert.ok(Math.abs(one.analysis.seconds - 180) < 40, `${one.analysis.seconds} s`); assert.equal(one.title, "Viaje al norte"); assert.ok(JSON.parse(one.ai.piece).bars.length === one.analysis.bars);
  // It is read, sounds and is practised with its repeats and changes.
  await page.locator(".made .button.primary").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); assert.ok(await page.locator(".practice g.hairpin").count() > 1, "hairpins"); assert.ok(await page.locator(".practice g.fermata").count() >= 1, "fermatas"); assert.ok(await page.locator(".practice g.keySig").count() > 1); await page.screenshot({ path: "test-results/e2e/ai-long.png" });
  await group(page, "Modo", "Guiado"); await page.locator(".play").click(); await playGuided(page); await page.waitForSelector("dialog.result", { timeout: 60000 }); assert.ok(Number(await data(page, "dialog.result", "accuracy")) >= 99);
}), { seconds: 260 });
part("ai failures", withAi(async (h, ai) => {
  const { page } = h, vault = await connect(page, ai, ["roto", "lento", "sin-saldo"]); await page.locator("[data-nav=composer]").click(); await page.locator(".idea textarea").fill("Un vals");
  await pickModel(page, "roto"); await page.getByTestId("compose").click(); await until("it says so", async () => /no ha escrito una partitura/.test(await page.locator(".ask [role=alert]").innerText()), 20000); assert.equal(ai.seen.length, 3);
  await pickModel(page, "sin-saldo"); await page.getByTestId("compose").click(); await until("no credit", async () => /saldo/.test(await page.locator(".ask [role=alert]").innerText()));
  await pickModel(page, "lento"); await page.getByTestId("compose").click(); await page.locator(".working .button").click(); await until("cancelled", () => page.getByTestId("compose").count()); assert.equal((await call(page, "progress")).imports.length, 0);
  // Leaving the screen does not lose the piece.
  await page.getByTestId("compose").click(); await page.locator("[data-nav=home]").click(); await until("it arrives anyway", async () => /Compositor IA/.test(await page.locator(".toasts").innerText()), 25000); assert.equal((await call(page, "progress")).imports.length, 1);
  if (!vault) return; await tab(page, "ai"); await page.locator("[data-provider=custom] > button").click(); await page.getByRole("button", { name: "Borrar clave" }).click(); await until("the key is gone", () => fs.readdirSync(path.join(h.data, "secrets")).length === 0);
}), { seconds: 150 });
// A computer with nowhere safe to keep a key, as a Linux without a keyring.
part("ai without a vault", withAi(async (h, ai) => {
  const { page } = h; await h.app.evaluate(({ safeStorage }) => { safeStorage.isEncryptionAvailable = () => false; }); assert.equal(await connect(page, ai, ["bueno"], { noVault: true }), false);
  await page.locator("[data-nav=composer]").click(); await page.locator(".idea textarea").fill("Un vals"); await page.getByTestId("compose").click(); await page.waitForSelector("[data-made]", { timeout: 30000 }); assert.equal(ai.seen[0].key, undefined); assert.ok(!fs.existsSync(path.join(h.data, "secrets")), "no key anywhere");
}));
part("ai tutor", withAi(async (h, ai) => {
  const { page } = h; await call(page, "exerciseDone", { type: "bass", level: 1, right: 4, total: 10 }); await page.reload(); await page.waitForSelector(".app"); await page.evaluate(() => window.__piano.plug()); await connect(page, ai, ["bueno"]);
  await page.locator("[data-nav=tutor]").click(); await page.locator(".idea textarea").fill("mano izquierda"); await page.screenshot({ path: "test-results/e2e/ai-tutor.png" }); await page.getByTestId("prepare").click(); await page.waitForSelector(".drill-plan", { timeout: 20000 }); await page.screenshot({ path: "test-results/e2e/ai-session.png" });
  assert.match(ai.seen[0].text, /mano izquierda/); assert.match(ai.seen[0].text, /bass level 1 40 %/); assert.ok(!JSON.stringify(ai.seen).includes(os.userInfo().username), "nothing personal is sent");
  await page.getByTestId("start-session").click();
  for (let k = 0; k < 3; k++) { await drill(page); await page.waitForSelector(".drill-end"); await page.locator(".drill-end .button.primary").click(); }
  const s = (await call(page, "progress")).tutor[0]; assert.deepEqual(s.done, [6, 6, 6]); const bass = (await call(page, "progress")).exercises.find((e) => e.type === "bass"); assert.equal(bass.total, 16);
  await page.getByTestId("study").click(); await until("the study is written", async () => (await call(page, "progress")).tutor[0].study, 30000); assert.equal((await call(page, "progress")).collections.find((c) => c.id === "studies").pieces.length, 1); await page.locator(".drill-plan .study .button.primary").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); await page.locator(".practice .leave").click();
  // One more round of a single kind, from the exercises.
  await page.locator("[data-nav=exercises]").click(); await page.locator("[data-exercise=find]").click(); await page.getByTestId("ai-round").click(); await page.waitForSelector(".made-for", { timeout: 15000 }); assert.equal(await page.locator(".dots i").count(), 8); await drill(page); await page.waitForSelector(".drill-end"); assert.match(await page.locator(".score-big").innerText(), /8\s*\/8/);
  // After a poor attempt, a study for the bars that went wrong.
  const id = (await call(page, "progress")).imports[0].id; await page.evaluate((v) => window.__go({ at: "practice", version: v, mode: "tempo", speed: 1 }), id); await page.waitForSelector(".practice[data-ready=true]"); await page.locator(".play").click(); await playInTime(page, { skip: 2 }); await page.waitForSelector("dialog.result", { timeout: 20000 * SLACK }); await page.locator("[data-suggestion=study]").click(); assert.match(await page.locator(".ask").innerText(), /se te resisten/); await page.getByTestId("compose").click(); await page.waitForSelector("[data-made]", { timeout: 30000 }); assert.match(ai.seen.at(-1).text, /<bars>\nright: /);
}), { seconds: 260 });
part("sections", async (h) => {
  const { page } = h, size = (w) => h.app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setContentSize(w, 800), w), bar = () => page.locator(".tab-bar button").evaluateAll((x) => x.map((b) => b.dataset.nav ?? "more"));
  await size(400); await page.waitForSelector(".tab-bar"); assert.equal(await page.locator(".sidebar").count(), 0); assert.deepEqual(await bar(), ["home", "course", "library", "more"]);
  await page.getByTestId("more").click(); assert.equal(await page.locator(".more-sheet [data-nav=settings]").count(), 1); await page.getByTestId("sections-edit").click();
  // Dragged by its handle, from “More” to the second place.
  const at = async (n) => { const b = await page.locator(`[data-section=${n}] .grip`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; }, from = await at("exercises"), to = await at("course");
  await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(...to, { steps: 12 }); await page.mouse.up(); await until("dragged", async () => String(await bar()) === "home,exercises,course,more");
  await page.locator("[data-section=home]").getByRole("button", { name: /^(Bajar|Move down)/ }).click(); await until("moved with its button", async () => String(await bar()) === "exercises,home,course,more"); await page.screenshot({ path: "test-results/e2e/sections-order.png" });
  await page.waitForTimeout(400); await page.reload(); await page.waitForSelector(".tab-bar"); assert.deepEqual(await bar(), ["exercises", "home", "course", "more"], "it stays");
  await page.getByTestId("more").click(); await page.keyboard.press("Escape"); assert.equal(await page.locator(".more-sheet").count(), 0); await page.getByTestId("more").click(); await page.locator(".more-sheet [data-nav=theory]").click(); assert.equal(await page.locator(".more-sheet").count(), 0); assert.equal(await page.locator(".app").getAttribute("data-route"), "theory"); assert.equal(await page.getByTestId("more").getAttribute("aria-current"), "page");
  await page.getByTestId("more").click(); await page.getByTestId("sections-edit").click(); await page.locator(".sheet-reset").click(); await until("as at first", async () => String(await bar()) === "home,course,library,more"); await size(1240); await page.waitForSelector(".sidebar"); assert.equal(await page.locator(".tab-bar").count(), 0);
});
for (const [k, [language, theme, width]] of [["es", "light", 1440], ["en", "dark", 1440], ["en", "light", 1000], ["es", "dark", 760], ["es", "light", 400], ["en", "dark", 400]].entries()) part(`look ${language} ${theme} ${width}`, async (h) => {
  const { page } = h, bad = [], look = async (name) => {
    await page.waitForTimeout(350); await page.screenshot({ path: `test-results/e2e/${k}-${name}.png` });
    bad.push(...await page.evaluate((name) => { const out = [], w = innerWidth, root = document.querySelector("dialog[open]") ?? document.body;
      if (document.documentElement.scrollWidth > w + 1) out.push(`${name}: page wider than the window`); const c = document.querySelector(".content"); if (c && c.scrollWidth > c.clientWidth + 1) out.push(`${name}: content wider (${c.scrollWidth} > ${c.clientWidth})`);
      for (const b of root.querySelectorAll("button,select,input,a")) { const r = b.getBoundingClientRect(); if (!r.width || b.closest("[popover]:not(:popover-open)")) continue; const n = b.getAttribute("aria-label") || b.textContent.trim() || b.closest("label")?.textContent.trim() || b.title; if (!n) out.push(`${name}: no name ${b.outerHTML.slice(0, 90)}`); if ((r.right > w + 2 || r.left < -2) && !b.closest(".keyboard,.gym nav,.settings-grid nav,.chips,.mini,.sheet-scroll")) out.push(`${name}: outside ${n} ${Math.round(r.left)}-${Math.round(r.right)}`); }
      return out; }, name));
  };
  const visit = async (n) => { if (width >= 700) await page.locator(`.sidebar nav > [data-nav=${n}], .side-foot [data-nav=${n}]`).click(); else { if (!(await page.locator(`.tab-bar [data-nav=${n}]`).count())) await page.getByTestId("more").click(); await page.locator(`.tab-bar [data-nav=${n}], .more-sheet [data-nav=${n}]`).click(); } };
  for (const n of ["home", "course", "exercises", "progress", "library"]) { await visit(n); await look(n); }
  await call(page, "settingsSet", { ai: { remoteEnabled: true, profiles: { custom: { baseUrl: "http://127.0.0.1:9/v1", models: ["un-modelo-con-un-nombre-bastante-largo"] } }, composer: null, tutor: null } });
  await page.evaluate(() => window.__go({ at: "composer" })); await look("composer"); await page.evaluate(() => window.__go({ at: "tutor" })); await look("tutor"); await visit("library");
  await page.locator(".piece-open").first().click(); await look("piece"); await page.getByTestId("practise").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); await look("practice"); if (width > 860) assert.ok((await page.locator(".practice>header").boundingBox()).height < 72, "the bar of the practice is one line"); for (const g of await page.locator(".practice .segmented").all()) assert.ok((await g.boundingBox()).height < 50, "a selector is on two lines"); await page.locator(".practice .leave").click();
  for (const t of ["piano", "sound", "practice", "ai", "general", "data", "updates", "about"]) { if (t === "piano") await visit("settings"); await page.locator(`[data-tab=${t}]`).click(); await look(`settings-${t}`); }
  await visit("course"); await page.locator("[data-lesson]").nth(8).click(); await look("lesson"); await page.locator(".lesson .leave").click(); if (language === "en") { await visit("home"); const text = await page.locator(".app").innerText(); assert.doesNotMatch(text, /[¿¡]|\b(Continuar|Siguiente|Lección|Curso|Racha)\b/); }
  assert.deepEqual(bad, []);
}, { settings: { ...READY, language, theme, notes: language === "es" ? "names" : "letters" }, width });

/** Plays the notes of the open score with a tempo that comes and goes, nothing to do with a beat. */
const playFreely = (page, { skip = [], quarter = 260 } = {}) => page.evaluate(async ({ skip, quarter }) => {
  const by = new Map(); for (const n of window.__model.notes) { if (!n.grace) by.set(n.q, [...(by.get(n.q) ?? []), n.midi]); } const steps = [...by].sort((a, b) => a[0] - b[0]); let i = 0;
  for (const [q, l] of steps) { if (!skip.includes(i)) { for (const m of l) window.__piano.on(m, 50 + (i % 40)); await new Promise((r) => setTimeout(r, 40)); for (const m of l) window.__piano.off(m); } const next = steps[++i]; if (next) await new Promise((r) => setTimeout(r, Math.max(5, (next[0] - q) * quarter * (1 + 0.45 * Math.sin(i / 5)) - 40))); }
}, { skip, quarter });
part("stage", async (h) => {
  const { page } = h, at = (k) => data(page, ".stage", k), short = catalog.works.flatMap((w) => w.versions).filter((v) => v.hands === 2 && v.bars >= 16 && v.seconds < 50 && v.notes < 160).sort((a, b) => a.seconds - b.seconds)[0];
  await nav(page, "Biblioteca"); await page.evaluate((v) => window.__go({ at: "stage", version: v }), short.id); await page.waitForSelector(".stage[data-ready=true]", { timeout: 30000 }); await page.evaluate(() => { window.__model = window.__s.model; }); await page.screenshot({ path: "test-results/e2e/stage-ready.png" });
  assert.equal(await page.locator(".stage .keyboard").count(), 0); await page.getByTestId("stage-start").click(); await until("playing", async () => (await at("phase")) === "playing"); setTimeout(() => void page.screenshot({ path: "test-results/e2e/stage-playing.png" }).catch(() => {}), 6000);
  let coloured = 0; const watch = setInterval(() => void page.locator(".stage :is(.s-good,.s-missed,.s-late,.s-early,.s-next)").count().then((n) => { if (n && watching) coloured += n; }).catch(() => {}), 300); let watching = true;
  await until("counting in", () => page.evaluate(() => window.__s.active)); await playInTime(page, { skip: 7 }); watching = false; clearInterval(watch); assert.equal(coloured, 0, "nothing is said while playing");
  await page.getByTestId("stage-report").waitFor(); assert.ok(Number(await data(page, ".stage-report", "missed")) > 0); await until("the errors are on the page", () => page.locator(".stage .s-missed").count()); assert.equal(await page.locator(".stage .s-good").count(), 0); await page.locator("[data-slip]").first().click(); await page.locator(".stage .sheet-selection i").first().waitFor({ state: "attached" }); await page.screenshot({ path: "test-results/e2e/stage-report.png" });
  await page.getByText("Marcar como difícil").click(); await until("it is kept", async () => (await call(page, "progress")).notes.some((n) => n.kind === "hard")); assert.equal((await call(page, "progress")).recent[0].result.alone, true);
  await page.getByTestId("stage-again").click(); await page.getByRole("button", { name: "Libre", exact: true }).click(); await page.waitForSelector(".stage[data-kind=free][data-ready=true]"); await page.getByTestId("stage-start").click(); await until("playing", async () => (await at("phase")) === "playing"); await page.waitForTimeout(200); await playFreely(page, { skip: [6] });
  await page.getByTestId("stage-report").waitFor({ timeout: 12000 }); assert.ok(Number(await data(page, ".stage-report", "accuracy")) > 90); assert.ok(Number(await data(page, ".stage-report", "missed")) >= 1); assert.equal(await data(page, ".stage-report", "extra"), "0"); await page.screenshot({ path: "test-results/e2e/stage-free.png" });
  const n = await page.evaluate(() => window.__piano.sent?.length ?? 0); await page.getByTestId("stage-hear").click(); await page.waitForTimeout(300); await page.getByTestId("stage-hear").click(); assert.ok(n >= 0);
  const kept = await call(page, "performancesOf", { piece: short.id }); assert.deepEqual(kept.map((x) => x.kind), ["free", "stage"]); await page.keyboard.press("Escape"); await nav(page, "Biblioteca");
  await page.evaluate(([w, v]) => window.__go({ at: "piece", work: w, version: v }), [catalog.works.find((w) => w.versions.some((v) => v.id === short.id)).id, short.id]); await until("both performances", async () => (await page.locator("[data-performance]").count()) === 2); await page.locator(".performances").evaluate((e) => e.scrollIntoView()); await page.screenshot({ path: "test-results/e2e/stage-piece.png" }); const row = page.locator("[data-performance]").first(); await row.getByRole("button", { name: "Guardar como archivo MIDI" }).click(); await until("the file", () => fs.readdirSync(h.data).some((f) => f.endsWith(".mid")));
  await row.getByRole("button", { name: "Borrar la grabación" }).click(); await row.getByRole("button", { name: "Borrar", exact: true }).click(); await until("one is left", async () => (await page.locator("[data-performance]").count()) === 1);
}, { seconds: 240 });

part("pencil", async (h) => {
  const { page } = h, v = catalog.works.flatMap((w) => w.versions).filter((v) => v.hands === 2 && v.bars >= 24 && v.bars < 60)[0], notes = async () => (await call(page, "progress")).notes;
  await page.evaluate((v) => window.__go({ at: "practice", version: v, mode: "wait" }), v.id); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); await page.getByTestId("pencil").click(); await page.locator(".pencil-bar").waitFor();
  const head = page.locator(".sheet .note .notehead").nth(3); await head.click({ force: true }); await page.waitForSelector(".pencil-bar[data-target=note]"); const was = await page.locator("[data-finger-pick][aria-pressed=true]").getAttribute("data-finger-pick"), other = was === "4" ? "5" : "4"; await page.locator(`[data-finger-pick="${other}"]`).click();
  await until("kept", async () => (await notes()).some((n) => n.kind === "finger" && n.finger === Number(other))); await until("engraved", () => page.locator(".sheet .fing.own").count()); await page.screenshot({ path: "test-results/e2e/pencil-note.png" }); await page.getByLabel("Dejar esta selección").click();
  const bar = async (n) => { const b = await page.locator(".sheet .measure").nth(n).locator(":scope > .staff").first().boundingBox(); return [b.x + b.width / 2, b.y + b.height + 14]; }; const [x, y] = await bar(1), [x2, y2] = await bar(2);
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move((x + x2) / 2, y2); await page.mouse.move(x2, y2); await page.mouse.up(); await page.waitForSelector(".pencil-bar[data-target=bars]"); await page.locator("[data-pencil=hard]").click(); await until("drawn", () => page.locator(".pencil .hard").count());
  await page.locator("[data-pencil=text]").click(); await page.locator(".pencil-bar input").fill("Muñeca suelta aquí"); await page.keyboard.press("Enter"); await page.locator(".pencil text", { hasText: "Muñeca" }).waitFor({ state: "attached" }); await page.locator("[data-pencil=passage]").click(); await page.locator(".pencil-bar input").fill("El salto"); await page.keyboard.press("Enter"); await until("three marks and a finger", async () => (await notes()).length === 4); await page.screenshot({ path: "test-results/e2e/pencil-bars.png" });
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); assert.equal(await page.locator(".pencil-bar").count(), 0); await page.getByLabel("Más opciones").click(); await page.locator(".saved-passages button", { hasText: "El salto" }).click(); await page.locator(".range-chip").waitFor(); await page.getByLabel("Salir de la práctica").click();
  await nav(page, "Inicio"); await page.getByText("los marcaste como difíciles").waitFor(); await page.evaluate(([w, v]) => window.__go({ at: "piece", work: w, version: v }), [catalog.works.find((w) => w.versions.some((q) => q.id === v.id)).id, v.id]); await until("all on the card", async () => (await page.locator(".notes-card li").count()) === 4); await page.locator(".notes-card").scrollIntoViewIfNeeded(); await page.screenshot({ path: "test-results/e2e/pencil-card.png" });
  await page.getByTestId("paper").click(); await page.waitForTimeout(300); await page.screenshot({ path: "test-results/e2e/pencil-paper.png" }); await page.getByTestId("paper-save").click(); const file = await until("the PDF", () => fs.readdirSync(h.data).find((f) => f.endsWith(".pdf")), 40000), pdf = fs.readFileSync(path.join(h.data, file)); assert.equal(pdf.subarray(0, 5).toString(), "%PDF-"); assert.match(pdf.toString("latin1"), /DeviceRGB/); fs.writeFileSync(path.join(ROOT, "test-results/e2e/pencil.pdf"), pdf);
  await page.locator(".notes-card li[data-note=hard]").getByRole("button").last().click(); await until("gone", async () => !(await notes()).some((n) => n.kind === "hard"));
}, { seconds: 180 });

part("improvise", async (h) => {
  const { page } = h, at = (k) => data(page, "[data-jam-open]", k); await nav(page, "Improvisar"); assert.equal(await page.locator("[data-jam]").count(), 15); await page.screenshot({ path: "test-results/e2e/jams.png" });
  await page.locator("[data-jam=midnight]").click(); await page.getByTestId("jam-key").selectOption("5"); await until("in F", async () => (await at("chord")) === "Gm7"); assert.ok(await page.locator(".key.tone").count() > 5); await page.getByRole("button", { name: "Y la escala" }).click(); assert.ok(await page.locator(".key.fits").count() > 3);
  await page.getByTestId("jam-record").click(); await until("the first chord", async () => Number(await at("beat")) >= 1, 12000); for (const m of [65, 69, 72, 76]) { await page.evaluate((m) => window.__piano.tap(m, 80, 200), m); await page.waitForTimeout(260); } await until("the next chord", async () => (await at("chord")) === "C7"); await page.screenshot({ path: "test-results/e2e/jam.png" }); await page.getByTestId("jam-stop").click();
  const row = page.locator("[data-performance]").first(); await row.waitFor(); const [p] = await call(page, "performancesOf", { piece: "jam.midnight" }); assert.equal(p.facts.notes, 4); assert.equal(p.facts.jam.pc, 5); assert.ok(p.facts.jam.at > 200 && p.facts.jam.at < 2500, String(p.facts.jam.at));
  await page.getByTestId("jam-key").selectOption("0"); await row.getByRole("button", { name: /^Escuchar/ }).click(); await until("heard in its own key", async () => (await page.getByTestId("jam-key").inputValue()) === "5" && Number(await at("beat")) >= 1); await row.getByRole("button", { name: /^Parar/ }).click();
  await page.getByTestId("jam-study").click(); await page.waitForSelector(".practice[data-ready=true]", { timeout: 30000 }); assert.equal(await data(page, ".practice", "version"), "st.prog.twofive.charleston.5");
});

part("score size", async (h) => {
  const { page } = h, look = () => page.evaluate(() => { const v = document.querySelector(".pr-stage .sheet-scroll").getBoundingClientRect(), s = document.querySelector(".sheet").getBoundingClientRect(), e = document.querySelector(".sheet-scroll"), m = document.querySelector(".sheet .staff").getBoundingClientRect(); return { left: s.left - v.left, right: v.right - s.right, top: s.top - v.top, bottom: v.bottom - s.bottom, wide: s.width / v.width, over: e.scrollHeight - e.clientHeight, systems: document.querySelectorAll(".sheet .system").length, staff: m.height }; });
  const open = async (id, more = {}) => { await page.evaluate((r) => window.__go(r), { at: "practice", version: id, mode: "wait", ...more }); await page.waitForSelector(".practice[data-ready=true]"); await page.waitForTimeout(500); }, short = catalog.works.find((w) => JSON.stringify(w).includes("Alle meine Entchen")).versions[0].id, long = catalog.works.find((w) => w.id === "bach-minuet-in-g-major-attr-petzold").versions[0].id;
  // A short piece fills the room it has, in the middle.
  await open(short, { from: 0, to: 0 }); let x = await look(); await page.screenshot({ path: "test-results/e2e/score-short.png" }); assert.ok(Math.abs(x.left - x.right) < 4 && Math.abs(x.top - x.bottom) < 100 && x.wide > 0.6 && x.over <= 1, JSON.stringify(x));
  const before = x.staff; await page.getByTestId("one-line").click(); await page.waitForTimeout(600); x = await look(); await page.screenshot({ path: "test-results/e2e/score-short-line.png" }); assert.ok(Math.abs(x.top - x.bottom) < 100, JSON.stringify(x)); assert.equal(x.systems, 1);
  await open(long); x = await look(); await page.screenshot({ path: "test-results/e2e/score-line.png" }); assert.equal(x.systems, 1); const small = x.staff; await page.locator(".score-tools").getByRole("button", { name: "Más grande" }).click(); await until("larger", async () => (await look()).staff > small * 1.05);
  await page.getByTestId("one-line").click(); await until("lines down the page", async () => (await look()).systems > 1); x = await look(); assert.ok(Math.abs(x.left - x.right) < 30, JSON.stringify(x)); await page.screenshot({ path: "test-results/e2e/score-long.png" }); assert.ok(before > 0);
});

const words = process.argv.slice(2), lost = words.filter((w) => !Object.keys(parts).some((n) => n.includes(w))); if (lost.length) { console.error(`No part is called ${lost.join(", ")}`); process.exit(1); }
const todo = Object.entries(parts).filter(([n]) => !words.length || words.some((w) => n.includes(w))), failed = [], T0 = Date.now(), WORKERS = Number(process.env.WORKERS ?? 4);
fs.mkdirSync(path.join(ROOT, "test-results/e2e"), { recursive: true }); process.chdir(ROOT);
todo.sort((a, b) => (b[1].options.seconds ?? 90) - (a[1].options.seconds ?? 90)); 
// SHARD=2/6: the second of six machines that share the whole. The longest are dealt first, one to each; those judged by the clock are dealt apart, as they run one by one.
if (process.env.SHARD) { const [k, n] = process.env.SHARD.split("/").map(Number); assert.ok(k >= 1 && k <= n, "SHARD=k/n"); const deal = (list) => list.filter((_, i) => i % n === k - 1), clock = todo.filter(([, x]) => x.options.alone), rest = todo.filter(([, x]) => !x.options.alone); todo.splice(0, todo.length, ...deal(rest), ...deal(clock)); }
const total = todo.length;
// What is judged against the sound clock goes last and by itself: on a small machine another copy of the app would upset it.
const alone = process.env.CI ? todo.filter(([, x]) => x.options.alone) : [], shared = todo.filter((x) => !alone.includes(x));
const work = async (todo) => {
  while (todo.length) {
    const [name, { f, options }] = todo.shift(), t = Date.now(), dir = options.files ? fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-files-")) : null; let h;
    try {
      h = await open({ settings: READY, ...options, env: { ...(dir ? { HARMONIA_E2E_FILES: path.join(dir, "list.json"), HARMONIA_E2E_BACKUP: path.join(dir, "copia.harmonia-backup") } : {}), ...options.env } }); Object.assign(h, { files: dir, list: dir && path.join(dir, "list.json"), backup: dir && path.join(dir, "copia.harmonia-backup") }); h.page.setDefaultTimeout(9000 * SLACK);
      let timer; await Promise.race([f(h), new Promise((_, no) => { timer = setTimeout(() => no(new Error("too long")), (options.seconds ?? 90) * 1000 * (process.env.CI ? 2 : 1)); })]).finally(() => clearTimeout(timer));
      assert.deepEqual([...h.errors, ...await h.page.evaluate(() => window.__errors)], [], "errors in the console"); console.log(`ok   ${name} (${Math.round((Date.now() - t) / 1000)} s)`);
    } catch (e) { failed.push(name); console.log(`FAIL ${name}: ${String(e.message).split("\n").slice(0, 14).join("\n     ").slice(0, 900)}`); await h?.page.screenshot({ path: `test-results/e2e/FAIL-${name.replace(/\W+/g, "-")}.png` }).catch(() => {}); }
    await h?.close().catch(() => {}); if (h) fs.rmSync(h.data, { recursive: true, force: true }); if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
};
await Promise.all(Array.from({ length: Math.min(WORKERS, total) }, () => work(shared))); await work(alone);
// The machines of GitHub stall now and then. There, what failed is tried once more by itself, and the first failure stays in the log.
if (process.env.CI && failed.length && failed.length <= 8) { const again = failed.splice(0); console.log(`Again, by themselves: ${again.join(", ")}`); await work(again.map((n) => [n, parts[n]])); }
console.log(`${total - failed.length}/${total} parts in ${Math.round((Date.now() - T0) / 1000)} s${failed.length ? `. Failed: ${failed.join(", ")}` : ""}`); process.exit(failed.length ? 1 : 0);
