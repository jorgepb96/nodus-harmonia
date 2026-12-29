import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import net from "node:net";
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { Profiles } from "../electron/profiles";
import { Store } from "../electron/store";
import { codeOf, Line, promise, raw, seal, secretOf, Sync, unseal, type Side } from "../electron/sync";
import { faceOf, FIRST, namesake, opened, saved, tidy, without, type Face, type People } from "../shared/profiles";
import { Guest } from "../src/web/guest";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-household-")); let n = 0; test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const until = async (f: () => unknown) => { for (let i = 0; i < 300; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error("never"); };
const face = (name: string, id = FIRST): Face => ({ id, name, icon: "user", colour: "violet" });

/** A computer with its real files. */
function computer(first = "") {
  const at = path.join(dir, `mac-${++n}`); fs.mkdirSync(at); const profiles = new Profiles(at); if (first) profiles.save(face(first));
  const inside = <T,>(who: string, f: (s: Store) => T) => { const s = new Store(profiles.data(who)); try { return f(s); } finally { s.close(); } };
  const sync = new Sync({ file: path.join(at, "sync.json"), name: "Mac", changed: () => {}, profile: () => profiles.active, quiet: true, lock: { available: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() }, data: inside,
    people: () => profiles.state().list.map(faceOf), welcome: (p) => { profiles.welcome(p); }, adopt: (p) => { if (p.name && !profiles.person(p.id).name) profiles.save(p); } });
  test.after(() => sync.close());
  return { profiles, sync, play: (who: string, s: number) => inside(who, (x) => x.addActivity(s)), seconds: (who: string) => inside(who, (x) => x.progress().days[0]?.seconds ?? 0), names: () => profiles.state().list.map((p) => p.name), id: (name: string) => profiles.state().list.find((p) => p.name === name)!.id };
}
type Mac = ReturnType<typeof computer>;
/** An iPad: the page's own half, with what the app around it does. `old` computers do not know whose data they are given. */
const natives = new Map<string, { postMessage: (x: Record<string, unknown>) => Promise<unknown> }>(); let latest = "";
function tablet(mac: Mac, first = "", id = "0123456789abcdef") {
  const at = path.join(dir, `ipad-${++n}`), keys = new Map<string, Buffer>(), sent: Record<string, unknown>[] = []; let people: People = tidy(null), kept: unknown, waiting: { line: Line; key: Buffer; account: string } | null = null, old = false, cut = 0, live = false, hang: (() => void) | null = null; if (first) people = saved(people, face(first));
  const dial = () => new Promise<Line>((ok, no) => { const s = net.connect(mac.sync.port, "127.0.0.1", () => ok(new Line(s))); s.on("error", no); }), file = (id: string) => path.join(at, `${id}.db`);
  const native = { postMessage: async (x: Record<string, unknown>): Promise<unknown> => {
    const account = `${x.profile as string}|${x.id as string}`;
    if (x.do === "pair") {
      const line = await dial(), pair = generateKeyPairSync("x25519"), me: Side = { device: x.device as string, key: raw(pair.publicKey), nonce: randomBytes(32) }; line.json({ v: 1, do: "pair", device: me.device, name: "iPad", commit: promise(me).toString("base64") }); const m = await line.ask(), host: Side = { device: m.device as string, key: Buffer.from(m.key as string, "base64"), nonce: Buffer.from(m.nonce as string, "base64") };
      line.json({ key: me.key.toString("base64"), nonce: me.nonce.toString("base64") }); waiting = { line, key: secretOf(pair.privateKey, host.key, host, me), account: `${x.profile as string}|${host.device}` }; return { id: host.device, code: codeOf(host, me), name: "Mac" };
    }
    if (x.do === "confirm") { const w = waiting!; w.line.send(seal(w.key, "yes", "pair-phone")); assert.equal(unseal(w.key, await w.line.read(), "pair-mac").toString(), "yes"); keys.set(w.account, w.key); return true; }
    if (x.do === "forget") { keys.delete(account); return true; }
    if (x.do === "wait" && live) {
      const key = keys.get(account); if (!key) throw new Error("unknown"); const line = await dial(); hang = () => line.socket.destroy(); line.json({ v: 1, do: "wait", device: x.device, which: createHash("sha256").update(key.toString("base64")).digest("hex").slice(0, 16), n: "w" });
      try { const h = await line.ask(), about = `w|${String(h.n)}`; line.send(seal(key, "hello", `hello|${about}`)); await line.read(); await line.read(3600000); } catch { /* cut on purpose at the end */ } line.socket.destroy(); return "now";
    }
    if (x.do !== "send") return new Promise(() => {}); // "wait": nobody calls in these tests.
    const body = JSON.parse(x.body as string) as Record<string, unknown>; sent.push(body); if (old && !body.bundle) return JSON.stringify({ error: "version" });
    const key = keys.get(account); if (!key) throw new Error("unknown"); const line = await dial(); line.json({ v: 1, do: "sync", device: x.device, which: createHash("sha256").update(key.toString("base64")).digest("hex").slice(0, 16), n: "a" });
    const h = await line.ask(); if (h.error) throw new Error(String(h.error)); const about = `a|${String(h.n)}`; line.send(seal(key, "hello", `hello|${about}`)); await line.read(); line.most = 1e8; line.send(seal(key, x.body as string, `phone|${about}`)); const back = unseal(key, await line.read(), `mac|${about}`).toString(); line.socket.end(); if (cut > 0) { cut--; throw new Error("away"); } return back;
  } };
  natives.set(id, native); latest = id;
  Object.assign(globalThis, { window: { webkit: { messageHandlers: { sync: { postMessage: (x: Record<string, unknown>) => { if (x.do === "pair") latest = String(x.device); return natives.get(typeof x.device === "string" ? x.device : latest)!.postMessage(x); } } } } }, document: { visibilityState: "hidden", addEventListener() {} } });
  const make = () => { const store = new Store(file(people.active)); return { store, guest: new Guest({ store, profile: people.active, people: () => people.list.map(faceOf), put: async (p) => { people = saved(people, p); }, read: async () => kept && JSON.parse(JSON.stringify(kept)), write: async (x) => { kept = JSON.parse(JSON.stringify(x)); }, changed: () => {}, merged: () => {} }) }; };
  let now = make(); Object.assign(now.guest, { saved: { device: id, peers: [] }, name: "iPad" });
  const wake = async () => { const x = kept as { device: string; peers: never[] }; Object.assign(now.guest, { saved: JSON.parse(JSON.stringify(x)), name: "iPad" }); (now.guest as unknown as { everyone(): void }).everyone(); };
  return {
    /** The answer of the next ones gets lost on the way, once the computer has taken what was sent. */
    lose: (k: number) => { cut = k; }, get store() { return now.store; }, awake: () => { live = true; (now.guest as unknown as { wait(): void }).wait(); }, asleep: () => { live = false; hang?.(); },
    rename: (name: string) => { people = { ...people, list: people.list.map((p) => (p.id === people.active ? { ...p, name } : p)) }; }, sent, get guest() { return now.guest; }, get people() { return people; }, old: (on: boolean) => { old = on; }, names: () => people.list.map((p) => p.name), play: (s: number) => now.store.addActivity(s), seconds: () => now.store.progress().days[0]?.seconds ?? 0, reset: async () => { await now.guest.leave(); now.store.reset(); },
    kept: () => kept as { peers: Record<string, unknown>[] }, keep: async (f: (x: { peers: Record<string, unknown>[] }) => void) => { f(kept as never); await wake(); },
    add: (name: string) => { const id = `p-${crypto.randomUUID()}`; people = saved(people, face(name, id)); return id; }, remove: (id: string) => { people = without(people, id); },
    enter: async (id: string) => { now.store.close(); people = opened(people, id, 1); now = make(); await wake(); }, close: () => now.store.close(),
    link: async () => { await mac.sync.invite(true); const s = await now.guest.join((mac.sync as unknown as { saved: { device: string } }).saved.device); await until(() => mac.sync.state().asking?.code); assert.equal(mac.sync.state().asking!.code, s.asking!.code); const end = now.guest.answer(true); mac.sync.answer(true); return end; },
  };
}
const end = (m: Mac, t: ReturnType<typeof tablet>) => { m.sync.close(); t.close(); };

