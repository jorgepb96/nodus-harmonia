import { defineConfig, type Plugin } from "vite";
import { cpSync, existsSync, createReadStream } from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";

/** The page's policy forbids inline scripts, which hot reloading needs: relaxed only while developing. */
const devPolicy: Plugin = {
  name: "dev-csp",
  apply: "serve",
  transformIndexHtml: (html) => html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"),
};
/** What PDF.js needs beside its code, served from the app itself: decoders, character maps and the standard fonts. */
const PDF = { wasm: "wasm", cmaps: "cmaps", fonts: "standard_fonts" } as Record<string, string>;
const pdfAssets: Plugin = {
  name: "pdf-assets",
  configureServer: (s) => { s.middlewares.use((q, r, next) => { const m = /^\/pdf\/(\w+)\/([\w.-]+)$/.exec(q.url ?? ""), f = m && PDF[m[1]] ? path.resolve("node_modules/pdfjs-dist", PDF[m[1]], m[2]) : ""; if (f && existsSync(f)) createReadStream(f).pipe(r); else next(); }); },
  writeBundle: (o) => { for (const [to, from] of Object.entries(PDF)) cpSync(path.resolve("node_modules/pdfjs-dist", from), path.join(o.dir!, "pdf", to), { recursive: true }); },
};
export default defineConfig({
  base: "./",
  plugins: [react(), devPolicy, pdfAssets],
  worker: { format: "es" },
  build: { target: "chrome140", chunkSizeWarningLimit: 9000 },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
