/**
 * Joins the data of the same person in two of their devices, over the local network and with nobody in between.
 * To link them, each shows the same six figures, worked out from the keys both have just made; whoever
 * put themselves in the middle would make them differ. From then on everything goes encrypted with a key only those two have.
 */
import { createCipheriv, createDecipheriv, createHash, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, timingSafeEqual, type KeyObject } from "node:crypto";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { addresses, Beacon } from "./mdns";
import type { Bundle } from "./merge";
import type { SyncPeer, SyncState } from "../shared/api";
import { faces, FIRST, type Face } from "../shared/profiles";

export const VERSION = 1;
const DER = Buffer.from("302a300506032b656e032100", "hex"), HELLO = 4096, MOST = 256 * 1024 * 1024;
export const raw = (k: KeyObject) => k.export({ type: "spki", format: "der" }).subarray(-32);
const open32 = (b: Buffer) => createPublicKey({ key: Buffer.concat([DER, b]), format: "der", type: "spki" });
const sha = (...p: (string | Buffer)[]) => { const h = createHash("sha256"); for (const x of p) { const b = Buffer.from(x as string), n = Buffer.alloc(4); n.writeUInt32BE(b.length); h.update(n).update(b); } return h.digest(); };
export interface Side { device: string; key: Buffer; nonce: Buffer }
/** What both read out: the same only if both saw the same keys. */
export const codeOf = (mac: Side, phone: Side) => String(sha("harmonia-pair-1", mac.device, phone.device, mac.key, phone.key, mac.nonce, phone.nonce).readUInt32BE(0) % 1e6).padStart(6, "0");
export const promise = (s: Omit<Side, "device">) => sha("harmonia-commit-1", s.key, s.nonce);
export const secretOf = (mine: KeyObject, theirs: Buffer, mac: Side, phone: Side) => Buffer.from(hkdfSync("sha256", diffieHellman({ privateKey: mine, publicKey: open32(theirs) }), Buffer.concat([mac.nonce, phone.nonce]), `harmonia-sync-1|${mac.device}|${phone.device}`, 32));
export function seal(key: Buffer, text: string | Buffer, about: string) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key, iv); c.setAAD(Buffer.from(about)); const body = Buffer.concat([c.update(text as string), c.final()]); return Buffer.concat([iv, body, c.getAuthTag()]); }
export function unseal(key: Buffer, b: Buffer, about: string) { if (b.length < 28) throw new Error("short"); const d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12)); d.setAAD(Buffer.from(about)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); }

/** Messages with their length in front, one at a time. `most` guards against whoever has not proved who they are. */
export class Line {
  most = HELLO; private parts: Buffer[] = []; private size = 0; private waiting: { ok: (b: Buffer) => void; no: (e: Error) => void } | null = null; private ended: Error | null = null;
  constructor(readonly socket: net.Socket) {
    socket.on("data", (d) => { this.parts.push(d); this.size += d.length; if (this.size > this.most + 4 + 65536) { this.end(new Error("too big")); return; } this.give(); });
    socket.on("error", (e) => this.end(e)); socket.on("close", () => this.end(new Error("closed"))); socket.setNoDelay(true);
  }
  private give() {
    if (!this.waiting || this.size < 4) return; if (this.parts[0].length < 4) this.parts = [Buffer.concat(this.parts)];
    const n = this.parts[0].readUInt32BE(0); if (n > this.most) { this.end(new Error("too big")); return; } if (this.size < n + 4) return;
    const all = this.parts.length > 1 ? Buffer.concat(this.parts) : this.parts[0], w = this.waiting; this.waiting = null; this.parts = all.length > n + 4 ? [all.subarray(n + 4)] : []; this.size = all.length - n - 4; w.ok(all.subarray(4, n + 4));
  }
  private end(e: Error) { this.ended ??= e; this.socket.destroy(); const w = this.waiting; this.waiting = null; w?.no(this.ended); }
  read(ms = 20000) { return new Promise<Buffer>((ok, no) => { if (this.ended) { no(this.ended); return; } const id = setTimeout(() => this.end(new Error("timeout")), ms); this.waiting = { ok: (b) => { clearTimeout(id); ok(b); }, no: (e) => { clearTimeout(id); no(e); } }; this.give(); }); }
  send(b: Buffer | string) { const x = Buffer.from(b as string), n = Buffer.alloc(4); n.writeUInt32BE(x.length); this.socket.write(Buffer.concat([n, x])); }
  json(x: unknown) { this.send(JSON.stringify(x)); }
  async ask() { const x: unknown = JSON.parse((await this.read()).toString("utf8")); if (!x || typeof x !== "object") throw new Error("odd"); return x as Record<string, unknown>; }
}
const isDevice = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f]{16}$/.test(x);
const b32 = (x: unknown) => { const b = Buffer.from(typeof x === "string" ? x : "", "base64"); if (b.length !== 32) throw new Error("odd key"); return b; };
/** Shown on screen: short, and only what can be read. */
const label = (x: unknown) => (typeof x === "string" ? x : "").replace(/[\p{C}<>]/gu, "").trim().slice(0, 40) || "Harmonia";

