import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { crc32, deflateRawSync } from "node:zlib";
import { midiToMusicXml, readMidi } from "../src/music/midifile";
import { headings, ImportError, readPack, readScoreFile } from "../src/music/importer";
import { musicXmlOf, readZip } from "../src/music/zip";
import type { Analysis } from "../src/engine/difficulty";

export function zip(files: Record<string, string | Uint8Array>, store = false) {
  const parts: Buffer[] = [], dir: Buffer[] = []; let at = 0;
  for (const [name, d] of Object.entries(files)) { const raw = Buffer.from(d as string), data = store ? raw : deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(30), c = Buffer.alloc(46), m = store ? 0 : 8;
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(m, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(m, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, data); dir.push(c, n); at += 30 + n.length + data.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 8); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, d, e]));
}
const vlq = (n: number) => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
type N = [tick: number, midi: number, len: number, ch?: number];
export function midi(tracks: N[][], { division = 480, meta = [] as number[] } = {}) {
  const chunk = (t: string, d: number[]) => [...Buffer.from(t), ...[24, 16, 8, 0].map((s) => (d.length >> s) & 255), ...d];
  const all = tracks.map((n, i) => { const ev = n.flatMap(([t, m, l, c = 0]) => [[t, 1, 0x90 | c, m, 80], [t + l, 0, 0x90 | c, m, 0]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let last = 0; return chunk("MTrk", [...(i ? [] : meta), ...ev.flatMap(([t, , s, m, v]) => { const d = vlq(t - last); last = t; return [...d, s, m, v]; }), 0, 0xff, 0x2f, 0]); });
  return new Uint8Array([...chunk("MThd", [0, 1, 0, tracks.length, division >> 8, division & 255]), ...all.flat()]);
}
const XML = '<?xml version="1.0"?><score-partwise><work><work-title>Mi &amp; tuya</work-title></work><identification><creator type="composer">Ana</creator><rights>CC0</rights></identification><part-list/></score-partwise>';
const ok = async () => ({ notes: 10, level: 2 }) as Analysis, enc = (s: string) => new TextEncoder().encode(s);
const scale: N[] = [60, 62, 64, 65, 67, 69, 71, 72].map((m, i) => [i * 480, m, 460]);
const reason = async (p: Promise<unknown>) => { try { await p; } catch (e) { assert.ok(e instanceof ImportError, String(e)); return e.reason; } return "accepted"; };

test("zip: stored and deflated, and broken files never pass", async () => {
  for (const s of [true, false]) { const z = readZip(zip({ "a/b.txt": "hola", "c.txt": "x".repeat(5000) }, s)); assert.deepEqual(z.map((e) => e.name), ["a/b.txt", "c.txt"]); assert.equal(Buffer.from(await z[0].read()).toString(), "hola"); assert.equal((await z[1].read()).length, 5000); }
  assert.throws(() => readZip(enc("nope"))); const b = zip({ "a.txt": "hola ".repeat(100) }); b[40] ^= 255; await assert.rejects(async () => { for (const e of readZip(b)) await e.read(); });
});
test("zip: an entry that says it is small and unpacks into a lot is stopped", async () => { const b = zip({ "a.txt": "0".repeat(100000) }), v = new DataView(b.buffer, b.byteOffset); for (let i = b.length - 60; i > 0; i--) if (v.getUint32(i, true) === 0x02014b50) { v.setUint32(i + 24, 10, true); break; } await assert.rejects(readZip(b)[0].read()); });
test("mxl: the score is the one the container names", async () => assert.equal(await musicXmlOf(zip({ "META-INF/container.xml": '<container><rootfiles><rootfile full-path="b.xml"/></rootfiles></container>', "a.xml": "<no/>", "b.xml": XML })), XML));
test("every score of the library is readable as a zip", async () => { for (const f of fs.readdirSync("public/library/scores").slice(0, 200)) assert.match(await musicXmlOf(new Uint8Array(fs.readFileSync(`public/library/scores/${f}`))), /<score-(partwise|timewise)/, f); });
test("titles and authors come out clean", () => { const h = headings(XML, "x.xml"); assert.deepEqual([h.title, h.composer, h.rights], ["Mi & tuya", "Ana", "CC0"]); assert.equal(headings("<score-partwise/>", "Mi_pieza.musicxml").title, "Mi pieza"); });
test("MIDI: a scale in quarters stays a scale in quarters", () => {
  const { xml } = midiToMusicXml(midi([scale]), "Escala"); assert.equal((xml.match(/<step>/g) ?? []).length, 8); assert.equal((xml.match(/<type>quarter</g) ?? []).length, 8); assert.equal((xml.match(/<measure /g) ?? []).length, 2); assert.ok(xml.includes("<work-title>Escala</work-title>"));
});
test("MIDI: metre, key, tempo and title are kept", () => { const { xml, title } = midiToMusicXml(midi([scale], { meta: [0, 0xff, 3, 4, ...Buffer.from("Vals"), 0, 0xff, 0x58, 4, 3, 2, 24, 8, 0, 0xff, 0x59, 2, 0xfe, 0, 0, 0xff, 0x51, 3, 0x0f, 0x42, 0x40] })); assert.equal(title, "Vals"); assert.ok(xml.includes("<beats>3</beats>")); assert.ok(xml.includes("<fifths>-2</fifths>")); assert.ok(xml.includes('<sound tempo="60"/>')); });
test("MIDI: human timing lands on the nearest value; triplets are triplets", () => {
  const loose = midiToMusicXml(midi([scale.map(([t, m, l], i) => [t + [11, -9, 14, 0, -12, 7, 3, -5][i] + 20, m, l - 40])])).xml; assert.equal((loose.match(/<type>quarter</g) ?? []).length, 8);
  const tr = midiToMusicXml(midi([[0, 160, 320, 480, 640, 800].map((t, i) => [t, 60 + i, 150])])).xml; assert.equal((tr.match(/<actual-notes>3/g) ?? []).length, 6);
});
test("MIDI: two tracks are two hands; one track is split by height; drums are left out", () => {
  const low: N[] = [[0, 36, 1900], [1920, 43, 1900]], hand = (x: string, n: number) => (x.match(new RegExp(`<pitch>(?:(?!</note>).)*<staff>${n}<`, "g")) ?? []).length;
  for (const t of [[scale, low], [[...scale, ...low]]]) { const { xml } = midiToMusicXml(midi(t)); assert.equal(hand(xml, 1), 8); assert.equal(hand(xml, 2), 2); }
  assert.equal(readMidi(midi([[...scale, [0, 38, 100, 9]]])).notes.length, 8);
});
test("MIDI: a bar line crossed by a note is a tie, and every bar adds up", () => {
  const { xml } = midiToMusicXml(midi([[[0, 60, 480], [1440, 64, 960], [2400, 67, 1440], [3000, 55, 77]]])); assert.ok(xml.includes('<tie type="start"/>') && xml.includes('<tie type="stop"/>'));
  for (const m of xml.split("<measure ").slice(1)) for (const half of m.split("</backup>")) { let s = 0; for (const n of half.split("<note>").slice(1)) if (!n.startsWith("<chord/>")) s += Number(/<duration>(\d+)/.exec(n)![1]); assert.equal(s, 48, m.slice(0, 200)); }
});
test("MIDI: garbage is refused without hanging", () => { assert.throws(() => readMidi(enc("RIFF1234"))); assert.throws(() => readMidi(midi([[]])), /empty/); const m = midi([scale]); for (let i = 14; i < m.length; i++) { const b = m.slice(); b[i] ^= 0xff; try { midiToMusicXml(b); } catch { /* A refusal is fine. */ } } for (let n = 0; n < m.length; n += 3) { try { midiToMusicXml(m.slice(0, n)); } catch { /* same */ } } });
test("import: each kind of file, and why each bad one is refused", async () => {
  assert.equal((await readScoreFile({ name: "a.musicxml", data: enc(XML) }, ok)).title, "Mi & tuya"); assert.equal((await readScoreFile({ name: "b.mxl", data: zip({ "s.xml": XML }) }, ok)).composer, "Ana"); assert.equal((await readScoreFile({ name: "Vals.mid", data: midi([scale]) }, ok)).title, "Vals");
  assert.equal(await reason(readScoreFile({ name: "a.pdf", data: enc("%PDF") }, ok)), "kind"); assert.equal(await reason(readScoreFile({ name: "a.xml", data: enc("<html/>") }, ok)), "unreadable"); assert.equal(await reason(readScoreFile({ name: "a.mid", data: midi([[]]) }, ok)), "empty");
  assert.equal(await reason(readScoreFile({ name: "a.xml", data: enc(XML) }, async () => { throw new Error("x"); })), "unreadable"); assert.equal(await reason(readScoreFile({ name: "a.xml", data: enc(XML) }, async () => ({ notes: 0 }) as Analysis)), "empty"); assert.equal(await reason(readScoreFile({ name: "a.xml", data: new Uint8Array(26e6) }, ok)), "size");
});
test("packs: complete ones go in; without licence or source they do not", async () => {
  const pack = (o: object, s: object = {}) => ({ name: "p.harmonia-pack", data: zip({ "pack.json": JSON.stringify({ format: "nodus-harmonia-pack", version: 1, name: "Mi paquete", author: "Yo", scores: [{ file: "a.xml", title: "Uno", composer: "Ana", license: "CC0-1.0", source: "https://example.org", ...s }], ...o }), "a.xml": XML }) });
  const r = await readPack(pack({}), ok); assert.equal(r.scores.length, 1); assert.deepEqual([r.scores[0].title, r.scores[0].pack, r.scores[0].license], ["Uno", "Mi paquete", "CC0-1.0"]);
  assert.equal(await reason(readPack(pack({}, { license: "" }), ok)), "license"); assert.equal(await reason(readPack(pack({}, { source: undefined }), ok)), "license"); assert.equal(await reason(readPack(pack({}, { file: "../x" }), ok)), "pack"); assert.equal(await reason(readPack(pack({ version: 2 }), ok)), "pack"); assert.equal(await reason(readPack({ name: "x.zip", data: zip({ "a.xml": XML }) }, ok)), "pack");
});
