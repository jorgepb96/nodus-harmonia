import test from "node:test";
import assert from "node:assert/strict";
import { rightsOf } from "../src/music/rights";
const v = (o: object) => ({ id: "my-1", by: "", license: "", url: "", ...o }) as never, mine = (license: string) => ({ id: "my-1", license, source: "" }) as never;
test("a score goes on paper when its edition allows it", () => {
  assert.deepEqual(rightsOf(v({ id: "lib1", by: "Ana", license: "CC0-1.0", url: "https://x" }), undefined), { may: "yes", credit: "Ana · CC0 1.0 · https://x" });
  for (const l of ["CC BY-SA 4.0", "Public Domain", "Dominio público"]) assert.equal(rightsOf(v({}), mine(l)).may, "yes"); for (const l of ["", "© 2020 Editorial"]) assert.equal(rightsOf(v({}), mine(l)).may, "ask"); assert.equal(rightsOf(v({}), mine("© 2020. All rights reserved")).may, "no");
  assert.equal(rightsOf(v({ easierOf: "my-2" }), undefined, () => ({ version: v({ id: "my-2" }), mine: mine("All Rights Reserved") })).may, "no");
});
