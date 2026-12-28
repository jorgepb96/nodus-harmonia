import test from "node:test";
import assert from "node:assert/strict";
import { lessonStars, starsOf, withRhythm } from "../shared/stars";
test("half stars fill the gaps and nobody loses a whole one", () => {
  const got = Object.fromEntries([0, 40, 50, 60, 65, 70, 75, 80, 87, 93, 100].map((n) => [n, starsOf(n)])); assert.deepEqual(got, { 0: 0, 40: 1, 50: 1.5, 60: 2, 65: 2.5, 70: 3, 75: 3.5, 80: 4, 87: 4.5, 93: 5, 100: 5 });
  for (let n = 0; n <= 100; n++) { const whole = n >= 93 ? 5 : n >= 80 ? 4 : n >= 70 ? 3 : n >= 60 ? 2 : n >= 40 ? 1 : 0; assert.equal(Math.floor(starsOf(n)), whole, String(n)); assert.ok(Number.isInteger(lessonStars(n / 100)), "lessons stay whole"); }
  assert.equal(withRhythm(4.5, 65), 4); assert.equal(withRhythm(4.5, 90), 4.5); assert.equal(withRhythm(5, null), 5);
});
