import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANY, fold, Shelf, type Art, type Catalog, type Marks, type Query } from "../src/music/library";
import { durationText } from "../src/music/theory";
const catalog = JSON.parse(fs.readFileSync("public/library/catalog.json", "utf8")) as Catalog, shelf = new Shelf(catalog.works), none: Marks = { favourite: new Set(), stars: new Map(), last: new Map() };
const find = (text: string, o: Partial<Query> = {}, m = none) => shelf.search({ ...ANY, text, ...o }, m), first = (t: string) => find(t)[0]?.work;

test("over 1,000 works, all levels, all with a licence and a source", () => {
  assert.ok(catalog.works.length >= 1100 && catalog.works.filter((w) => w.versions.some((v) => v.level <= 2)).length >= 330); for (let l = 1; l <= 10; l++) assert.ok(find("", { levels: [l] }).length >= 10, `level ${l}`);
  for (const w of catalog.works) for (const v of w.versions) { if (v.own) { assert.equal(v.by, "Nodus Harmonia"); assert.ok(v.id.startsWith("nh-") && v.level <= 2 && v.hands === 2, v.id); } else { assert.ok(["PDM-1.0", "CC0-1.0"].includes(v.license), v.id); assert.match(v.url, /^https:\/\/musescore\.com\//); } assert.ok(v.by, v.id); assert.ok(fs.existsSync(`public/library/scores/${v.id}.mxl`), v.id); }
});
test("thirty-odd classics have both easy versions", () => { const n = catalog.works.filter((w) => w.genre === "classic" && w.versions.some((v) => v.own === "very") && w.versions.some((v) => v.own === "easy")).length; assert.ok(n >= 30 && n <= 40, String(n)); });
test("no work twice: neither the id nor title and composer", () => { const s = new Set<string>(); for (const w of catalog.works) { const k = fold(`${w.es} ${w.composer ?? ""} ${w.cat ?? ""}`); assert.ok(!s.has(k), k); s.add(k); } });
test("composers are in the public domain: dead by 1945", () => { for (const w of catalog.works) if (w.died) assert.ok(w.died <= 1945, `${w.composer} ${w.died}`); });
for (const [q, want] of [["para elisa", /Elisa/], ["fur elise", /Elisa/], ["claro de luna beethoven", /luna/i], ["moonlight", /luna/i], ["nocturno chopin", /Nocturno/], ["bach minueto", /Minueto/], ["CANON pachelbel", /Canon/], ["noche de paz", /Noche de paz/], ["silent night", /Noche de paz/], ["greensleeves", /Greensleeves/], ["cumpleaños", /Cumplea/i], ["estrellita", /strell/i], ["himno alegria", /alegr/i], ["satie gymnopedie", /Gymnop/i], ["maple leaf", /Maple/], ["cisnes", /cisnes/], ["bwv 846", /do mayor/], ["amazing grace", /Amazing/], ["danubio", /Danubio/i], ["oh susanna", /Susanna/i]] as [string, RegExp][])
  test(`search: «${q}»`, () => { const w = first(q); assert.ok(w, "nothing found"); assert.match(`${w.es} | ${w.en}`, want); });
test("search ignores accents, capitals and order, and says nothing for what is not there", () => { assert.equal(first("DVORAK humoresque")?.id, first("humoresque dvořák")?.id); assert.equal(find("zzzz qqqq").length, 0); assert.equal(find("   ").length, catalog.works.length); });
test("filters add up and always open a version that meets them", () => {
  for (const f of find("", { levels: [3, 4, 5], hands: [2], length: ["short"] })) { assert.ok(f.version.level >= 3 && f.version.level <= 5 && f.version.hands === 2 && f.version.seconds < 90); }
  for (const t of ["scales", "arpeggios", "chords", "octaves", "leaps", "fast", "independence"] as const) { const r = find("", { technique: [t] }); assert.ok(r.length > 5, `${t} ${r.length}`); assert.ok(r.every((x) => x.version.techniques.includes(t))); }
  for (const g of ["classic", "folk", "xmas", "kids", "world", "anthem", "spiritual", "ragtime"] as const) assert.ok(find("", { genres: [g] }).length > 1, g);
});
test("several choices in one filter widen it, and two filters narrow each other", () => {
  const n = (o: Partial<Query>) => find("", o).length, two = n({ composer: ["Frédéric Chopin", "Erik Satie"] }); assert.equal(two, n({ composer: ["Frédéric Chopin"] }) + n({ composer: ["Erik Satie"] })); assert.ok(two > 5);
  assert.equal(n({ length: ["short", "medium", "long"] }), catalog.works.length); assert.ok(n({ technique: ["octaves", "scales"] }) > n({ technique: ["octaves"] })); assert.ok(n({ levels: [1, 9] }) > n({ levels: [1] })); assert.ok(n({ composer: ["Frédéric Chopin"], levels: [8, 9, 10] }) < n({ composer: ["Frédéric Chopin"] }));
});
test("order: by level, title and length", () => { const l = find("", { sort: "level" }).map((f) => f.version.level); assert.deepEqual(l, [...l].sort((a, b) => a - b)); const s = find("", { sort: "short" }).map((f) => f.version.seconds); assert.deepEqual(s, [...s].sort((a, b) => a - b)); });
test("favourites, started and mastered follow any version of the work", () => { const w = catalog.works.find((x) => x.versions.length > 2)!, id = w.versions[1].id; assert.deepEqual(find("", { only: ["favourites"] }, { ...none, favourite: new Set([id]) }).map((f) => f.work.id), [w.id]); assert.equal(find("", { only: ["started"] }, { ...none, stars: new Map([[id, 2]]) }).length, 1); assert.equal(find("", { only: ["mastered"] }, { ...none, stars: new Map([[id, 5]]) }).length, 1); assert.equal(find("", { only: ["new"] }, { ...none, stars: new Map([[id, 0]]) }).length, catalog.works.length - 1); });
test("durations never read 1:60", () => { assert.equal(durationText(119.7), "2:00"); assert.equal(durationText(59.4), "0:59"); assert.equal(durationText(0), "0:00"); });
test("covers: every one exists, is free and says whose it is", () => {
  const art = JSON.parse(fs.readFileSync("public/library/art.json", "utf8")) as Art[], ids = new Set(art.map((a) => a.id));
  for (const a of art) { assert.ok(fs.existsSync(`public/library/covers/${a.file}`), a.file); assert.match(a.license, /^(public domain|pd|cc0|no restrictions)/i); assert.match(a.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); assert.ok(a.title, a.id); }
  for (const w of catalog.works) if (w.art) assert.ok(ids.has(w.art), `${w.id}: ${w.art}`);
});
