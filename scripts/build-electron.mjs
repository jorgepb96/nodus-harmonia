import { build } from "esbuild";
export const buildElectron = () => build({
  entryPoints: ["electron/main.ts", "electron/preload.ts"],
  outdir: "dist-electron", bundle: true, platform: "node", format: "cjs",
  outExtension: { ".js": ".cjs" }, packages: "external", sourcemap: true,
});
if (process.argv[1]?.endsWith("build-electron.mjs")) await buildElectron();
