import test from "node:test";
import { Player } from "../src/engine/player.ts";

test("the default clock runs where timers refuse to be called as methods, as in a browser", () => {
  const set = globalThis.setInterval, clear = globalThis.clearInterval;
  const strict = (f: unknown) => function (this: unknown, ...a: unknown[]) { if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation"); return (f as (...x: unknown[]) => unknown)(...a); };
  globalThis.setInterval = strict(set) as never; globalThis.clearInterval = strict(clear) as never;
  try { const p = new Player({ now: () => 0, play() {}, click() {}, silence() {} } as never), any = p as unknown as { every: (f: () => void, ms: number) => never; clear: (t: never) => void }; any.clear(any.every(() => {}, 1000)); } finally { globalThis.setInterval = set; globalThis.clearInterval = clear; }
});