test("household: two devices without names are the same person, as always", async () => {
  const m = computer(), t = tablet(m); m.play(FIRST, 100); t.play(40); const s = await t.link(); assert.equal(s.who, undefined); assert.equal(s.error, ""); assert.equal(m.seconds(FIRST), 140); assert.equal(t.seconds(), 140); assert.equal(m.names().length, 1); assert.equal(t.names().length, 1); end(m, t);
});
test("household: another person open on each: nothing is joined until one says who they are, and each keeps their own", async () => {
  const m = computer("Jorge"), t = tablet(m, "Ana"); m.play(FIRST, 100); t.play(40); let s = await t.link(); assert.deepEqual(s.who?.people.map((p) => p.name), ["Jorge"]); assert.equal(s.error, "");
  await t.guest.now(); assert.equal(m.seconds(FIRST), 100, "asking again joins nothing"); assert.equal(t.seconds(), 40); assert.deepEqual(m.names(), ["Jorge"]);
  s = await t.guest.who(null); assert.equal(s.who, undefined); assert.equal(s.error, ""); assert.deepEqual(m.names(), ["Jorge", "Ana"]); assert.deepEqual(t.names(), ["Ana", "Jorge"]); assert.equal(m.seconds(FIRST), 100); assert.equal(m.seconds(m.id("Ana")), 40); assert.equal(t.seconds(), 40);
  await t.enter(t.people.list[1].id); assert.equal(t.seconds(), 0); s = await t.guest.now(); assert.equal(s.error, ""); assert.equal(t.seconds(), 100, "and entering as the other brings theirs"); t.play(5); await t.guest.now(); assert.equal(m.seconds(FIRST), 105); assert.equal(m.seconds(m.id("Ana")), 40); assert.equal(m.names().length, 2); assert.equal(t.names().length, 2); end(m, t);
});
test("household: a new iPad whose person says who they are takes their name and their progress", async () => {
  const m = computer("Jorge"), t = tablet(m); m.play(FIRST, 100); await t.link(); assert.ok(t.guest.state().who); await t.guest.who("p-00000000"); assert.ok(t.guest.state().who, "nobody by that id"); const s = await t.guest.who(FIRST); assert.equal(s.error, ""); assert.equal(t.seconds(), 100); assert.deepEqual(t.names(), ["Jorge"]); assert.deepEqual(m.names(), ["Jorge"]); end(m, t);
});
test("household: whoever has the same name on both is found, also when another person is open on the computer", async () => {
  const m = computer("Jorge"), ana = m.profiles.save({ name: "Ana", icon: "cat", colour: "red" }).id, t = tablet(m, "  ána "); m.play(ana, 7); m.play(FIRST, 100); const s = await t.link(); assert.equal(s.who, undefined); assert.equal(t.seconds(), 7); assert.equal(m.names().length, 2); assert.deepEqual(t.names(), ["ána", "Jorge"]); end(m, t);
  assert.equal(namesake("Ana", [face("Ana", "p-11111111"), face("ana", "p-22222222")]), undefined, "two of them are nobody");
});
test("household: a profile made on one shows up on the other, either way, and one deleted does not come back", async () => {
  const m = computer("Jorge"), t = tablet(m, "Jorge"); await t.link(); const leo = t.add("Leo"); await t.enter(leo); t.play(9); assert.equal((await t.guest.now()).error, ""); assert.equal(m.id("Leo"), leo); assert.equal(m.seconds(leo), 9); assert.equal(m.seconds(FIRST), 0);
  const eva = m.profiles.save({ name: "Eva", icon: "dog", colour: "blue" }).id; await t.guest.now(); assert.deepEqual(t.names(), ["Jorge", "Leo", "Eva"]); assert.equal(t.people.list[2].id, eva); assert.equal(t.people.list[2].icon, "dog");
  t.remove(eva); await t.guest.now(); assert.deepEqual(t.names(), ["Jorge", "Leo"]); assert.ok(m.names().includes("Eva"), "and it is kept there");
  m.sync.dropProfile(leo); m.profiles.remove(leo); const s = await t.guest.now(); assert.equal(s.peers.length, 0, "no longer joined for them"); assert.ok(!m.names().includes("Leo")); assert.ok(t.names().includes("Leo")); assert.equal(t.seconds(), 9);
  await t.enter(FIRST); await t.guest.now(); assert.equal(t.guest.state().error, ""); assert.ok(!m.names().includes("Leo")); assert.equal(t.names().filter((x) => x === "Leo").length, 1); end(m, t);
});
test("household: starting again on one leaves the others linked, and does not bring the old data back", async () => {
  const m = computer("Jorge"), t = tablet(m, "Jorge"); await t.link(); const leo = t.add("Leo"); await t.enter(leo); t.play(9); await t.guest.now(); await t.enter(FIRST); t.play(3); await t.guest.now(); await t.reset(); await t.guest.now(); assert.equal(t.seconds(), 0); assert.equal(m.seconds(FIRST), 3);
  await t.enter(leo); t.play(1); assert.equal((await t.guest.now()).error, ""); assert.equal(m.seconds(leo), 10); assert.equal(m.sync.state().peers.length, 1); await t.guest.forget((m.sync as unknown as { saved: { device: string } }).saved.device); assert.equal(t.kept().peers.length, 0); end(m, t);
});
test("household: links from before go on with whoever they were made, and those who were alone find their place", async () => {
  const m = computer("Jorge"), t = tablet(m, "Yo"); await t.link(); await t.guest.who(FIRST); m.play(FIRST, 50); const ana = m.profiles.save({ name: "Ana", icon: "cat", colour: "red" }).id; t.add("Ana");
  // As 0.7.1 left it: one link, and nothing about who is who.
  await t.keep((x) => { x.peers = x.peers.filter((p) => p.profile === FIRST); delete x.peers[0].to; }); const s = await t.guest.now(); assert.equal(s.error, ""); assert.equal(t.seconds(), 50); assert.equal(m.names().length, 2); assert.equal(t.names().length, 2); assert.equal(t.kept().peers.find((p) => p.profile !== FIRST)!.to, ana); end(m, t);
});
test("household: with an older app on one side, a link that worked goes on and a new one joins nothing", async () => {
  const m = computer("Jorge"), t = tablet(m, "Ana"); t.play(40); t.old(true); let s = await t.link(); assert.equal(s.error, "version"); assert.equal(m.seconds(FIRST), 0); assert.ok(t.sent.every((x) => !x.bundle));
  t.old(false); await t.guest.now(); await t.guest.who(FIRST); assert.equal(m.seconds(FIRST), 40); await t.keep((x) => { delete x.peers[0].to; }); t.old(true); t.play(2); s = await t.guest.now(); assert.equal(s.error, ""); assert.equal(m.seconds(FIRST), 42);
  await t.keep((x) => { x.peers[0].to = FIRST; }); assert.equal((await t.guest.now()).error, "version", "who is who was already known: never on trust again"); end(m, t);
});
test("household: a computer does not take the data of an older app on a link just made", async () => {
  const m = computer("Jorge"), t = tablet(m, "Ana"); t.play(40); await t.link(); const real = (globalThis as unknown as { window: { webkit: { messageHandlers: { sync: { postMessage(x: object): Promise<string> } } } } }).window.webkit.messageHandlers.sync, store = new Store(path.join(dir, "old.db")); store.addActivity(9);
  const back = JSON.parse(await real.postMessage({ do: "send", id: (m.sync as unknown as { saved: { device: string } }).saved.device, device: "0123456789abcdef", profile: FIRST, body: JSON.stringify({ bundle: store.bundle("0123456789abcdef"), scores: [] }) })) as { error: string }; assert.equal(back.error, "version"); assert.equal(m.seconds(FIRST), 0); store.close(); end(m, t);
});
test("household: a link from before gives its name and picture to whoever had none, either way, and never the name of a device", async () => {
  const m = computer(), t = tablet(m); await t.link(); m.play(FIRST, 50); m.profiles.save({ ...face("Jorge"), icon: "beethoven" }); m.profiles.save({ name: "Sara", icon: "fanny", colour: "red" });
  // As the user had it: linked in 0.7.1, a name on the computer and none on the iPad.
  await t.keep((x) => { x.peers = x.peers.filter((p) => p.profile === FIRST); delete x.peers[0].to; }); assert.equal((await t.guest.now()).error, ""); assert.deepEqual(t.names(), ["Jorge", "Sara"]); assert.equal(t.people.list[0].icon, "beethoven"); assert.equal(t.seconds(), 50); end(m, t);
  const m2 = computer(), t2 = tablet(m2); await t2.link(); t2.rename("Eva"); await t2.guest.now(); assert.deepEqual(m2.names(), ["Eva"]); end(m2, t2);
  const m3 = computer("Jorge"), t3 = tablet(m3); await t3.link(); await t3.guest.who(null); await t3.guest.now(); assert.deepEqual(m3.names(), ["Jorge", "iPad"]); assert.deepEqual(t3.names(), ["", "Jorge"]); end(m3, t3);
});

