/** The browser edition: the same app with its own way of keeping things, in `dist-web`. Any static host serves it. */
import { defineConfig, mergeConfig, type Plugin } from "vite";
import { cpSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import base from "./vite.config";

const web: Plugin = {
  name: "web-edition", enforce: "pre",
  resolveId(id, from) { const m = ({ "node:sqlite": "sqlite", "node:fs": "sqlite", "node:path": "path", "node:crypto": "crypto" } as Record<string, string>)[id]; return m && from?.replace(/\\/g, "/").endsWith("electron/store.ts") ? path.resolve(`src/web/${m}.ts`) : undefined; },
  transformIndexHtml: { order: "pre", handler: (h) => h.replace("/src/main.tsx", "/src/web/main.tsx").replace(" ws://127.0.0.1:5173", "").replace("frame-src 'none'", "frame-src 'none'; manifest-src 'self'").replace("<title>", '<link rel="manifest" href="./manifest.webmanifest"/><link rel="icon" href="./icon-192.png"/><link rel="apple-touch-icon" href="./icon-192.png"/><meta name="theme-color" content="#632bcf"/><meta name="apple-mobile-web-app-capable" content="yes"/><title>') },
  writeBundle(o) {
    const out = o.dir!, all = (d: string): string[] => readdirSync(path.join(out, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(`${d}${e.name}/`) : [`${d}${e.name}`]));
    for (const f of ["manifest.webmanifest", "icon-192.png", "icon-512.png"]) cpSync(path.join("web", f), path.join(out, f));
    const files = all(""), media = files.filter((f) => /^(library\/(scores|art)|piano|voice)\//.test(f)), shell = ["./", ...files.filter((f) => !media.includes(f) && !/^(pdf|sw\.js|media\.json|\.)/.test(f) && !/ort-wasm|pdf\.worker|omr\.worker/.test(f))];
    writeFileSync(path.join(out, "media.json"), JSON.stringify(media));
    writeFileSync(path.join(out, "sw.js"), readFileSync("web/sw.js", "utf8").replace("__BUILD__", createHash("sha256").update(shell.map((f) => (f === "./" ? "" : f + readFileSync(path.join(out, f)).length)).join()+readFileSync(path.join(out, "index.html"))).digest("hex").slice(0, 12)).replace("__SHELL__", JSON.stringify(shell)));
  },
};
export default mergeConfig(base, defineConfig({ plugins: [web], define: { "process.pid": "1" }, build: { outDir: "dist-web", target: ["chrome111", "edge111", "firefox113", "safari16.4"] } }));
