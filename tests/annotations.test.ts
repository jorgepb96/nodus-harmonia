import test from "node:test";
import assert from "node:assert/strict";
import { hardDue, hardTurns, type Annotation } from "../shared/annotations";
const day = (n: number) => new Date(2026, 0, n, 12).getTime(), note: Annotation = { id: "n", piece: "a", at: day(1), kind: "hard", from: 2, to: 3 };
const pass = (n: number, hit = 10, o: { bars?: number[]; off?: number; piece?: string } = {}) => ({ piece: o.piece ?? "a", at: day(n), result: { hands: ["R"], bars: (o.bars ?? [1, 2, 3, 4]).map((written) => ({ written, hit, total: 10, wrong: 0, off: o.off ?? 0 })) } });
test("a hard bar comes back at once, and later and later each day it goes well", () => {
  assert.equal(hardDue([note], [], day(1))?.note.id, "n"); const one = hardTurns([note], [pass(1), pass(1)])[0]; assert.equal(one.good, 1); assert.equal(hardDue([note], [pass(1)], day(3)), undefined); assert.ok(hardDue([note], [pass(1)], day(4)));
  assert.equal(hardTurns([note], [pass(1), pass(4)])[0].good, 2); assert.equal(hardDue([note], [pass(1), pass(4)], day(10)), undefined); assert.ok(hardDue([note], [pass(1), pass(4)], day(11)));
});
test("a bad day brings it back; what does not cover the bars, or is off the beat, does not count", () => {
  assert.equal(hardTurns([note], [pass(1), pass(4, 5)])[0].good, 0); assert.equal(hardTurns([note], [pass(1, 10, { bars: [1, 2] })])[0].good, 0); assert.equal(hardTurns([note], [pass(1, 10, { off: 6 })])[0].good, 0); assert.equal(hardTurns([note], [pass(1, 10, { piece: "b" })])[0].good, 0);
  assert.equal(hardTurns([note], [pass(4, 5), pass(4)])[0].good, 1, "the same day, the good one is what stays");
});
