/**
 * The README pictures, taken in the real app with an invented pupil and a simulated piano.
 *   npm run build && node scripts/screenshots.mjs [names]     writes docs/screenshots/readme-*.png
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { open, playInTime, ROOT } from "./e2e-lib.mjs";

const DAY = 864e5, today = new Date().setHours(0, 0, 0, 0), noon = (k) => today - k * DAY + 12 * 36e5, OUT = path.join(ROOT, "docs/screenshots");
const day = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const works = JSON.parse(fs.readFileSync(path.join(ROOT, "public/library/catalog.json"), "utf8")).works, first = (id) => works.find((w) => w.id === id).versions[0];
const GREENSLEEVES = first("greensleeves"), ELISE = works.find((w) => w.id === "beethoven-fur-elise").versions[1], ODE = first("beethoven-ode-to-joy"), MINUET = first("bach-minuet-in-g-major-attr-petzold"), GYMNOPEDIE = first("satie-gymnopedie-no-1");

/** Six weeks of practice, written into the data of a throwaway profile. */
function sixWeeks(data, lessons) {
  const db = new DatabaseSync(path.join(data, "harmonia.db")), session = db.prepare("INSERT INTO sessions(piece,at,result) VALUES(?,?,?)"), piece = db.prepare("INSERT INTO pieces(piece,favourite,best,stars,plays,seconds,last,speed) VALUES(?,?,?,?,?,?,?,?)"), review = db.prepare("INSERT INTO reviews VALUES(?,?,?,?,0,?)");
  const starsOf = (s) => s >= 93 ? 5 : s >= 80 ? 4 : s >= 70 ? 3 : s >= 60 ? 2 : 0;
  const pass = (v, ago, accuracy, stars, bad = [], hands = ["R", "L"]) => session.run(v.id, noon(ago), JSON.stringify({ mode: "tempo", hands, speed: 0.8, from: 0, to: v.bars - 1, total: v.bars * 8, hit: Math.round(v.bars * 8 * accuracy / 100), missed: 0, wrong: 0, accuracy, rhythm: accuracy - 4, dynamics: null, pedal: null, score: accuracy, stars, biasMs: 5, bars: Array.from({ length: v.bars }, (_, i) => ({ written: i, hit: bad.includes(i) ? 3 : 8, total: 8, wrong: 0, offMs: 0 })), seconds: 90, whole: true }));
  pass(ODE, 38, 71, starsOf(71)); pass(ODE, 33, 92, starsOf(92)); pass(ODE, 27, 98, starsOf(98)); pass(GREENSLEEVES, 30, 62, starsOf(62)); pass(GREENSLEEVES, 12, 97, starsOf(97)); pass(MINUET, 20, 66, starsOf(66)); pass(MINUET, 8, 88, starsOf(88)); pass(ELISE, 9, 58, starsOf(58)); pass(ELISE, 1, 84, starsOf(84), [4, 5]); pass(GYMNOPEDIE, 3, 73, starsOf(73));
  piece.run(ODE.id, 0, 98, starsOf(98), 9, 1500, noon(27), 1); piece.run(GREENSLEEVES.id, 1, 97, starsOf(97), 8, 2100, noon(12), 0.8); piece.run(MINUET.id, 1, 88, starsOf(88), 11, 2700, noon(8), 0.7); piece.run(ELISE.id, 1, 84, starsOf(84), 6, 1800, noon(1), 0.8); piece.run(GYMNOPEDIE.id, 0, 73, starsOf(73), 3, 900, noon(3), 0.6);
  review.run(ODE.id, 2, today + 6 * DAY, noon(10), noon(27)); review.run(GREENSLEEVES.id, 0, today - DAY, noon(12), noon(12));
  const lesson = db.prepare("INSERT INTO lessons VALUES(?,?,?)"); lessons.forEach((id, i) => lesson.run(id, noon(40 - i), i % 5 === 3 ? 4 : i % 7 === 5 ? 3 : 5));
  const exercise = db.prepare("INSERT INTO exercises VALUES(?,?,?,?,?,?,?)"); for (const [type, level, right, total, best] of [["find", 1, 58, 60, 100], ["find", 2, 41, 50, 90], ["treble", 1, 47, 50, 100], ["bass", 1, 31, 50, 70], ["rhythm", 1, 44, 50, 100]]) exercise.run(type, level, right, total, best, total / 10, noon(2));
  const days = db.prepare("INSERT INTO days VALUES(?,?)"), levels = db.prepare("INSERT INTO levels VALUES(?,?)");
  for (let k = 41; k >= 1; k--) {
    if (new Date(noon(k)).getDay() % 6 !== 0) days.run(day(noon(k)), 780 + ((k * 137) % 900));
    if (k % 3 === 0) levels.run(day(noon(k)), JSON.stringify({ overall: 3.1 - k * 0.04, right: 3.4 - k * 0.04, left: 2.6 - k * 0.03, reading: 2.9 - k * 0.035, rhythm: 3 - k * 0.04 }));
  }
  days.run(day(today), 540); db.close();
}

/** The first pass was a month ago, as it would be for a real pupil. */
function firstTimeAgo(data, days) {
  const db = new DatabaseSync(path.join(data, "harmonia.db")), row = db.prepare("SELECT data FROM takes WHERE piece=? AND slot='first'").get(GREENSLEEVES.id);
  db.prepare("UPDATE takes SET data=? WHERE piece=? AND slot='first'").run(JSON.stringify({ ...JSON.parse(row.data), at: noon(days) }), GREENSLEEVES.id); db.close();
}

