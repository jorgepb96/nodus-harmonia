import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { sha256 } from "../src/web/crypto";
test("the browser names imported scores as the desktop does", () => { for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 70001]) { const d = new Uint8Array(n).map((_, i) => (i * 31 + n) & 255); assert.equal(sha256(d), createHash("sha256").update(d).digest("hex"), String(n)); } });
