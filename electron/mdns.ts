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
export const addresses = () => Object.values(os.networkInterfaces()).flat().filter((x) => x && x.family === "IPv4" && !x.internal).map((x) => x!.address);
/** Everything a phone needs to find it: the service, its port and its addresses. With no time to live, that it has gone. */
export function answer(id: string, port: number, ips: string[], label: string, ttl = 120): Buffer {
  const service = SERVICE.split("."), instance = name([label, ...service]), host = name([`harmonia-${id}`, "local"]), srv = Buffer.alloc(6); srv.writeUInt16BE(port, 4); const txt = Buffer.from(`id=${id}`);
  const list = [record(name(service), 12, instance, ttl, false), record(instance, 33, Buffer.concat([srv, host]), ttl, true), record(instance, 16, Buffer.concat([Buffer.from([txt.length]), txt]), ttl, true), ...ips.map((ip) => record(host, 1, Buffer.from(ip.split(".").map(Number)), ttl, true))];
  const head = Buffer.alloc(12); head.writeUInt16BE(0x8400, 2); head.writeUInt16BE(list.length, 6); return Buffer.concat([head, ...list]);
}
export class Beacon {
  private socket: dgram.Socket | null = null; private timer: ReturnType<typeof setInterval> | undefined; private joined = "";
  constructor(private id: string, private label: string, private port: number, private failed: (e: Error) => void) {
    const s = dgram.createSocket({ type: "udp4", reuseAddr: true }), mine = new Set([SERVICE, `${label}.${SERVICE}`.toLowerCase(), `harmonia-${id}.local`]); this.socket = s;
    s.on("error", (e) => { this.failed(e); this.close(); });
    s.on("message", (m) => { if (questions(m).some((q) => mine.has(q.name))) this.say(); });
    s.bind(PORT, () => { try { s.setMulticastTTL(255); this.join(); this.say(); } catch (e) { this.failed(e as Error); } });
    // Moving to another Wi-Fi changes the addresses.
    this.timer = setInterval(() => { this.join(); }, 15000); this.timer.unref?.();
  }
  private join() { const ips = addresses(), now = ips.join(); if (now === this.joined || !this.socket) return; for (const ip of ips) try { this.socket.addMembership(GROUP, ip); } catch { /* already in */ } this.joined = now; this.say(); }
  private say(ttl = 120, then?: () => void) {
    const ips = addresses(), s = this.socket; if (!s || !ips.length) { then?.(); return; } let left = ips.length; const m = answer(this.id, this.port, ips, this.label, ttl);
    for (const ip of ips) try { s.setMulticastInterface(ip); s.send(m, PORT, GROUP, () => { if (--left === 0) then?.(); }); } catch { if (--left === 0) then?.(); }
  }
  close() { clearInterval(this.timer); const s = this.socket; if (!s) return; this.say(0, () => { try { s.close(); } catch { /* closed */ } }); this.socket = null; }
}
