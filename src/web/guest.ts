/** A phone or tablet that joins its data with a computer's. The app around the page finds it and encrypts; here is what is sent and when. */
import type { Bundle } from "../../electron/merge";
import type { SyncPeer, SyncState } from "../../shared/api";
import type { Store } from "../../electron/store";
import { faces, FIRST, namesake, type Face } from "../../shared/profiles";

type Native = { postMessage(x: Record<string, unknown>): Promise<unknown> };
const native = () => (window as { webkit?: { messageHandlers?: { sync?: Native } } }).webkit?.messageHandlers?.sync;
export const canSync = () => native() !== undefined;
/** One person here and who they are on that computer. The link is between the devices: `key` is the profile it was made with, when it was another. */
interface Peer extends SyncPeer { profile: string; joined: boolean; /** Scores and performances it already has. */ has?: string[]; key?: string; /** Their profile there; without one, still to be settled. */ to?: string; /** Unlinked for this person only. */ off?: boolean }
interface Saved { device: string; peers: Peer[] }
interface Back { people?: unknown; self?: string; bundle?: Bundle; gone?: boolean; error?: string }
const why = (e: unknown) => { const m = String((e as Error)?.message ?? e); return ["away", "odd", "refused", "unknown", "version", "closed", "busy", "network"].find((x) => m.includes(x)) ?? "network"; };
export class Guest {
  private saved: Saved = { device: "", peers: [] }; private name = ""; private found: { id: string; name: string }[] = []; private code: { id: string; name: string; code: string } | null = null; private busy = false; private error = ""; private soon: ReturnType<typeof setTimeout> | undefined; private seen = new Set<string>(); private turn = 0; private ask: { peer: Peer; people: Face[] } | null = null;
  constructor(private o: { store: Store; profile: string; people: () => Face[]; put: (p: Face) => Promise<unknown>; read: () => Promise<unknown>; write: (x: Saved) => Promise<void>; changed: () => void; merged: () => void }) {}
  /** Whoever is new here is in on the links there are: their data have not gone anywhere yet. */
  private everyone() {
    const { peers } = this.saved; for (const device of new Set(peers.map((p) => p.device))) { const by = peers.find((p) => p.device === device && p.to && !p.off); if (by) for (const f of this.o.people()) if (!peers.some((p) => p.device === device && p.profile === f.id)) peers.push({ device, name: by.name, at: 0, profile: f.id, joined: false, key: by.key ?? by.profile }); }
  }
  async start() {
    const x = (await this.o.read()) as Partial<Saved> | undefined; this.saved = { device: x?.device ?? [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join(""), peers: x?.peers ?? [] }; this.everyone(); if (!x?.device) await this.o.write(this.saved);
    this.name = String(await native()!.postMessage({ do: "name" }));
    addEventListener("harmonia-sync", (e) => { const d = (e as CustomEvent<{ found: { id: string; name: string }[]; blocked: boolean }>).detail; this.found = d.found; if (d.blocked) this.error = "network"; else if (this.error === "network" || this.error === "away") this.error = "";
      // As soon as the computer shows up, and not again until it goes and comes back.
      const here = new Set(d.found.map((f) => f.id)), fresh = this.mine.some((p) => here.has(p.device) && !this.seen.has(p.device)); this.seen = here; this.o.changed(); if (fresh) void this.now().then(() => this.wait()); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && this.mine.length) { this.look(); void this.now().then(() => this.wait()); } });
    setInterval(() => { if (document.visibilityState === "visible" && this.mine.length) void this.now(); }, 120000);
    if (this.mine.length) this.look();
  }
  private get mine() { return this.saved.peers.filter((p) => p.profile === this.o.profile && !p.off); }
  private look() { void native()!.postMessage({ do: "look" }).catch(() => {}); }
  state(): SyncState { return { role: "guest", on: this.mine.length > 0, name: this.name, peers: this.mine.map(({ device, name, at }) => ({ device, name, at })), open: false, asking: this.code && { name: this.code.name, code: this.code.code }, found: this.found.filter((f) => !this.mine.some((p) => p.device === f.id)), busy: this.busy, error: this.error, who: this.ask ? { name: this.ask.peer.name, people: this.ask.people } : undefined }; }
  open(on: boolean) { if (on) this.look(); return this.state(); }
  async join(id: string) {
    this.error = ""; this.busy = true; this.o.changed();
    try { const r = (await native()!.postMessage({ do: "pair", id, device: this.saved.device, profile: this.o.profile })) as { code: string; name: string; id?: string }; this.code = { ...r, id: r.id ?? id }; } catch (e) { this.error = why(e); } finally { this.busy = false; this.o.changed(); }
    return this.state();
  }
  async answer(ok: boolean) {
    const c = this.code; if (!c) return this.state(); this.busy = ok; this.o.changed();
    try { if (await native()!.postMessage({ do: "confirm", ok })) { const me = this.o.profile, rest = this.saved.peers.filter((p) => !(p.device === c.id && p.profile === me)); for (const p of rest) if (p.device === c.id && p.to) p.key = me; this.saved.peers = [...rest, { device: c.id, name: c.name, at: 0, profile: me, joined: false }]; await this.o.write(this.saved); } } catch (e) { this.error = why(e) === "odd" ? "refused" : why(e); }
    this.code = null; this.busy = false; this.o.changed(); if (this.mine.some((p) => p.device === c.id && !p.joined)) { await this.now(); this.wait(); } return this.state();
  }
  async forget(device: string) { const of = this.saved.peers.filter((p) => p.device === device); for (const profile of new Set([this.o.profile, ...of.map((p) => p.key ?? p.profile)])) await native()!.postMessage({ do: "forget", id: device, profile }); this.saved.peers = this.saved.peers.filter((p) => p.device !== device); this.ask = null; await this.o.write(this.saved); this.o.changed(); return this.state(); }
  /** Only this person: the others here go on as they were. */
  async leave() { for (const p of this.mine) p.off = true; this.ask = null; await this.o.write(this.saved); this.o.changed(); }
  /** The person says which of those on the computer they are, or that they are none. */
  async who(id: string | null) {
    const a = this.ask; if (!a || this.busy) return this.state(); const there = a.people.find((f) => f.id === id); if (id && !there) return this.state();
    this.ask = null; await this.settle(a.peer, there); return this.now();
  }
  /** With nobody there to be, they get a profile of their own. The first profile of each device has the same id, so it needs another. */
  private async settle(p: Peer, there?: Face) {
    p.to = there?.id ?? (p.profile === FIRST ? `p-${crypto.randomUUID()}` : p.profile); const me = this.o.people().find((f) => f.id === p.profile); if (there?.name && me && !me.name) await this.o.put({ ...there, id: p.profile }); await this.o.write(this.saved);
  }
  private async tell(p: Peer, x: object) { const back = JSON.parse(String(await native()!.postMessage({ do: "send", id: p.device, device: this.saved.device, profile: p.key ?? p.profile, body: JSON.stringify(x) }))) as Back; if (back.error) throw new Error(back.error); return back; }
  /** Who is who on both, before anything is joined. False while the person has to say so. */
  private async meet(p: Peer) {
    this.everyone(); const open = () => this.saved.peers.filter((q) => q.device === p.device && !q.off && !q.to && this.o.people().some((f) => f.id === q.profile)); if (!open().length) return true;
    let there: Face[] | undefined; const ask = async (q: Peer) => { const back = await this.tell(q, { people: [] }); if (!Array.isArray(back.people)) throw new Error("version"); there = faces(back.people); return back; };
    // Links from before this could be told: each was made with somebody there, and the computer knows who.
    for (const q of open().filter((q) => q.joined)) q.to = (await ask(q)).self;
    if (!there) await ask(p);
    const free = () => there!.filter((f) => !this.saved.peers.some((q) => q.device === p.device && q.to === f.id));
    // Whoever is playing goes first, so that nobody takes their place. Just linked, two without a name are the same person, as the figures on both screens say.
    if (!p.to) {
      const me = this.o.people().find((f) => f.id === p.profile)!, same = me.name || !p.key ? namesake(me.name, free()) : undefined;
      if (!same && !p.key && free().length) { this.ask = { peer: p, people: free() }; this.error = ""; return false; } await this.settle(p, same);
    }
    this.everyone(); for (const q of open()) { const { name } = this.o.people().find((f) => f.id === q.profile)!; await this.settle(q, name ? namesake(name, free()) : undefined); }
    await this.o.write(this.saved); return true;
  }
  /** Whoever has no name here takes the one they have there, unless it is only the name of this device, given for want of another. */
  private async call(p: Peer, there: Face[]) {
    for (const q of this.saved.peers) { const f = q.device === p.device && !q.off ? there.find((x) => x.id === q.to) : undefined, me = f && this.o.people().find((x) => x.id === q.profile); if (f?.name && me && !me.name && f.name !== this.name.slice(0, 40)) await this.o.put({ ...f, id: me.id }); }
  }
  /** Those on the computer who were not here. One deleted here keeps its place in the list, and so does not come back. */
  private async greet(p: Peer, there: Face[]) {
    for (const f of there) if (!this.saved.peers.some((q) => q.device === p.device && q.to === f.id)) {
      const mine = this.o.people(), id = f.id === FIRST || mine.some((m) => m.id === f.id) ? `p-${crypto.randomUUID()}` : f.id;
      try { await this.o.put({ ...f, id, name: f.name || p.name.slice(0, 40) }); } catch { return; /* no room for more */ }
      this.saved.peers.push({ device: p.device, name: p.name, at: 0, profile: id, joined: false, key: p.key ?? p.profile, to: f.id });
    }
  }
  /** A file, for the person to put where they like. */
  async give(name: string, data: Uint8Array) { let s = ""; for (let i = 0; i < data.length; i += 8192) s += String.fromCharCode(...data.subarray(i, i + 8192)); return (await native()!.postMessage({ do: "give", name, data: btoa(s) })) === true; }
  /** Something has been played: a little later, once it is quiet. */
  later() { if (!this.mine.length) return; clearTimeout(this.soon); this.soon = setTimeout(() => void this.now(), 5000); }
  /** On the line with each computer while this is on screen, to know at once when there is something new there. */
  private wait() {
    const turn = ++this.turn, here = () => turn === this.turn && document.visibilityState === "visible";
    for (const p of this.mine) void (async () => {
      while (here() && this.mine.includes(p)) {
        const since = Date.now();
        try { await native()!.postMessage({ do: "wait", id: p.device, device: this.saved.device, profile: p.key ?? p.profile }); if (!here()) return; while (this.busy) await new Promise((r) => setTimeout(r, 200)); await this.now(); }
        // Away, or an older version that does not know how to wait: it is still joined every two minutes.
        catch { if (Date.now() - since < 60000) await new Promise((r) => setTimeout(r, 30000)); }
      }
    })();
  }
  async now() {
    if (this.busy) return this.state(); this.busy = true; this.o.changed();
    for (const p of this.mine) try {
      const { store } = this.o, bundle = () => store.bundle(this.saved.device, p.has ?? [], !p.joined); let back: Back;
      try {
        if (!(await this.meet(p))) continue;
        const all = this.o.people(), people = this.saved.peers.flatMap((q) => { const f = q.device === p.device && !q.off && q.to ? all.find((x) => x.id === q.profile) : undefined; return f ? [{ ...f, id: q.to!, name: f.name || this.name.slice(0, 40) }] : []; });
        // Named otherwise than before: an older computer, which would not look at whose they are, does not take them.
        back = await this.tell(p, { people, to: p.to, me: all.find((x) => x.id === p.profile && x.name !== p.name), data: bundle(), scores: store.scoresHere() });
      } catch (e) {
        // An older computer, with a link that was already at work, goes on as it did.
        if (why(e) !== "version" || !p.joined || p.to) throw e; back = await this.tell(p, { bundle: bundle(), scores: store.scoresHere() });
      }
      if (back.gone) { p.off = true; await this.o.write(this.saved); continue; }
      if (!back.bundle || back.bundle.v !== 1) throw new Error("version"); store.take(this.saved.device, back.bundle); p.at = Date.now(); p.joined = true; p.has = [...back.bundle.imports, ...(back.bundle.performances ?? [])].map((r) => String(r.id)); this.error = "";
      if (back.people) { await this.call(p, faces(back.people)); await this.greet(p, faces(back.people)); } await this.o.write(this.saved); this.o.merged();
    } catch (e) { this.error = why(e); }
    this.busy = false; this.o.changed(); return this.state();
  }
}
