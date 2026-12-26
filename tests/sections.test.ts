import { test } from "node:test";
import assert from "node:assert/strict";
import { arrange, IN_BAR, moved, SECTIONS, sectionOf } from "../src/sections.ts";
import { heldOf, spanOf } from "../src/engine/span.ts";
import { isBlack, whiteIndex } from "../src/music/theory.ts";

test("sections: a saved order is kept, what is unknown goes and what is new comes last", () => {
  const all = SECTIONS.map((s) => s.id); assert.deepEqual(arrange([]), all); assert.equal(IN_BAR, 3);
  const mine = arrange(["theory", "gone", "home", "theory"]); assert.deepEqual(mine.slice(0, 3), ["theory", "home", "course"]); assert.equal(mine.length, all.length); assert.deepEqual([...mine].sort(), [...all].sort());
});
test("sections: one moves to the place of another, up or down", () => {
  const o = arrange([]); assert.deepEqual(moved(o, "exercises", "course").slice(0, 4), ["home", "exercises", "course", "library"]); assert.deepEqual(moved(o, "home", "library").slice(0, 3), ["course", "library", "home"]); assert.deepEqual(moved(o, "home", "home"), o);
  assert.equal(sectionOf("piece"), "library"); assert.equal(sectionOf("lesson"), "course"); assert.equal(sectionOf("theory"), "theory");
});
test("keyboard on a phone: what is played, with keys a finger can press", () => {
  const n = (s: { low: number; high: number }) => whiteIndex(s.high) - whiteIndex(s.low) + 1;
  const few = spanOf([60, 62, 64], 361, 40, 26); assert.ok(few.low < 60 && few.high > 64); assert.ok(few.key >= 36, String(few.key)); assert.ok(n(few) <= 9);
  for (const notes of [[61, 63], [21], [108], [66, 70, 73], [48, 60, 76]]) { const s = spanOf(notes, 361, 40, 26); assert.ok(!isBlack(s.low) && !isBlack(s.high) && s.low >= 21 && s.high <= 108); for (const m of notes) assert.ok(m >= s.low && m <= s.high); }
  // A whole piece does not fit: it is wider than the screen and keeps a key that can be pressed.
  const wide = spanOf([33, 88], 361, 40, 26, [21, 108], 6); assert.equal(wide.key, 26); assert.ok(n(wide) * wide.key > 361);
  // Unless both hands need more keys at once than would fit.
  const far = spanOf([33, 88], 361, 40, 26, [21, 108], 20); assert.ok(far.key < 26 && far.key * 21 <= 361.01);
  assert.equal(heldOf([[60], [60, 64, 67], [60, 72]]), 5); assert.equal(heldOf([]), 0);
});
