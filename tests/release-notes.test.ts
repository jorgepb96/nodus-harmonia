import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

test("the description of the release can be written, or the release would stop half way", () => {
  const text = execFileSync(process.execPath, ["scripts/generate-release-notes.mjs"], { encoding: "utf8" });
  assert.match(text, /^# Nodus Harmonia \d+\.\d+\.\d+/); assert.ok(text.split("\n- ").length > 1);
});
