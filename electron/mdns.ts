/** Says on the local network that Harmonia is here, the way printers do (DNS-SD over mDNS), so that a phone finds it by itself. */
import dgram from "node:dgram";
import os from "node:os";
export const SERVICE = "_nodusharmonia._tcp.local", GROUP = "224.0.0.251", PORT = 5353;
const name = (labels: string[]) => Buffer.concat([...labels.map((l) => { const b = Buffer.from(l).subarray(0, 63); return Buffer.concat([Buffer.from([b.length]), b]); }), Buffer.from([0])]);
const record = (n: Buffer, type: number, data: Buffer, ttl: number, only: boolean) => { const h = Buffer.alloc(10); h.writeUInt16BE(type, 0); h.writeUInt16BE(only ? 0x8001 : 1, 2); h.writeUInt32BE(ttl, 4); h.writeUInt16BE(data.length, 8); return Buffer.concat([n, h, data]); };
/** The names and types asked for, or none if it is not a question or makes no sense. */
export function questions(b: Buffer): { name: string; type: number }[] {
  if (b.length < 12 || b[2] & 0x80) return []; const out: { name: string; type: number }[] = []; let at = 12;
  for (let k = b.readUInt16BE(4); k > 0 && at < b.length; k--) {
    const labels: string[] = []; let i = at, hops = 0, end = -1;
    for (;;) { const n = b[i]; if (n === undefined) return out; if (n === 0) { i++; break; } if ((n & 0xc0) === 0xc0) { if (i + 1 >= b.length || ++hops > 20) return out; if (end < 0) end = i + 2; i = ((n & 0x3f) << 8) | b[i + 1]; continue; } labels.push(b.toString("utf8", i + 1, i + 1 + n)); i += n + 1; }
    at = end < 0 ? i : end; if (at + 4 > b.length) return out; out.push({ name: labels.join(".").toLowerCase(), type: b.readUInt16BE(at) }); at += 4;
  }
  return out;
}
/** Where others on the same network can reach this computer. The tunnels of a VPN have a single address and lead elsewhere; without any other, they are what there is. */
export function addresses(all = os.networkInterfaces()) {
  const l = Object.values(all).flat().filter((x) => x && x.family === "IPv4" && !x.internal && !x.address.startsWith("169.254.")).map((x) => x!), real = l.filter((x) => x.netmask !== "255.255.255.255");
  return (real.length ? real : l).map((x) => x.address);
}
/** Everything a phone needs to find it: the service, its port and its addresses. With no time to live, that it has gone. */
export function answer(id: string, port: number, ips: string[], label: string, ttl = 120): Buffer {
  const service = SERVICE.split("."), instance = name([label, ...service]), host = name([`harmonia-${id}`, "local"]), srv = Buffer.alloc(6); srv.writeUInt16BE(port, 4); const txt = Buffer.from(`id=${id}`);
  const list = [record(name(service), 12, instance, ttl, false), record(instance, 33, Buffer.concat([srv, host]), ttl, true), record(instance, 16, Buffer.concat([Buffer.from([txt.length]), txt]), ttl, true), ...ips.map((ip) => record(host, 1, Buffer.from(ip.split(".").map(Number)), ttl, true))];
  const head = Buffer.alloc(12); head.writeUInt16BE(0x8400, 2); head.writeUInt16BE(list.length, 6); return Buffer.concat([head, ...list]);
}
/** One socket for each network: with a single one, everything would leave by the network set last, which may be a VPN where no phone is listening. */
export class Beacon {
  private sockets = new Map<string, dgram.Socket>(); private timer: ReturnType<typeof setInterval> | undefined; private again: ReturnType<typeof setTimeout>[] = []; private mine: Set<string>; private bad = false;
  constructor(private id: string, private label: string, private port: number, private failed: (e: Error | null) => void, private at = { group: GROUP, port: PORT, addresses: () => addresses() }) {
    this.mine = new Set([SERVICE, `${label}.${SERVICE}`.toLowerCase(), `harmonia-${id}.local`]); this.join();
    // A packet may get lost on Wi-Fi: it is said again shortly after, and then now and then. Moving to another network changes the addresses.
    this.again = [1000, 3000].map((ms) => { const x = setTimeout(() => this.say(), ms); x.unref?.(); return x; });
    let n = 0; this.timer = setInterval(() => { this.join(); if (++n % 3 === 0) this.say(); }, 10000); this.timer.unref?.();
  }
  private join() {
    const ips = this.at.addresses(); for (const [ip, s] of this.sockets) if (!ips.includes(ip)) { this.sockets.delete(ip); try { s.close(); } catch { /* closed */ } }
    for (const ip of ips) if (!this.sockets.has(ip)) {
      const s = dgram.createSocket({ type: "udp4", reuseAddr: true }); this.sockets.set(ip, s);
      const lost = (e: Error) => { if (this.sockets.get(ip) !== s) return; this.sockets.delete(ip); try { s.close(); } catch { /* closed */ } if (!this.sockets.size) this.failed(e); };
      s.on("error", lost); s.on("message", (m) => { if (questions(m).some((q) => this.mine.has(q.name))) this.say(ip); });
      s.bind(this.at.port, () => { try { s.setMulticastTTL(255); s.addMembership(this.at.group, ip); s.setMulticastInterface(ip); this.say(ip); } catch (e) { lost(e as Error); } });
    }
  }
  private say(only?: string, ttl = 120, then?: (s: dgram.Socket) => void) {
    for (const [ip, s] of this.sockets) if (!only || ip === only) try { s.send(answer(this.id, this.port, [ip], this.label, ttl), this.at.port, this.at.group, (e) => { if (ttl && Boolean(e) !== this.bad) { this.bad = Boolean(e); this.failed(e); } then?.(s); }); } catch { then?.(s); }
  }
  close() { clearInterval(this.timer); this.again.forEach(clearTimeout); this.say(undefined, 0, (s) => { try { s.close(); } catch { /* closed */ } }); this.sockets.clear(); }
}
