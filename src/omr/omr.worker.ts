/** Reads printed scores away from the window: finding the staves and recognising them takes seconds. */
import * as ort from "onnxruntime-web/wasm";
import glue from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { readPage, type Grey } from "./page.ts";
import { Reader } from "./reader.ts";
import type { Token } from "./vocabulary.ts";
export type Said = { kind: "page"; page: number; systems: number; staves: number; others: number } | { kind: "system"; done: number; of: number } | { kind: "done"; systems: Token[][]; others: number } | { kind: "error"; message: string };
const say = (m: Said) => self.postMessage(m);
self.onmessage = async (e: MessageEvent<{ pages: Grey[]; models: string }>) => {
  try {
    const images: Uint8Array[] = []; let others = 0; e.data.pages.forEach((p, i) => { const r = readPage(p); images.push(...r.images); others += r.others; say({ kind: "page", page: i, systems: r.images.length, staves: r.staves, others: r.others }); });
    if (!images.length) { say({ kind: "done", systems: [], others }); return; }
    ort.env.wasm.wasmPaths = { mjs: new URL(glue, self.location.href).href, wasm: new URL(wasm, self.location.href).href }; ort.env.wasm.numThreads = typeof SharedArrayBuffer !== "undefined" ? Math.max(1, Math.min(6, navigator.hardwareConcurrency - 2)) : 1; ort.env.logLevel = "error";
    const model = async (n: string) => ort.InferenceSession.create(new Uint8Array(await (await fetch(`${e.data.models}${n}.onnx`)).arrayBuffer())), reader = new Reader(ort, await model("encoder"), await model("decoder")), systems: Token[][] = [];
    for (const im of images) { systems.push(await reader.read(im)); say({ kind: "system", done: systems.length, of: images.length }); }
    say({ kind: "done", systems, others });
  } catch (x) { say({ kind: "error", message: x instanceof Error ? x.message : String(x) }); }
};
