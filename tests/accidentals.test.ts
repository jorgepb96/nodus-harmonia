import test from "node:test";
import assert from "node:assert/strict";
import { withAccidentals } from "../src/music/accidentals";
import { toMusicXml, type Example } from "../src/music/notation";
import { programme, studyXml } from "../src/music/studies";
import { random } from "./helpers";
/** Each note of the page: its name and the sign drawn before it. */
const page = (xml: string) => [...xml.matchAll(/<note>([\s\S]*?)<\/note>/g)].map(([, n]) => { const p = /<step>(\w)<\/step>(?:<alter>(-?\d+)<\/alter>)?<octave>(\d)/.exec(n); return p ? `${p[1]}${p[3]}${/<accidental>([\w-]+)/.exec(n)?.[1] ? ` ${/<accidental>([\w-]+)/.exec(n)![1]}` : ""}` : "r"; });
const drawn = (x: Example) => page(toMusicXml(x));
test("sharps and flats outside the key are drawn, once in each bar", () => {
  assert.deepEqual(drawn({ r: "F#4 F#4 F4 F#4 | F#4 G4 Bb4 B4" }), ["F4 sharp", "F4", "F4 natural", "F4 sharp", "F4 sharp", "G4", "B4 flat", "B4 natural"]);
});
test("the key says its own, and leaving it needs a natural", () => {
  assert.deepEqual(drawn({ r: "F#4 F4 C5 C#5", key: 1 }), ["F4", "F4 natural", "C5", "C5 sharp"]); assert.deepEqual(drawn({ r: "Bb4 B4 Eb4 E4", key: -2 }), ["B4", "B4 natural", "E4", "E4 natural"]);
});
test("another octave and the other hand have signs of their own, and chords too", () => {
  assert.deepEqual(drawn({ r: "F#4 F#5 F#4+A4+C#5 r", l: "F#3:2 F3:2" }), ["F4 sharp", "F5 sharp", "F4", "A4", "C5 sharp", "r", "F3 sharp", "F3 natural"]);
});
test("a tied note keeps its sign over the bar line; the next one says it again", () => { assert.deepEqual(drawn({ r: "C4:3 F#4:3 F#4:2" }), ["C4", "F4 sharp", "F4", "F4 sharp"]); });
test("the sign goes where the format wants it, and never twice", () => {
  const xml = toMusicXml({ r: "F#4:1.5 G4:.5 G#4:.333 A4:.333 B4:.334 r" }); assert.match(xml, /<type>quarter<\/type><dot\/><accidental>sharp<\/accidental><staff>/); assert.match(xml, /<accidental>sharp<\/accidental><time-modification>/); assert.equal(withAccidentals(xml), xml);
});
test("what is read on the page is what sounds, in ten thousand random bars and in every study", () => {
  const sound: Record<string, number> = { "flat-flat": -2, flat: -1, natural: 0, sharp: 1, "double-sharp": 2 }, check = (xml: string) => {
    let fifths = 0; for (const [m] of xml.matchAll(/<measure\b[\s\S]*?<\/measure>/g)) { fifths = Number(/<fifths>(-?\d+)/.exec(m)?.[1] ?? fifths); const now = new Map<string, number>(); for (const [, n] of m.matchAll(/<note>([\s\S]*?)<\/note>/g)) { const p = /<step>(\w)<\/step>(?:<alter>(-?\d+)<\/alter>)?<octave>(\d)/.exec(n); if (!p) continue; const k = `${/<staff>(\d)/.exec(n)![1]}${p[1]}${p[3]}`, s = /<accidental>([\w-]+)/.exec(n)?.[1]; if (n.includes('<tie type="stop"/>')) continue; if (s) now.set(k, sound[s]); const read = now.get(k) ?? ("FCGDAEB".indexOf(p[1]) < fifths ? 1 : "BEADGCF".indexOf(p[1]) < -fifths ? -1 : 0); assert.equal(read, Number(p[2] ?? 0), n); } }
  };
  const dice = random(9), note = () => "CDEFGAB"[Math.floor(dice() * 7)] + ["", "", "#", "b", "##", "bb"][Math.floor(dice() * 6)] + (3 + Math.floor(dice() * 2)), line = () => Array.from({ length: 40 }, () => `${dice() < 0.2 ? `${note()}+${note()}` : note()}:${dice() < 0.5 ? 1 : 2}`).join(" ");
  for (let i = 0; i < 400; i++) check(toMusicXml({ r: line(), l: line(), key: Math.floor(dice() * 15) - 7 }));
  for (const id of programme()) check(studyXml(id));
});
