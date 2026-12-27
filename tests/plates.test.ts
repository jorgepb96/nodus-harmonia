import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { COURSE, LESSONS } from "../src/music/course";
import { GROUPS } from "../src/music/exercises";
import { FAMILIES } from "../src/music/studies";
import { PLATES, PLATE_IN_LESSON, PLATE_IN_TOPIC, PLATE_OF } from "../src/plates";

const DIR = "public/plates", topics = fs.readdirSync("src/theory/es").filter((f) => f.endsWith(".md")).map((f) => fs.readFileSync(`src/theory/es/${f}`, "utf8"));
test("every block of the four sections has its own picture", () => {
  assert.deepEqual(COURSE.map((m) => m.id).filter((x) => !PLATE_OF.course[x]), []);
  assert.deepEqual(topics.map((x) => /^# ([a-z-]+)/.exec(x)![1]).filter((x) => !PLATE_OF.theory[x]), []);
  assert.deepEqual(GROUPS.map((g) => g.id).filter((x) => !PLATE_OF.exercise[x]), []);
  assert.deepEqual(FAMILIES.filter((x) => !PLATE_OF.technique[x]), []);
  for (const [k, of] of Object.entries(PLATE_OF)) assert.equal(new Set(Object.values(of)).size, Object.keys(of).length, `${k} repeats a picture`);
});
test("the pictures inside lessons and topics go where they can be seen", () => {
  for (const [id, steps] of Object.entries(PLATE_IN_LESSON)) for (const [i, plate] of Object.entries(steps)) {
    const s = LESSONS.find((l) => l.id === id)?.steps[Number(i)]; assert.ok(PLATES[plate], plate);
    assert.ok(s && s.do === "read" && !s.staff && !s.keys && !s.fingers && !s.demo, `${id} ${i} has no room for a picture`);
  }
  const ids = topics.flatMap((x) => [...x.matchAll(/^## ([a-z0-9-]+)/gm)].map((m) => m[1]));
  for (const [id, plate] of Object.entries(PLATE_IN_TOPIC)) { assert.ok(ids.includes(id), id); assert.ok(PLATES[plate], plate); }
});
test("every picture is free, says where it comes from and weighs little", () => {
  assert.deepEqual(fs.readdirSync(DIR).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)).sort(), Object.keys(PLATES).sort());
  let all = 0;
  for (const [id, p] of Object.entries(PLATES)) {
    assert.match(p.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, id); assert.ok(p.licence === "PD" || p.licence === "CC0", id); assert.ok(p.text.every((x) => x.length > 40), id);
    const n = fs.statSync(`${DIR}/${id}.webp`).size; all += n; assert.ok(n < 200_000, id);
  }
  assert.ok(all < 3_500_000, `${all}`);
});