const every = <T,>(x: Iterable<T>, f: (y: T) => Promise<unknown>) => Promise.all([...x].map(f)), pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const seen = (s: Store) => { const p = s.progress(), by = (x: string[]) => x.sort(); return { seconds: p.days.map((d) => d.seconds), lessons: by(p.lessons.map((l) => `${l.id} ${l.stars}`)), favourites: by(p.pieces.filter((x) => x.favourite).map((x) => x.piece)), exercises: by(p.exercises.map((e) => `${e.type}${e.level} ${e.right}/${e.total}`)), collections: by(p.collections.map((c) => `${c.name} ${[...c.pieces].sort()}`)) }; };
const ids = ["1111111111111111", "2222222222222222", "3333333333333333", "4444444444444444"];
/** A computer with two iPads and two iPhones, linked one after another. */
async function family(who = "Jorge") { const mac = computer(who), all: ReturnType<typeof tablet>[] = []; for (const id of ids) { const t = tablet(mac, who, id); const s = await t.link(); assert.equal(s.error, ""); assert.equal(s.who, undefined); all.push(t); } assert.equal(mac.sync.state().peers.length, 4); return { mac, all, end: () => { for (const t of all) t.close(); mac.sync.close(); } }; }
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("household: five devices played on and joined at the same time, with answers lost on the way, end up the same and count nothing twice", async () => {
  for (const seed of [3, 11, 42]) {
    const f = await family(), r = dice(seed); let seconds = 0, right = 0;
    for (let round = 0; round < 6; round++) {
      for (const [i, t] of f.all.entries()) { const s = 1 + Math.floor(r() * 60); t.play(s); seconds += s; t.store.lessonDone(`l${Math.floor(r() * 9)}`, 1 + Math.floor(r() * 5)); const k = Math.floor(r() * 10); t.store.exerciseDone("find", 1, k, 10); right += k; t.store.setPiece({ piece: `p${Math.floor(r() * 5)}`, favourite: r() < 0.5 }); if (r() < 0.3) t.lose(1); if (i === round) t.store.lessonDone(`only-${i}`, 5); }
      f.mac.play(FIRST, 7); seconds += 7;
      // All at once; some of them twice in a row.
      await every(f.all, async (t) => { await t.guest.now(); if (r() < 0.5) await t.guest.now(); });
    }
    for (const t of f.all) t.lose(0); for (let k = 0; k < 2; k++) await every(f.all, (t) => t.guest.now());
    const mine = seen(f.all[0].store); for (const t of f.all) { assert.equal(t.guest.state().error, ""); assert.deepEqual(seen(t.store), mine); assert.deepEqual(t.names(), ["Jorge"]); }
    assert.equal(mine.seconds.reduce((a, b) => a + b, 0), seconds, `every second once (${seed})`); assert.equal(f.mac.seconds(FIRST), mine.seconds[0]); assert.equal(mine.exercises[0], `find1 ${right}/240`); assert.deepEqual(f.mac.names(), ["Jorge"]); f.end();
  }
});
test("household: two people on five devices never mix, whoever is open on the computer", async () => {
  const f = await family(), sara = f.all[1].add("Sara"); await f.all[1].guest.now(); await every(f.all, (t) => t.guest.now()); for (const t of f.all) assert.deepEqual([...t.names()].sort(), ["Jorge", "Sara"]); assert.deepEqual(f.mac.names(), ["Jorge", "Sara"]);
  await f.all[1].enter(sara); await f.all[3].enter(f.all[3].people.list.find((p) => p.name === "Sara")!.id); f.mac.profiles.use(f.mac.id("Sara"));
  for (const [i, t] of f.all.entries()) t.play([1, 10, 100, 1000][i]); for (let k = 0; k < 2; k++) await every(f.all, (t) => t.guest.now());
  assert.deepEqual(f.all.map((t) => t.seconds()), [101, 1010, 101, 1010]); assert.equal(f.mac.seconds(FIRST), 101); assert.equal(f.mac.seconds(f.mac.id("Sara")), 1010); f.end();
});
test("household: what one plays reaches the rest at once, and then they all go quiet", async () => {
  const f = await family(), talk = () => f.all.reduce((n, t) => n + t.sent.length, 0); for (const t of f.all) await t.guest.now(); (document as { visibilityState: string }).visibilityState = "visible"; for (const t of f.all) t.awake();
  await until(() => f.mac.sync.state().peers.every((p) => p.near)); f.all[0].play(50); await f.all[0].guest.now(); await until(() => f.all.every((t) => t.seconds() === 50)); await pause(700); const n = talk(); await pause(700); assert.equal(talk(), n, "nobody keeps calling when there is nothing new");
  (document as { visibilityState: string }).visibilityState = "hidden"; for (const t of f.all) t.asleep(); await pause(50); f.end();
});
