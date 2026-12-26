import { contextBridge, ipcRenderer } from "electron";
import type { HarmoniaApi } from "../shared/api";
const plain = (e: unknown) => new Error(String((e as Error)?.message ?? e).replace(/^Error invoking remote method '[^']+': (?:[A-Za-z]*Error: )?/, ""));
// A call left unanswered because the app is closing is not a failure to report.
let leaving = false;
ipcRenderer.on("harmonia:closing", () => { leaving = true; });
window.addEventListener("pagehide", () => { leaving = true; });
// Whose window this is. After a change of profile it is about to be replaced, and says nothing more.
const profile: unknown = ipcRenderer.sendSync("harmonia:profile");
const api: HarmoniaApi = {
  call: (command, ...args) => ipcRenderer.invoke("harmonia:call", command, args[0], profile).catch((e) => {
    if (/harmonia:other-profile/.test(String(e?.message ?? e))) return new Promise<never>(() => {});
    if (leaving && /reply was never sent/i.test(String(e?.message ?? e))) return new Promise<never>(() => {});
    throw plain(e);
  }),
  onChange: (listener) => {
    const h = (_: unknown, scope: "updates" | "announcements" | "data" | "reader" | "sync") => listener(scope);
    ipcRenderer.on("harmonia:changed", h);
    return () => void ipcRenderer.removeListener("harmonia:changed", h);
  },
};
contextBridge.exposeInMainWorld("harmonia", api);