interface Saved { device: string; on: boolean; /** The same each time, so that an address written by hand keeps working. */ port?: number; peers: Peer[] }
/** A link is between two devices. `profile` is who was here when it was made. */
interface Peer extends SyncPeer { profile: string; key: string; /** It says whose data it brings, so the link is good for everybody here. */ all?: boolean; /** Who is playing on it. */ open?: string; /** Deleted or started again here: not to be brought back. */ skip?: string[] }
interface Options {
  file: string; name: string; changed: () => void; profile: () => string; lock: { available: () => boolean; encrypt: (s: string) => Buffer; decrypt: (b: Buffer) => string };
  /** With the data of that profile, open or not. */ data: <T>(profile: string, f: (s: { bundle: (device: string, theirs?: readonly string[]) => Bundle; take: (device: string, x: Bundle) => unknown }) => T) => T;
  /** Those who are here, and somebody who comes from the other device. */ people: () => Face[]; welcome: (p: Face) => void; /** The first time they are joined, whoever has no name here takes theirs. */ adopt: (p: Face) => void;
  /** For the tests: without telling the network. */ quiet?: boolean;
}
export class Sync {
  private saved: Saved; private server: net.Server | null = null; private beacon: Beacon | null = null; private lines = new Set<net.Socket>(); port = 0;
  /** Devices that are awake and waiting to be told that there is something new, by profile and device. */
  private near = new Map<string, () => void>(); /** Those who were busy when something new came from another: they are told as soon as they wait again. */ private owed = new Set<string>(); private calling: ReturnType<typeof setTimeout> | undefined; private soon: ReturnType<typeof setTimeout> | undefined;
  private open = false; private asking: { name: string; code: string; answer: (ok: boolean) => void } | null = null; private error = ""; private closing: ReturnType<typeof setTimeout> | undefined;
  constructor(private o: Options) {
    let x: Partial<Saved> = {}; try { x = JSON.parse(fs.readFileSync(o.file, "utf8")) as Partial<Saved>; } catch { /* the first time */ }
    this.saved = { device: isDevice(x.device) ? x.device : randomBytes(8).toString("hex"), on: x.on === true, port: Number.isInteger(x.port) && x.port! > 1023 && x.port! < 65536 ? x.port : undefined, peers: Array.isArray(x.peers) ? x.peers.filter((p) => isDevice(p.device)) : [] };
    if (this.saved.on && this.saved.peers.length) void this.listen().catch(() => {});
  }
  state(): SyncState { return { role: "host", on: this.saved.on, name: this.o.name, peers: this.mine.map(({ device, name, at }) => ({ device, name, at, near: this.mine.some((p) => p.device === device && this.awake(p)) })).filter((p, i, all) => all.findIndex((q) => q.device === p.device) === i), open: this.open, address: this.port ? addresses().map((a) => `${a}:${this.port}`)[0] : undefined, asking: this.asking && { name: this.asking.name, code: this.asking.code }, found: [], busy: this.calling !== undefined, error: this.error }; }
  /** Something has been played here: a little later, once it is quiet, whoever is waiting is told. */
  later() { clearTimeout(this.soon); this.soon = setTimeout(() => { this.poke(this.o.profile()); }, 4000); this.soon.unref?.(); }
  /** Those that join the data of who is here now, the latest first. */
  private get mine() { const me = this.o.profile(); return this.saved.peers.filter((p) => (p.all ? !p.skip?.includes(me) : p.profile === me)).sort((a, b) => b.at - a.at); }
  private awake(p: Peer) { return this.near.has(`${p.profile}|${p.device}`); }
  /** Tells whoever has that person open; without one, everybody. */
  private poke(profile?: string, except = "") { let n = 0; for (const p of this.saved.peers) if (p.device !== except && (!profile || (p.open ?? p.profile) === profile)) { const k = `${p.profile}|${p.device}`, tell = this.near.get(k); if (tell) { n++; tell(); } else if (except) this.owed.add(k); } return n; }
  /** Joins what comes with what there is. `news` tells whether the others have something to come for: with nothing new, calling them would make them call each other for ever. */
  private join(who: string, p: Peer, theirs: Bundle, scores?: readonly string[]) {
    this.owed.delete(`${p.profile}|${p.device}`);
    return this.o.data(who, (s) => { const me = this.saved.device, was = JSON.stringify(s.bundle(me, scores)); s.take(me, theirs); const bundle = s.bundle(me, scores); return { bundle, news: JSON.stringify(bundle) !== was }; });
  }
  /** Somebody new here: the devices that are awake come to know. */
  people() { this.poke(); }
  /** The person asks for it here. The phone is the one that comes: if it is not awake there is nobody to call. */
  now() {
    clearTimeout(this.calling); this.calling = undefined; this.error = "";
    const others = this.mine.some((p) => this.awake(p)); if (this.poke(this.o.profile())) { this.calling = setTimeout(() => { this.calling = undefined; this.error = "asleep"; this.o.changed(); }, 20000); this.calling.unref?.(); } else this.error = others ? "elsewhere" : "asleep";
    this.o.changed(); return this.state();
  }
  private save() { const tmp = `${this.o.file}.tmp`; fs.writeFileSync(tmp, JSON.stringify(this.saved), { mode: 0o600 }); fs.renameSync(tmp, this.o.file); this.o.changed(); }
  private async listen() {
    if (this.server) return; const s = net.createServer((c) => { if (this.lines.size > 40) { c.destroy(); return; } this.lines.add(c); c.on("close", () => this.lines.delete(c)); void this.serve(new Line(c)).catch(() => {}).finally(() => c.end()); }); this.server = s;
    const at = (port: number) => new Promise<void>((ok, no) => { const bad = (e: Error) => { s.off("listening", good); no(e); }, good = () => { s.off("error", bad); ok(); }; s.once("error", bad); s.once("listening", good); s.listen(port, "0.0.0.0"); });
    try { await (this.saved.port ? at(this.saved.port).catch(() => at(0)) : at(0)); } catch (e) { this.server = null; this.error = "network"; this.o.changed(); throw e; }
    s.on("error", () => {}); this.port = (s.address() as net.AddressInfo).port; this.error = ""; if (this.saved.port !== this.port) { this.saved.port = this.port; this.save(); }
    if (!this.o.quiet) this.beacon = new Beacon(this.saved.device, this.o.name, this.port, (e) => { if (e) this.error = "network"; else if (this.error === "network") this.error = ""; this.o.changed(); });
  }
  /** Ready to be found by a new device, for five minutes. */
  async invite(open: boolean) {
    clearTimeout(this.closing); this.asking?.answer(false); this.asking = null;
    if (open && !this.o.lock.available()) throw new Error("El almacén seguro del sistema no está disponible: no se pueden guardar claves.");
    if (open) { await this.listen(); this.closing = setTimeout(() => { void this.invite(false); }, 300000); this.closing.unref?.(); }
    this.open = open; if (!open && !this.saved.peers.length) this.stop(); this.o.changed(); return this.state();
  }
  answer(ok: boolean) { this.asking?.answer(ok); return this.state(); }
  forget(device: string) { this.saved.peers = this.saved.peers.filter((p) => !(p.device === device && (p.all || p.profile === this.o.profile()))); if (!this.saved.peers.length && !this.open) this.stop(); this.save(); return this.state(); }
  /** The data of a profile that is no longer here are nobody's to ask for. */
  dropProfile(profile: string) { this.saved.peers = this.saved.peers.filter((p) => p.all || p.profile !== profile); for (const p of this.saved.peers) p.skip = [...new Set([...(p.skip ?? []), profile])]; if (!this.saved.peers.length) this.stop(); this.save(); }
  private stop() { this.beacon?.close(); this.beacon = null; this.server?.close(); this.server = null; for (const c of this.lines) c.destroy(); this.port = 0; }
  close() { clearTimeout(this.closing); clearTimeout(this.calling); clearTimeout(this.soon); this.asking?.answer(false); this.stop(); }

