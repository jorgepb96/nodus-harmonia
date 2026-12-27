/** What goes inside the iPhone and iPad app: the browser edition, with the piano recordings in a format those devices open. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const out = path.resolve("dist-ios");
execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "-c", "vite.web.config.ts", "--outDir", "dist-ios", "--emptyOutDir"], { stdio: "inherit", env: { ...process.env, VITE_SOUNDS: "m4a" } });
for (const [kind, rate] of [["piano", "128000"], ["voice", "48000"]]) for (const dir of fs.readdirSync(path.join(out, kind))) { const at = path.join(out, kind, dir); if (!fs.statSync(at).isDirectory()) continue;
  for (const f of fs.readdirSync(at).filter((x) => x.endsWith(".ogg"))) { const from = path.join(at, f); execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", rate, from, from.replace(/ogg$/, "m4a")]); fs.rmSync(from); } }
for (const f of ["sw.js", "media.json", "manifest.webmanifest"]) fs.rmSync(path.join(out, f), { force: true }); // An installed app has everything already.
execFileSync("sips", ["-z", "512", "512", "build/icon.png", "--out", path.join(out, "now-playing.png")], { stdio: "ignore" }); // The picture of what is playing.
console.log(fs.readdirSync(out).join(" "));