const version = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const h = await open({ width: 1440, height: 900, settings: { onboarded: true, language: "en", notes: "letters", theme: "light", experience: "some", goalMinutes: 20, seenVersion: version } }), { page } = h, wanted = process.argv.slice(2);
page.setDefaultTimeout(15000);
const go = async (route, wait) => { await page.evaluate((r) => window.__go(r), route); await page.waitForSelector(wait); await page.waitForTimeout(900); };
const want = (name) => !wanted.length || wanted.includes(name);
const shot = async (name) => { await page.mouse.move(2, 899); await page.waitForTimeout(350); await page.screenshot({ path: path.join(OUT, `readme-${name}.png`) }); console.log(name); };
const restart = async () => { await page.reload(); await page.waitForSelector(".app"); await page.evaluate(() => window.__piano.plug()); await page.waitForTimeout(1200); };
const set = async (s) => { await page.evaluate((s) => window.harmonia.call("settingsSet", s), s); await restart(); };
const scroll = (selector) => page.locator(selector).first().evaluate((x) => { const c = document.querySelector(".content"); c.scrollTop += x.getBoundingClientRect().top - c.getBoundingClientRect().top - 24; });
try {
  await go({ at: "course" }, "[data-lesson]"); const ids = await page.locator("[data-lesson]").evaluateAll((l) => l.map((x) => x.dataset.lesson));
  sixWeeks(h.data, ids.slice(0, 26)); await restart();
  if (want("home")) { await shot("home"); }
  for (const id of ["vibration", "pitch", "duration-intensity", "timbre", "tuning", "note-names", "staff"]) await page.evaluate((id) => window.harmonia.call("theoryRead", { id, done: true }), id);
  if (want("course")) { await go({ at: "course" }, "[data-lesson]"); await shot("course"); }
  if (want("lesson")) { await go({ at: "lesson", id: "fingers" }, ".lesson"); await shot("lesson"); }
  if (want("theory")) { await go({ at: "theory", topic: "inversions" }, "[data-reading=inversions]"); await page.locator(".staff-figure[data-ready=true]").first().waitFor(); await page.getByTestId("figure-keys").first().click(); await page.locator("[data-figure]").first().scrollIntoViewIfNeeded(); await shot("theory"); }
  if (want("exercises")) { await go({ at: "exercises" }, "[data-exercise]"); await shot("exercises"); }
  if (want("technique")) { await go({ at: "technique" }, ".page"); await shot("technique"); }
  if (want("library")) { await go({ at: "library" }, ".piece-card"); await page.getByLabel("Sort by").selectOption("popular"); await page.waitForTimeout(1500); await shot("library"); }
  if (want("piano")) { await go({ at: "settings", tab: "piano" }, "[data-tab=piano]"); await shot("piano"); }
  if (want("tutor")) { await set({ ai: { remoteEnabled: true, profiles: { custom: { baseUrl: "http://127.0.0.1:9/v1", models: ["local-model"] } }, composer: null, tutor: null } }); await go({ at: "tutor" }, ".idea textarea"); await page.locator(".idea textarea").fill("Reading the left hand"); await shot("tutor"); }
  const play = async (v, o, seconds, skip) => { await go({ at: "practice", version: v.id, mode: "tempo", ...o }, ".practice[data-ready=true]"); await page.getByTestId("play").click(); const playing = playInTime(page, { seconds, skip }); return playing; };
  if (want("practice")) { await set({ view: "both", fingers: "keys" }); play(ELISE, { speed: 0.6 }, 40, 9).catch(() => {}); // Cut short by the next reload.
    await page.waitForSelector(".practice[data-active=true]"); await page.waitForTimeout(13500); await page.screenshot({ path: path.join(OUT, "readme-practice.png") }); console.log("practice"); }
  if (want("falling")) { await set({ view: "falling", theme: "dark" }); play(GYMNOPEDIE, { speed: 0.9 }, 40, 0).catch(() => {}); await page.waitForSelector(".practice[data-active=true]"); await page.waitForTimeout(14000); await page.screenshot({ path: path.join(OUT, "readme-falling.png") }); console.log("falling"); }
  if (want("result") || want("before-now") || want("progress")) {
    await set({ view: "score", theme: "light" });
    for (const skip of [4, 23]) { await restart(); if (skip === 23) firstTimeAgo(h.data, 30); await play(GREENSLEEVES, { speed: 1.5 }, 90, skip); await page.waitForSelector("dialog[open]"); if (skip === 23) { await page.waitForTimeout(1200); await shot("result"); } }
    await restart(); await go({ at: "piece", work: "greensleeves", version: GREENSLEEVES.id }, ".before-now"); await shot("piece");
    await go({ at: "progress" }, ".next-goal"); await shot("progress"); await scroll("section:has(> .skills)"); await shot("skills");
  }
  // 1600 pixels wide, as in the rest of the family.
  await h.app.evaluate(({ nativeImage }, files) => { const fs = process.getBuiltinModule("node:fs"); for (const f of files) { const i = nativeImage.createFromPath(f); if (i.getSize().width > 1600) fs.writeFileSync(f, i.resize({ width: 1600, quality: "best" }).toPNG()); } }, fs.readdirSync(OUT).filter((f) => /^readme-(?!banner).*\.png$/.test(f)).map((f) => path.join(OUT, f)));
  if (h.errors.length) console.log("errors", h.errors);
} finally { await h.close(); fs.rmSync(h.data, { recursive: true, force: true }); }
