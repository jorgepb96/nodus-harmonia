import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildModel } from "../src/engine/model";
import { playedRange } from "../src/engine/sheet";
import { LESSONS } from "../src/music/course";
test("every passage of the course is played from its first bar to its last, with notes for the hands it asks for", async () => {
  const [{ default: create }, { VerovioToolkit }] = await Promise.all([import("verovio/wasm"), import("verovio/esm")]), tk = new VerovioToolkit(await create({ print() {}, printErr() {} } as never) as never), open = new Map<string, ReturnType<typeof buildModel>>(), bad: string[] = [];
  for (const l of LESSONS) for (const s of l.steps) if (s.do === "piece") {
    let m = open.get(s.version); if (!m) { const b = fs.readFileSync(`public/library/scores/${s.version}.mxl`); assert.ok(tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)); m = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch); open.set(s.version, m); }
    if (s.from === 1 && s.to >= m.writtenMeasures) continue; // All of it, as it is played.
    const r = playedRange(m, s.from - 1, s.to - 1), w = m.measures.slice(r.from, r.to + 1).map((x) => x.written + 1);
    if (Math.min(...w) !== s.from || Math.max(...w) !== s.to) bad.push(`${l.id}: ${s.from}–${s.to} plays ${w.join(",")} of ${m.measures.map((x) => x.written + 1).slice(Math.max(0, r.from - 4), r.to + 3).join(",")}`);
    for (const h of s.hands ?? ["R", "L"]) if (!m.notes.some((n) => n.hand === h && n.m >= r.from && n.m <= r.to)) bad.push(`${l.id}: nothing for ${h}`);
  }
  assert.deepEqual(bad, []);
});
