/** A phone or tablet that joins its data with a computer's. The app around the page finds it and encrypts; here is what is sent and when. */
import type { Bundle } from "../../electron/merge";
import type { SyncPeer, SyncState } from "../../shared/api";
import type { Store } from "../../electron/store";

type Native = { postMessage(x: Record<string, unknown>): Promise<unknown> };
const native = () => (window as { webkit?: { messageHandlers?: { sync?: Native } } }).webkit?.messageHandlers?.sync;
export const canSync = () => native() !== undefined;
interface Saved { device: string; peers: (SyncPeer & { profile: string; joined: boolean; /** Scores and performances it already has. */ has?: string[] })[] }
const why = (e: unknown) => { const m = String((e as Error)?.message ?? e); return ["away", "odd", "refused", "unknown", "version", "closed", "busy", "network"].find((x) => m.includes(x)) ?? "network"; };
export class Guest {
  private saved: Saved = { device: "", peers: [] }; private name = ""; private found: { id: string; name: string }[] = []; private code: { id: string; name: string; code: string } | null = null; private busy = false; private error = ""; private soon: ReturnType<typeof setTimeout> | undefined; private seen = new Set<string>(); private turn = 0;
  constructor(private o: { store: Store; profile: string; read: () => Promise<unknown>; write: (x: Saved) => Promise<void>; changed: () => void; merged: () => void }) {}
  async start() {
    const x = (await this.o.read()) as Partial<Saved> | undefined; this.saved = { device: x?.device ?? [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join(""), peers: x?.peers ?? [] }; if (!x?.device) await this.o.write(this.saved);
    this.name = String(await native()!.postMessage({ do: "name" }));
    addEventListener("harmonia-sync", (e) => { const d = (e as CustomEvent<{ found: { id: string; name: string }[]; blocked: boolean }>).detail; this.found = d.found; if (d.blocked) this.error = "network"; else if (this.error === "network" || this.error === "away") this.error = "";
      // As soon as the computer shows up, and not again until it goes and comes back.
      const here = new Set(d.found.map((f) => f.id)), fresh = this.mine.some((p) => here.has(p.device) && !this.seen.has(p.device)); this.seen = here; this.o.changed(); if (fresh) void this.now().then(() => this.wait()); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && this.mine.length) { this.look(); void this.now().then(() => this.wait()); } });
    setInterval(() => { if (document.visibilityState === "visible" && this.mine.length) void this.now(); }, 120000);
    if (this.mine.length) this.look();
  }
  private get mine() { return this.saved.peers.filter((p) => p.profile === this.o.profile); }
  private look() { void native()!.postMessage({ do: "look" }).catch(() => {}); }
  state(): SyncState { return { role: "guest", on: this.mine.length > 0, name: this.name, peers: this.mine.map(({ device, name, at }) => ({ device, name, at })), open: false, asking: this.code && { name: this.code.name, code: this.code.code }, found: this.found.filter((f) => !this.mine.some((p) => p.device === f.id)), busy: this.busy, error: this.error }; }
  open(on: boolean) { if (on) this.look(); return this.state(); }
  async join(id: string) {
    this.error = ""; this.busy = true; this.o.changed();
    try { const r = (await native()!.postMessage({ do: "pair", id, device: this.saved.device, profile: this.o.profile })) as { code: string; name: string; id?: string }; this.code = { ...r, id: r.id ?? id }; } catch (e) { this.error = why(e); } finally { this.busy = false; this.o.changed(); }
    return this.state();
  }
  async answer(ok: boolean) {
    const c = this.code; if (!c) return this.state(); this.busy = ok; this.o.changed();
    try { if (await native()!.postMessage({ do: "confirm", ok })) { this.saved.peers = [...this.saved.peers.filter((p) => !(p.device === c.id && p.profile === this.o.profile)), { device: c.id, name: c.name, at: 0, profile: this.o.profile, joined: false }]; await this.o.write(this.saved); } } catch (e) { this.error = why(e) === "odd" ? "refused" : why(e); }
    this.code = null; this.busy = false; this.o.changed(); if (this.mine.some((p) => p.device === c.id && !p.joined)) { await this.now(); this.wait(); } return this.state();
  }
  async forget(device: string) { await native()!.postMessage({ do: "forget", id: device, profile: this.o.profile }); this.saved.peers = this.saved.peers.filter((p) => !(p.device === device && p.profile === this.o.profile)); await this.o.write(this.saved); this.o.changed(); return this.state(); }
  async leave() { for (const p of this.mine) await this.forget(p.device); }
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
        try { await native()!.postMessage({ do: "wait", id: p.device, device: this.saved.device, profile: this.o.profile }); if (!here()) return; while (this.busy) await new Promise((r) => setTimeout(r, 200)); await this.now(); }
        // Away, or an older version that does not know how to wait: it is still joined every two minutes.
        catch { if (Date.now() - since < 60000) await new Promise((r) => setTimeout(r, 30000)); }
      }
    })();
  }
  async now() {
    if (this.busy) return this.state(); this.busy = true; this.o.changed();
    for (const p of this.mine) try {
      const { store } = this.o, body = JSON.stringify({ bundle: store.bundle(this.saved.device, p.has ?? [], !p.joined), scores: store.scoresHere() }), back = JSON.parse(String(await native()!.postMessage({ do: "send", id: p.device, device: this.saved.device, profile: this.o.profile, body }))) as { bundle?: Bundle; error?: string };
      if (!back.bundle || back.bundle.v !== 1) throw new Error("version"); store.take(this.saved.device, back.bundle); p.at = Date.now(); p.joined = true; p.has = [...back.bundle.imports, ...(back.bundle.performances ?? [])].map((r) => String(r.id)); this.error = ""; await this.o.write(this.saved); this.o.merged();
    } catch (e) { this.error = why(e); }
    this.busy = false; this.o.changed(); return this.state();
  }
}
