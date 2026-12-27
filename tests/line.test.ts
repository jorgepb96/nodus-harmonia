import test from "node:test";
import assert from "node:assert/strict";
import { stopsOf } from "../src/engine/sheet";
import { score } from "./helpers";

test("the line has a place at the beginning of every bar, also where nothing is played", () => {
  // At 120, a bar lasts two seconds: notes, a silent bar, a bar that begins with a rest, and another that is silent to the end.
  const s = stopsOf(score({ R: "C4:1 D4:3 | -:4 | -:2 E4:2 | -:4" }));
  assert.deepEqual(s.map((x) => [x.ms, x.m, x.step !== null]).slice(0, 5), [[0, 0, true], [500, 0, true], [2000, 1, false], [4000, 2, false], [5000, 2, true]]);
});
