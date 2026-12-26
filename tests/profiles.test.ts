import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Profiles } from "../electron/profiles";
import { Store } from "../electron/store";
import { Secrets } from "../electron/ai/secrets";
import { DEFAULT_SETTINGS } from "../shared/api";
import { FIRST, PROFILE_PORTRAITS, roomOf, saved, tidy } from "../shared/profiles";
import { portraitFile, PORTRAITS } from "../src/portraits";

const folder = () => fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-profiles-")), look = { icon: "cat", colour: "teal" } as const;
const lock = { available: () => true, encrypt: (s: string) => Buffer.from([...s].reverse().join("")), decrypt: (b: Buffer) => [...b.toString()].reverse().join("") };
test("whoever was here before keeps their files where they were", () => {
  const dir = folder(), s = new Store(path.join(dir, "harmonia.db")); s.lessonDone("first-song", 4); s.close();
  const p = new Profiles(dir); assert.equal(p.active, FIRST); assert.equal(p.data(FIRST), path.join(dir, "harmonia.db")); assert.equal(p.secrets(FIRST), path.join(dir, "secrets")); assert.equal(p.state().list.length, 1);
  const again = new Store(p.data(p.active)); assert.equal(again.progress().lessons.length, 1); again.close();
});
test("each person has their own data and keys, and deleting one leaves the others alone", () => {
  const dir = folder(), p = new Profiles(dir, () => 5), ana = p.save({ name: " Ana ", ...look }).id, leo = p.save({ name: "Leo", ...look }).id;
  assert.equal(new Set([FIRST, ana, leo].map((x) => p.data(x))).size, 3); assert.equal(new Set([FIRST, ana, leo].map((x) => p.secrets(x))).size, 3); assert.equal(p.person(ana).name, "Ana");
  for (const [n, x] of [FIRST, ana, leo].entries()) { const s = new Store(p.data(x)); for (let i = 0; i <= n; i++) s.lessonDone(`l${i}`, 3); s.close(); new Secrets(p.secrets(x), lock).set("openai", `key-${n}`); }
  p.use(ana); assert.throws(() => p.remove(ana)); p.remove(leo); assert.ok(!fs.existsSync(path.dirname(p.data(leo)))); assert.throws(() => p.use(leo));
  assert.equal(new Secrets(p.secrets(FIRST), lock).get("openai"), "key-0"); assert.equal(new Secrets(p.secrets(ana), lock).get("openai"), "key-1");
  p.remove(FIRST); assert.ok(!fs.existsSync(p.data(FIRST)) && !fs.existsSync(p.secrets(FIRST))); const s = new Store(p.data(ana)); assert.equal(s.progress().lessons.length, 2); s.close();
  const later = new Profiles(dir); assert.deepEqual(later.state(), { active: ana, list: [{ id: ana, name: "Ana", ...look, at: 5 }] });
});
test("a list that cannot be read is made again from the data, and nothing outside the folder can be named", () => {
  const dir = folder(), p = new Profiles(dir), ana = p.save({ name: "Ana", ...look }).id; for (const x of [FIRST, ana]) new Store(p.data(x)).close();
  fs.writeFileSync(path.join(dir, "profiles.json"), "{oh"); const q = new Profiles(dir); assert.deepEqual(q.state().list.map((x) => x.id), [FIRST, ana]); assert.ok(fs.existsSync(path.join(dir, "profiles.json.broken")));
  for (const id of ["../x", "p-../../x", "", "p-"]) { assert.throws(() => q.data(id)); assert.throws(() => q.use(id)); }
  assert.deepEqual(tidy({ active: "p-00000000", list: [{ id: "../x" }, { id: FIRST, icon: "no", colour: 3 }] }), { active: FIRST, list: [{ id: FIRST, name: "", icon: "user", colour: "violet", at: 0 }] });
  let many = tidy(null); assert.throws(() => { for (let i = 0; i < 99; i++) many = saved(many, { id: `p-0000000${i}`, name: "x", ...look }); });
});
test("somebody new finds the language and the piano, and nothing of anybody else", () => {
  const mine = { ...DEFAULT_SETTINGS, onboarded: true, goalMinutes: 60, language: "fr" as const, piano: 61 as const, ai: { ...DEFAULT_SETTINGS.ai, remoteEnabled: true }, placed: { level: 5, lesson: "x", at: 1 } }, room = roomOf(mine);
  assert.equal(room.language, "fr"); assert.equal(room.piano, 61); for (const k of ["ai", "onboarded", "placed", "goalMinutes", "experience", "seenVersion"]) assert.ok(!(k in room), k);
});
test("a profile may wear the portrait of a composer, as many women as men, and each has its picture", () => {
  const x = saved(tidy({}), { id: FIRST, name: "Ana", icon: "clara", colour: "teal" }); assert.equal(tidy(JSON.parse(JSON.stringify(x))).list[0].icon, "clara");
  assert.deepEqual(Object.keys(PORTRAITS).sort(), [...PROFILE_PORTRAITS].sort()); assert.equal(PROFILE_PORTRAITS.indexOf("bach"), PROFILE_PORTRAITS.length / 2);
  for (const k of PROFILE_PORTRAITS) assert.ok(fs.existsSync(path.join("public", portraitFile(k))), k);
});