  private async serve(line: Line) {
    const x = await line.ask(); if (x.v !== VERSION) { line.json({ error: "version", v: VERSION }); return; }
    if (x.do === "pair") return this.pair(line, x); if (x.do === "sync") return this.exchange(line, x); if (x.do === "wait") return this.hold(line, x);
  }
  private async pair(line: Line, x: Record<string, unknown>) {
    if (!this.open || this.asking) { line.json({ error: this.open ? "busy" : "closed" }); return; } if (!isDevice(x.device)) return;
    const said = b32(x.commit), pair = generateKeyPairSync("x25519"), mac: Side = { device: this.saved.device, key: raw(pair.publicKey), nonce: randomBytes(32) }, name = label(x.name), profile = this.o.profile(); let answer!: (ok: boolean) => void; const answered = new Promise<boolean>((ok) => { answer = ok; });
    // One at a time from the very first word, so that nobody can try many codes at once.
    const mine = { name, code: "", answer }; this.asking = mine; const gone = () => answer(false); line.socket.once("close", gone);
    try {
      line.json({ device: mac.device, name: this.o.name, key: mac.key.toString("base64"), nonce: mac.nonce.toString("base64") });
      const y = await line.ask(), phone: Side = { device: x.device, key: b32(y.key), nonce: b32(y.nonce) }; if (!timingSafeEqual(promise(phone), said)) throw new Error("not what was promised");
      const key = secretOf(pair.privateKey, phone.key, mac, phone); mine.code = codeOf(mac, phone); this.o.changed();
      const done = line.read(180000).then((b) => unseal(key, b, "pair-phone").toString() === "yes", () => false); if (!(await answered) || !(await done)) { if (!line.socket.destroyed) line.json({ error: "no" }); return; }
      if (this.o.profile() !== profile) return; this.saved.peers = [...this.saved.peers.filter((p) => !(p.device === phone.device && p.profile === profile)), { device: phone.device, name, at: 0, profile, key: this.o.lock.encrypt(key.toString("base64")).toString("base64") }]; this.saved.on = true;
      line.send(seal(key, "yes", "pair-mac")); this.open = false; clearTimeout(this.closing); this.save();
    } finally { line.socket.off("close", gone); if (this.asking === mine) this.asking = null; this.o.changed(); }
  }
  /** Who it is, and the proof that they have the key. */
  private async prove(line: Line, x: Record<string, unknown>) {
    const p = this.saved.peers.find((q) => q.device === x.device && createHash("sha256").update(this.o.lock.decrypt(Buffer.from(q.key, "base64"))).digest("hex").slice(0, 16) === x.which); if (!p) { line.json({ error: "unknown" }); return null; }
    const key = Buffer.from(this.o.lock.decrypt(Buffer.from(p.key, "base64")), "base64"), n = randomBytes(16).toString("base64"), about = `${String(x.n).slice(0, 64)}|${n}`; line.json({ n });
    // Proof of the key first, small; only then is there room for the data.
    if (unseal(key, await line.read(), `hello|${about}`).toString() !== "hello") return null; line.send(seal(key, "hello", `welcome|${about}`)); return { p, key, about };
  }
  /** Stays on the line until there is something new. */
  private async hold(line: Line, x: Record<string, unknown>) {
    const who = await this.prove(line, x); if (!who) return; const { p, key, about } = who, k = `${p.profile}|${p.device}`;
    await new Promise<void>((ok) => { const tell = () => { line.send(seal(key, "now", `poke|${about}`)); done(); }, done = () => { if (this.near.get(k) === tell) { this.near.delete(k); this.o.changed(); } ok(); }; this.near.get(k)?.(); if (this.owed.delete(k)) { tell(); return; } this.near.set(k, tell); line.socket.once("close", done); line.socket.setKeepAlive(true, 20000); line.read(3600000).then(done, done); });
  }
  private async exchange(line: Line, x: Record<string, unknown>) {
    const who = await this.prove(line, x); if (!who) return; const { p, key, about } = who; line.most = MOST;
    const got = JSON.parse(unseal(key, await line.read(120000), `phone|${about}`).toString("utf8")) as { bundle: Bundle; scores: string[]; people?: unknown; to?: unknown; me?: unknown; data?: Bundle }; if (Array.isArray(got.people)) return this.everybody(line, who, got);
    // An older app does not say whose data it brings: only a link that was already at work goes on.
    if (!p.at || got.bundle?.v !== VERSION || got.bundle.device !== p.device) { line.send(seal(key, JSON.stringify({ error: "version" }), `mac|${about}`)); return; }
    const { bundle: back, news } = this.join(p.profile, p, got.bundle, got.scores);
    line.send(seal(key, JSON.stringify({ bundle: back }), `mac|${about}`)); p.at = Date.now(); clearTimeout(this.calling); this.calling = undefined; if (this.error === "asleep") this.error = ""; this.save(); if (news) this.poke(p.profile, p.device);
  }
  /** First who is who on both, then the data of one, by name: those of two people are never joined. */
  private everybody(line: Line, { p, key, about }: { p: Peer; key: Buffer; about: string }, got: { scores?: string[]; people?: unknown; to?: unknown; me?: unknown; data?: Bundle }) {
    const say = (x: object) => line.send(seal(key, JSON.stringify(x), `mac|${about}`)), before = this.o.people().length;
    for (const f of faces(got.people)) if (f.id !== FIRST && !p.skip?.includes(f.id) && !this.o.people().some((q) => q.id === f.id)) this.o.welcome(f);
    p.all = true; const people = this.o.people(), to = typeof got.to === "string" ? got.to : "", known = people.some((q) => q.id === to) && !p.skip?.includes(to);
    if (!got.data) { this.save(); say({ people, self: p.profile }); return; }
    if (got.data.v !== VERSION || got.data.device !== p.device) { say({ error: "version" }); return; }
    if (!known) { this.save(); say({ people, self: p.profile, gone: true }); return; }
    const [me] = faces([got.me]); if (me) this.o.adopt({ ...me, id: to });
    const { bundle: back, news } = this.join(to, p, got.data, got.scores), more = people.length > before;
    p.open = to; p.at = Date.now(); say({ people: this.o.people(), self: p.profile, bundle: back }); clearTimeout(this.calling); this.calling = undefined; if (this.error === "asleep" || this.error === "elsewhere") this.error = ""; this.save(); if (news || more) this.poke(more ? undefined : to, p.device);
  }
}
