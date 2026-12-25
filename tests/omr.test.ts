import assert from "node:assert/strict";
import { test } from "node:test";
import { toMusicXml, valueOf } from "../src/omr/musicxml";
import { CANVAS, readPage, rotate, type Grey } from "../src/omr/page";
import type { Token } from "../src/omr/vocabulary";
import { random } from "./helpers";

/** Tokens from compact words: `4C5u` is a quarter C5 in the upper staff; `+` joins what sounds together; `|` ends the bar. */
const tok = (rhythm: string, pitch = ".", position = ".", lift = "."): Token => ({ rhythm, pitch, lift, articulation: ".", slur: ".", position });
const POS: Record<string, string> = { u: "upper", U: "upper2", l: "lower", L: "lower2" };
const words = (s: string): Token[] => s.split(/\s+/).flatMap((w) => { if (w === "+") return [tok("chord")]; if (w === "|") return [tok("barline")]; const m = /^(\d+\.?)([A-G]\d|r)(#|b)?([uUlL])$/.exec(w); if (!m) return [tok(w)]; return [tok(`${m[2] === "r" ? "rest" : "note"}_${m[1]}`, m[2] === "r" ? "_" : m[2], POS[m[4]], m[3] ?? "_")]; });
const HEAD = "clef_G2 + clef_F4 keySignature_0 timeSignature/4 ", head = (s: string) => { const t = words(HEAD + s); t[0].position = "upper"; t[2].position = "lower"; return t; };
const bars = (xml: string) => xml.split("<measure ").slice(1).map((b) => { let at = 0, last = 0; const out: string[] = []; for (const m of b.matchAll(/<(note|backup|forward)>([\s\S]*?)<\/\1>/g)) { const d = Number(/<duration>(\d+)/.exec(m[2])?.[1] ?? 0); if (m[1] === "backup") at -= d; else if (m[1] === "forward") at += d; else { const c = m[2].includes("<chord/>"); if (!c) last = at; const s = /<step>(\w)/.exec(m[2]); if (s) out.push(`${s[1]}${/<octave>(\d)/.exec(m[2])![1]}@${last}`); if (!c) at += d; } } return out.sort(); });

test("lengths of the written values", () => { const q = valueOf("note_4").ticks; assert.equal(valueOf("note_2").ticks, 2 * q); assert.equal(valueOf("note_4.").ticks, 1.5 * q); assert.equal(valueOf("note_8").ticks * 2, q); assert.equal(valueOf("rest_16").ticks * 4, q); });
test("both hands are written in their beats", () => {
  const r = toMusicXml([head("4C5u + 2C3l 4D5u 4E5u + 2G3l 4F5u | 1G5u + 1C3l |")], "Prueba & más", "Yo <mismo>"); assert.equal(r.bars, 2); assert.equal(r.notes, 8); assert.deepEqual(r.doubtful, []); assert.equal(r.grand, true);
  const b = bars(r.xml), q = Number(/<divisions>(\d+)/.exec(r.xml)![1]); assert.deepEqual(b[0], [`C3@0`, `C5@0`, `D5@${q}`, `E5@${2 * q}`, `F5@${3 * q}`, `G3@${2 * q}`].sort()); assert.deepEqual(b[1], ["C3@0", "G5@0"]); assert.match(r.xml, /Prueba &(amp|#38);/); assert.ok(!r.xml.includes("<mismo>"));
});
test("a held note under a moving one does not push it", () => {
  const r = toMusicXml([head("8ru + 2C4L + 16rl 8.E4L 16G4u 16C5u 16E5u + 4E4L 16G4u 16C5u 16E5u 8ru + 2C4L + 16rl 8.E4L 16G4u 16C5u 16E5u + 4E4L 16G4u 16C5u 16E5u |")], "BWV 846"), q = Number(/<divisions>(\d+)/.exec(r.xml)![1]);
  assert.deepEqual(r.doubtful, []); const b = bars(r.xml)[0]; for (const n of [`C4@0`, `E4@${q / 4}`, `G4@${q / 2}`, `C5@${(q * 3) / 4}`, `E5@${q}`, `E4@${q}`, `C4@${2 * q}`, `G4@${q * 2.5}`]) assert.ok(b.includes(n), `${n} in ${b}`);
});
test("a bar whose notes do not add up is pointed out", () => { const r = toMusicXml([head("4C5u + 1C3l 4D5u 4E5u 4F5u | 4C5u + 2.C3l 4D5u 4E5u | 4C5u + 1C3l 4D5u 4E5u 4F5u |")], ""); assert.deepEqual(r.doubtful, [2]); assert.equal(r.bars, 3); });
test("nothing readable gives no notes, and never breaks", () => { assert.equal(toMusicXml([], "").notes, 0); assert.equal(toMusicXml([words("| | clef_G2 | chord +")], "").notes, 0); });

/** A page with grand staves, drawn by hand: lines, barlines and some heads. */
function page(tops: [number, number][], w = 1400, h = 1900, shade = 0): Grey {
  const px = new Uint8Array(w * h).fill(250), dot = (x: number, y: number, v = 20) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = v; }, S = 13;
  for (const pair of tops) { for (const t of pair) { for (let k = 0; k < 5; k++) for (let x = 120; x < w - 100; x++) { dot(x, t + k * S); dot(x, t + k * S + 1); } for (let i = 0; i < 14; i++) for (let y = -5; y <= 5; y++) for (let x = -7; x <= 7; x++) if ((x / 7) ** 2 + (y / 5) ** 2 <= 1) dot(230 + i * 75 + x, t + ((i * 5) % 9) * Math.round(S / 2) + y); } for (const x of [120, 121, 500, 501, 900, 901, w - 102, w - 101]) for (let y = pair[0]; y <= pair[1] + 4 * S + 1; y++) dot(x, y); }
  if (shade) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = Math.round(px[y * w + x] * (1 - (shade * (x + y)) / (w + h))); return { w, h, px };
}
const T: [number, number][] = [[200, 320], [560, 680], [920, 1040], [1280, 1400]];
test("every system of a page is found, with its two staves", () => { const r = readPage(page(T)); assert.equal(r.images.length, 4); assert.deepEqual(r.grand, [true, true, true, true]); assert.equal(r.staves, 8); for (const i of r.images) assert.equal(i.length, CANVAS.w * CANVAS.h); });
test("also crooked and with a shadow", () => { for (const deg of [-1.5, 0.8, 2]) { const r = readPage(rotate(page(T, 1400, 1900, 0.5), deg)); assert.equal(r.images.length, 4, `${deg} degrees`); assert.ok(r.grand.every(Boolean)); } });
test("paper without music has nothing to read", () => { const rnd = random(3); assert.equal(readPage({ w: 800, h: 1000, px: new Uint8Array(800000).fill(255) }).images.length, 0); assert.equal(readPage({ w: 640, h: 640, px: Uint8Array.from({ length: 640 * 640 }, () => 255 * rnd()) }).images.length, 0); });
