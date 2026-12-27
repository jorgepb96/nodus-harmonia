import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import net from "node:net";
import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { Store } from "../electron/store";
import { codeOf, Line, promise, raw, seal, secretOf, Sync, unseal, type Side } from "../electron/sync";
import dgram from "node:dgram";
import { addresses, answer, Beacon, questions, SERVICE } from "../electron/mdns";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-sync-")); let n = 0; test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const until = async (f: () => unknown) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error("never"); };
function host() { const store = new Store(path.join(dir, `${++n}.db`)), file = path.join(dir, `${n}.json`), make = () => new Sync({ file, name: "Mac", changed: () => {}, profile: () => "main", quiet: true, lock: { available: () => true, encrypt: (s) => Buffer.from(s).reverse(), decrypt: (b) => Buffer.from(b).reverse().toString() }, data: (_p, f) => f(store), people: () => [{ id: "main", name: "", icon: "user", colour: "violet" }], welcome: () => {}, adopt: () => {} }); return { store, file, sync: make(), make }; }
const dial = (port: number) => new Promise<Line>((ok) => { const s = net.connect(port, "127.0.0.1", () => ok(new Line(s))); });
/** What the phone does. */
async function join(port: number, device: string, say: { ok?: boolean; lie?: boolean } = {}) {
  const line = await dial(port), pair = generateKeyPairSync("x25519"), me: Side = { device, key: raw(pair.publicKey), nonce: randomBytes(32) }; line.json({ v: 1, do: "pair", device, name: "iPad <b>", commit: promise(me).toString("base64") }); const m = await line.ask(); if (m.error) return { error: m.error };
  const mac: Side = { device: m.device as string, key: Buffer.from(m.key as string, "base64"), nonce: Buffer.from(m.nonce as string, "base64") }; line.json({ key: me.key.toString("base64"), nonce: (say.lie ? randomBytes(32) : me.nonce).toString("base64") }); const key = secretOf(pair.privateKey, mac.key, mac, me); return { key, code: codeOf(mac, me), line, finish: async () => { line.send(seal(key, "yes", "pair-phone")); return unseal(key, await line.read(), "pair-mac").toString(); } };
}
async function swap(port: number, device: string, key: Buffer, store: Store) {
  const line = await dial(port), which = createHash("sha256").update(key.toString("base64")).digest("hex").slice(0, 16); line.json({ v: 1, do: "sync", device, which, n: "abc" }); const h = await line.ask(); if (h.error) throw new Error(String(h.error)); const about = `abc|${String(h.n)}`; line.send(seal(key, "hello", `hello|${about}`)); assert.equal(unseal(key, await line.read(), `welcome|${about}`).toString(), "hello"); line.most = 1e8;
  line.send(seal(key, JSON.stringify({ people: [], to: "main", data: store.bundle(device), scores: store.scoresHere() }), `phone|${about}`)); store.take(device, JSON.parse(unseal(key, await line.read(), `mac|${about}`).toString()).bundle); line.socket.end();
}
const ID = "0123456789abcdef";
test("sync: linked by the same figures on both, then the data are joined, also after opening the app again", async () => {
  const h = host(), phone = new Store(path.join(dir, `${++n}.db`)); await h.sync.invite(true); h.store.addActivity(100); phone.addActivity(40); const j = await join(h.sync.port, ID); await until(() => h.sync.state().asking?.code); assert.equal(h.sync.state().asking!.code, j.code); assert.match(j.code!, /^\d{6}$/); assert.equal(h.sync.state().asking!.name, "iPad b");
  const end = j.finish!(); h.sync.answer(true); assert.equal(await end, "yes"); await until(() => h.sync.state().peers.length); assert.equal(h.sync.state().open, false); assert.ok(!fs.readFileSync(h.file, "utf8").includes(j.key!.toString("base64")), "the key is not kept as it is");
  await swap(h.sync.port, ID, j.key!, phone); assert.equal(h.store.progress().days[0].seconds, 140); assert.equal(phone.progress().days[0].seconds, 140); await until(() => h.sync.state().peers[0].at > 0);
  h.sync.close(); const again = h.make(); await until(() => again.port); phone.addActivity(10); await swap(again.port, ID, j.key!, phone); assert.equal(h.store.progress().days[0].seconds, 150);
  again.forget(ID); assert.equal(again.port, 0); again.close(); h.store.close(); phone.close();
});
test("sync: nobody gets in without being accepted, nor with another key, nor by changing it half way", async () => {
  const h = host(); await h.sync.invite(true); const lie = await join(h.sync.port, ID, { lie: true }); await assert.rejects(lie.line!.read(2000)); await until(() => !h.sync.state().asking); assert.equal(h.sync.state().peers.length, 0);
  const no = await join(h.sync.port, ID); await until(() => h.sync.state().asking?.code); assert.deepEqual(await join(h.sync.port, "fedcba9876543210"), { error: "busy" }); const refused = no.finish!(); h.sync.answer(false); await assert.rejects(refused); await until(() => !h.sync.state().asking); assert.equal(h.sync.state().peers.length, 0);
  const alone = await join(h.sync.port, ID); await until(() => h.sync.state().asking?.code); h.sync.answer(true); alone.line!.socket.destroy(); await until(() => !h.sync.state().asking); assert.equal(h.sync.state().peers.length, 0, "accepted only here");
  const yes = await join(h.sync.port, ID); await until(() => h.sync.state().asking?.code); const end = yes.finish!(); h.sync.answer(true); await end; const p = new Store(path.join(dir, `${++n}.db`)); await assert.rejects(swap(h.sync.port, ID, randomBytes(32), p), /unknown/); assert.deepEqual(await join(h.sync.port, "fedcba9876543210"), { error: "closed" });
  // Someone who says a lot before proving anything.
  const loud = await dial(h.sync.port); const b = Buffer.alloc(4); b.writeUInt32BE(5e7); loud.socket.write(b); await assert.rejects(loud.read(2000)); h.sync.close(); h.store.close(); p.close();
});
/** What the phone does while it is awake: proves who it is and stays on the line. */
async function wait(port: number, device: string, key: Buffer) {
  const line = await dial(port), which = createHash("sha256").update(key.toString("base64")).digest("hex").slice(0, 16); line.json({ v: 1, do: "wait", device, which, n: "abc" }); const h = await line.ask(); if (h.error) throw new Error(String(h.error)); const about = `abc|${String(h.n)}`; line.send(seal(key, "hello", `hello|${about}`)); assert.equal(unseal(key, await line.read(), `welcome|${about}`).toString(), "hello");
  return { line, told: line.read(5000).then((b) => unseal(key, b, `poke|${about}`).toString()) };
}
test("sync: asked for on the computer, the phone that is awake is told and comes; asleep, it is said", async () => {
  const h = host(), phone = new Store(path.join(dir, `${++n}.db`)); await h.sync.invite(true); const j = await join(h.sync.port, ID); await until(() => h.sync.state().asking?.code); const end = j.finish!(); h.sync.answer(true); await end; await until(() => h.sync.state().peers.length);
  assert.equal(h.sync.now().error, "asleep"); assert.equal(h.sync.state().busy, false); await assert.rejects(wait(h.sync.port, ID, randomBytes(32)), /unknown/); assert.equal(h.sync.state().peers[0].near, false);
  const a = await wait(h.sync.port, ID, j.key!); await until(() => h.sync.state().peers[0].near); h.store.addActivity(30); const s = h.sync.now(); assert.equal(s.busy, true); assert.equal(s.error, ""); assert.equal(await a.told, "now"); await swap(h.sync.port, ID, j.key!, phone); assert.equal(phone.progress().days[0].seconds, 30); await until(() => !h.sync.state().busy); assert.equal(h.sync.state().peers[0].near, false);
  const b = await wait(h.sync.port, ID, j.key!); await until(() => h.sync.state().peers[0].near); h.sync.later(); assert.equal(await b.told, "now", "and by itself, a little after playing");
  const c = await wait(h.sync.port, ID, j.key!); await until(() => h.sync.state().peers[0].near); c.told.catch(() => {}); c.line.socket.destroy(); await until(() => !h.sync.state().peers[0].near); h.sync.close(); h.store.close(); phone.close();
});
test("sync: how it is announced can be read back", () => {
  const ask = Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]), ...SERVICE.split(".").map((l) => Buffer.concat([Buffer.from([l.length]), Buffer.from(l)])), Buffer.from([0, 0, 12, 0, 1])]); assert.deepEqual(questions(ask), [{ name: SERVICE, type: 12 }]);
  assert.deepEqual(questions(answer(ID, 5000, ["10.0.0.2"], "Mac")), [], "an answer is not a question"); for (let i = 0; i < 300; i++) questions(randomBytes(12 + (i % 60))); questions(Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0xc0, 12]));
});
test("sync: with a VPN on, it is announced on each network by its own address, and the tunnel is left out", async () => {
  const a = (address: string, netmask: string, internal = false) => ({ address, netmask, internal, family: "IPv4", mac: "", cidr: null }) as os.NetworkInterfaceInfo;
  assert.deepEqual(addresses({ lo0: [a("127.0.0.1", "255.0.0.0", true)], en0: [a("192.168.1.20", "255.255.255.0")], utun5: [a("100.64.0.9", "255.255.255.255")] }), ["192.168.1.20"]); assert.deepEqual(addresses({ utun5: [a("100.64.0.9", "255.255.255.255")] }), ["100.64.0.9"]);
  // The bug: with two networks, what was said on both left by the last one.
  const real = dgram.createSocket, by: string[] = [];
  dgram.createSocket = ((...x: Parameters<typeof real>) => { const s = real(...x); let net = ""; s.bind = ((_p: number, f: () => void) => { queueMicrotask(f); return s; }) as never; s.setMulticastTTL = (() => 0) as never; s.addMembership = () => {}; s.setMulticastInterface = (ip) => { net = ip; }; s.send = ((m: Buffer, _p: number, _g: string, f: () => void) => { process.nextTick(() => { by.push(`${net} says ${[...m.subarray(-4)].join(".")}`); f(); }); }) as never; return s; }) as typeof real;
  try { const b = new Beacon(ID, "Mac", 5000, () => assert.fail("the network failed"), { group: "239.255.77.77", port: 0, addresses: () => ["10.0.0.2", "10.8.0.2"] }); await until(() => by.length >= 2); b.close(); } finally { dgram.createSocket = real; }
  assert.deepEqual(by.slice(0, 2), ["10.0.0.2 says 10.0.0.2", "10.8.0.2 says 10.8.0.2"]);
});
test("sync: the port is the same each time, so that an address written by hand keeps working", async () => {
  const h = host(); await h.sync.invite(true); const { port } = h.sync; assert.match(h.sync.state().address ?? `x:${port}`, new RegExp(`:${port}$`)); h.sync.close(); await new Promise((r) => setTimeout(r, 50));
  const again = h.make(); await again.invite(true); assert.equal(again.port, port); const other = h.make(); await other.invite(true); assert.ok(other.port && other.port !== port, "unless it is taken"); other.close(); again.close(); h.store.close();
});
