/** Opens the built app with a data folder of its own and a simulated piano. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron } from "playwright-core";
import electron from "electron";

export const ROOT = path.resolve(import.meta.dirname, "..");
/** Runs in the page: a USB piano that is only in memory. `__piano` presses its keys. */
export function fakeMidi() {
  const port = (id, name, type) => ({ id, name, manufacturer: "Simulated", type, state: "connected", connection: "closed", onmidimessage: null, open() { this.connection = "open"; return Promise.resolve(this); }, close() { this.connection = "closed"; return Promise.resolve(this); }, sent: [], send(d) { this.sent.push([...d]); }, clear() {}, addEventListener(t, f) { if (t === "midimessage") this.onmidimessage = f; }, removeEventListener() { this.onmidimessage = null; } });
  const access = { inputs: new Map(), outputs: new Map(), onstatechange: null, sysexEnabled: false, addEventListener(t, f) { this.onstatechange = f; }, removeEventListener() {} };
  const changed = (p) => access.onstatechange?.({ port: p });
  const P = {
    in: port("in-1", "Simulated Piano", "input"), out: port("out-1", "Simulated Piano", "output"),
    plug() { this.in.state = this.out.state = "connected"; access.inputs.set("in-1", this.in); access.outputs.set("out-1", this.out); changed(this.in); changed(this.out); },
    unplug() { this.in.state = this.out.state = "disconnected"; this.in.connection = this.out.connection = "closed"; access.inputs.delete("in-1"); access.outputs.delete("out-1"); changed(this.in); changed(this.out); },
    at: 0, raw(...d) { this.in.onmidimessage?.({ data: new Uint8Array(d), timeStamp: this.at || performance.now() }); },
    /** `at` is when the key went down: a real piano says so too, however late the page gets round to it. */
    on(m, v = 80, at = 0) { this.at = at; this.raw(0x90, m, v); this.at = 0; }, off(m) { this.raw(0x80, m, 0); }, pedal(d) { this.raw(0xb0, 64, d ? 127 : 0); },
    tap(m, v = 80, ms = 60) { this.on(m, v); setTimeout(() => this.off(m), ms); },
  };
  // The clicks of the metronome, for whoever has to come in with them.
  const start = OscillatorNode.prototype.start; window.__clicks = []; OscillatorNode.prototype.start = function (at = 0) { window.__clicks.push({ ctx: this.context, at }); return start.call(this, at); };
  window.__piano = P; window.__errors = []; window.__probe = (s) => { window.__s = s; }; window.__router = (go) => { window.__go = go; };
  window.addEventListener("error", (e) => window.__errors.push(e.message)); window.addEventListener("unhandledrejection", (e) => window.__errors.push(String(e.reason?.message ?? e.reason)));
  Object.defineProperty(navigator, "requestMIDIAccess", { value: async () => access, configurable: true });
}
export async function open({ data = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-e2e-")), settings, piano = true, env = {}, width = 1360, height = 860, executablePath = process.env.HARMONIA_E2E_EXECUTABLE || electron, args = ["--use-mock-keychain", "--disable-backgrounding-occluded-windows", ...(process.platform === "linux" ? ["--no-sandbox"] : []), ...(process.env.HARMONIA_E2E_EXECUTABLE ? [] : [ROOT])] } = {}) {
  const e = { ...process.env, HARMONIA_E2E: "1", HARMONIA_E2E_HIDDEN: "1", HARMONIA_USER_DATA: data, HARMONIA_E2E_SAVE: data, HARMONIA_DISABLE_UPDATES: "1", HARMONIA_DISABLE_ANNOUNCEMENTS: "1", ...env };
  delete e.ELECTRON_RUN_AS_NODE; for (const k of Object.keys(e)) if (e[k] === undefined) delete e[k];
  const app = await _electron.launch({ executablePath, args, env: e }), page = await app.firstWindow(), errors = [];
  page.on("pageerror", (x) => errors.push(x.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await app.evaluate(({ BrowserWindow }, s) => { BrowserWindow.getAllWindows()[0].setContentSize(...s); }, [width, height]);
  await page.waitForFunction(() => window.harmonia); if (settings) await page.evaluate((s) => window.harmonia.call("settingsSet", s), settings);
  await page.addInitScript(fakeMidi); await page.reload(); await page.waitForSelector(".app,.onboarding", { timeout: 20000 });
  if (piano) await page.evaluate(() => window.__piano.plug());
  return { app, page, errors, data, close: async () => { await app.close(); } };
}
/** Presses what the app is waiting for, as a pupil following the guide would. */
export async function playGuided(page, { max = 4000, wrongEvery = 0 } = {}) {
  return page.evaluate(async ({ max, wrongEvery }) => {
    const el = document.querySelector(".practice"); let n = 0;
    while (el.isConnected && el.dataset.running === "true" && n < max) {
      const next = el.dataset.next.split(",").filter(Boolean).map(Number), before = el.dataset.next + el.dataset.hit;
      if (!next.length) { await new Promise((r) => setTimeout(r, 15)); if (++n > max) break; continue; }
      if (wrongEvery && n % wrongEvery === wrongEvery - 1) window.__piano.tap(next[0] === 108 ? 107 : next[0] + 1, 70, 5);
      for (const m of next) window.__piano.on(m, 78);
      for (let i = 0; i < 40 && el.dataset.next + el.dataset.hit === before && el.dataset.running === "true"; i++) await new Promise((r) => setTimeout(r, 4));
      for (const m of next) window.__piano.off(m); n++;
    }
    return n;
  }, { max, wrongEvery });
}
/** Plays in time from the count-in to the end, `off` ms late and leaving out one note in `skip`. The Macs of CI have no sound card and their sound clock, which leads, falls far behind: there it may take much longer. */
export async function playInTime(page, { off = 0, skip = 0, vel = 80, seconds = process.env.CI ? 240 : 90 } = {}) {
  return page.evaluate(async ({ off, skip, vel, seconds }) => {
    const s = window.__s, done = new Set(), t0 = performance.now(); let n = 0, judge = s.judge;
    while (performance.now() - t0 < seconds * 1000 && (s.active || performance.now() - t0 < 400) && window.__s === s) {
      const j = s.judge;
      if (j !== judge) { judge = j; done.clear(); }
      if (j && s.running) for (const x of j.expected) {
        if (done.has(x)) continue;
        const wait = (x.ms - s.position) / s.options.speed + s.options.latencyMs + off;
        if (wait > 12) break;
        done.add(x); n++;
        if (skip && n % skip === 0) continue;
        window.__piano.on(x.midi, vel); setTimeout(() => window.__piano.off(x.midi), Math.max(25, (x.dms * (x.art === "short" ? 0.45 : 0.9)) / s.options.speed));
      }
      await new Promise((r) => setTimeout(r, 4));
    }
    return n;
  }, { off, skip, vel, seconds });
}
/** Chooses in one of the app's own lists; without values, empties it. */
export async function choose(page, id, ...values) {
  await page.locator(`[data-ask=${id}]`).click(); const list = page.locator(".options:popover-open").last(); await list.waitFor();
  for (const v of values.length ? values : [""]) await list.locator(`[data-value="${v}"]`).click();
  if (await list.count() && (await list.getAttribute("class")).includes("many")) { await page.keyboard.press("Escape"); } await page.waitForFunction((id) => document.querySelector(`[data-ask=${id}]`).getAttribute("aria-expanded") !== "true", id);
}
