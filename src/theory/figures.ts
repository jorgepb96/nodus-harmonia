/** What is seen, heard and played in the theory section. The same for every language; the captions are in the texts. */
import { ch, vo } from "../music/chords.ts";
import type { Example } from "../music/notation.ts";
export type ToolName = "wave" | "velocity" | "harmonics" | "tuning" | "pulse" | "scale" | "interval" | "chord" | "key" | "circle" | "progression" | "drill";
export type Figure =
  | { staff: Example }
  | { keys: [number, number]; mark: number[]; /** Written on the keys instead of the name of the note. */ text?: string[] }
  | { tool: ToolName; /** What it offers, when it is not everything. */ only?: string[]; type?: string }
  | { hands: "R" | "L" | "both" }
  | { form: { name: string; bars: number; key?: string }[] };
const s = (r: string, l?: string, more: Example = {}): Figure => ({ staff: { r, ...(l ? { l } : {}), ...more } });
const bass = (l: string, more: Example = {}): Figure => ({ staff: { l, ...more } });
/** Chords in a row: "C/2 F/2" with the inversion after the colon. */
const chords = (list: [symbol: string, turn?: number][], beats = 4, low = 58) => list.map(([c, turn]) => ch(c, beats, low, turn ?? 0)).join(" ");
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i), WHITE = [0, 2, 4, 5, 7, 9, 11];

export const FIGURES: Record<string, Figure> = {
  // 1. Sound
  wave: { tool: "wave" }, "octaves-a": { keys: [21, 108], mark: [21, 33, 45, 57, 69, 81, 93, 105], text: ["27,5", "55", "110", "220", "440", "880", "1760", "3520"] },
  loudness: { tool: "velocity" }, harmonics: { tool: "harmonics" }, "fifth-third": { tool: "tuning" },
  // 2. Reading
  "white-keys": { keys: [60, 83], mark: range(60, 83).filter((m) => WHITE.includes(m % 12)) },
  "staff-steps": s("E4 F4 G4 A4 | B4 C5 D5 E5 | F5:4"),
  "clef-g": s("G4:2 C4:2 | E4 G4 B4 D5 | F5:4"), "clef-f": bass("F3:2 C4:2 | G2 B2 D3 F3 | A3:4"),
  "grand-staff": s("C4 D4 E4 F4 | G4 A4 B4 C5", "C4 B3 A3 G3 | F3 E3 D3 C3"),
  "clef-c3": s("C4:2 E4:2 | G4:2 C4:2", undefined, { clef: "C3" }), "clef-c4": s("C4:2 E4:2 | A3:2 C4:2", undefined, { clef: "C4" }),
  accidentals: s("F4 F#4 Fn4 F4 | B4 Bb4 A4 Bb4"), enharmonics: s("C#4:2 Db4:2 | F#4:2 Gb4:2 | G#4:2 Ab4:2"),
  "score-map": s("!p (D4 F#4 A4) !cresc B4 | !f A4>:2 F#4' D4' | !dim E4 F#4 E4 !p D4^", "D3+A3:4 | D3+F#3:4 | A2+G3:3 D3+F#3", { key: 2, bpm: 96 }),
  // 3. Rhythm
  pulse: { tool: "pulse" }, "note-values": s("C5:4 | C5:2 C5:2 | C5 C5 C5 C5 | C5:.5 C5:.5 C5:.5 C5:.5 C5:.5 C5:.5 C5:.5 C5:.5 | C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25 C5:.25", undefined, { bpm: 72 }),
  rests: s("r:4 | C5:2 r:2 | C5 r C5 r | C5:.5 r:.5 C5:.5 r:.5 C5:2"), dotted: s("G4:3 A4 | G4:1.5 A4:.5 B4:1.5 A4:.5 | G4:.75 A4:.25 B4:.75 A4:.25 G4:2"), ties: s("G4:2 A4 B4~ | B4 A4 G4:2"),
  "metre-24": s("C4> E4 | G4> E4 | F4> D4 | C4:2", undefined, { time: [2, 4], bpm: 100 }), "metre-34": s("C4> E4 G4 | A4> G4 E4 | F4> E4 D4 | C4:3", undefined, { time: [3, 4], bpm: 110 }), "metre-44": s("C4> E4 G4 E4 | F4> A4 G4 F4 | E4> D4 C4:2", undefined, { bpm: 100 }),
  "metre-68": s("C4>:.5 E4:.5 G4:.5 C5>:.5 G4:.5 E4:.5 | F4>:.5 A4:.5 F4:.5 G4>:1.5", undefined, { time: [6, 8], bpm: 100 }), "metre-34b": s("C4>:.5 E4:.5 G4>:.5 C5:.5 G4>:.5 E4:.5 | F4>:.5 A4:.5 F4>:.5 A4:.5 G4>", undefined, { time: [3, 4], bpm: 100 }),
  "metre-98": s("C4>:.5 E4:.5 G4:.5 A4>:.5 G4:.5 E4:.5 F4>:.5 E4:.5 D4:.5 | C4:3 r:1.5", undefined, { time: [9, 8], bpm: 100 }),
  "metre-54": s("C4> E4 G4 A4> G4 | F4> E4 D4 E4> D4 | C4:3 G4:2", undefined, { time: [5, 4], bpm: 116 }), "metre-78": s("C4>:.5 E4:.5 G4>:.5 E4:.5 A4>:.5 G4:.5 E4:.5 | D4>:.5 E4:.5 F4>:.5 E4:.5 D4>:1.5", undefined, { time: [7, 8], bpm: 112 }),
  triplets: s("C5:.5 B4:.5 C5:.33 B4:.33 A4:.33 G4:2 | E4:.33 F4:.33 G4:.33 A4:.33 G4:.33 F4:.33 E4:2"), syncopation: s("G4:.5 G4 G4 G4 G4:.5 | A4:.5 G4 E4:.5 r:2", "C3 C3 C3 C3 | C3 C3 C3 C3"), offbeat: s("r:.5 E4+G4:.5 r:.5 E4+G4:.5 r:.5 E4+G4:.5 r:.5 E4+G4:.5 | r:.5 F4+A4:.5 r:.5 F4+A4:.5 r:.5 E4+G4:.5 r:.5 E4+G4:.5", "C3 G2 C3 G2 | F2 C3 C3 G2", { bpm: 96 }),
  anacrusis: s("r r r G4 | C5:2 B4 C5 | D5:2 C5 E5 | C5:3 r"), straight: s("C4:.5 E4:.5 G4:.5 A4:.5 C5:.5 A4:.5 G4:.5 E4:.5 | C4:4", undefined, { bpm: 110 }), swung: s("C4:.667 E4:.33 G4:.667 A4:.33 C5:.667 A4:.33 G4:.667 E4:.33 | C4:4", undefined, { bpm: 110 }),
  "three-two": s("C5:.33 D5:.33 E5:.33 C5:.33 D5:.33 E5:.33 C5:.33 D5:.33 E5:.33 C5", "C3:.5 G3:.5 C3:.5 G3:.5 C3:.5 G3:.5 C3", { bpm: 54 }), hemiola: s("G4> B4 D5 | C5> B4 A4 | B4>:2 G4>~ | G4 F#4>:2 | G4:3", "G2:3 | D3:3 | G2:2 E3~ | E3 D3:2 | G2:3", { key: 1, time: [3, 4], bpm: 126 }),
  // 4. Scales and keys
  "tone-semitone": { keys: [60, 72], mark: [60, 62, 64, 65, 67, 69, 71, 72] }, "scale-tool": { tool: "scale", only: ["major"] }, degrees: { keys: [60, 72], mark: [60, 62, 64, 65, 67, 69, 71, 72], text: ["I", "II", "III", "IV", "V", "VI", "VII", "I"] }, "key-signature": { tool: "key" }, circle: { tool: "circle" },
  "minor-natural": s("A4 B4 C5 D5 | E5 F5 G5 A5 | G5 F5 E5 D5 | C5 B4 A4:2"), "minor-harmonic": s("A4 B4 C5 D5 | E5 F5 G#5 A5 | G#5 F5 E5 D5 | C5 B4 A4:2"), "minor-melodic": s("A4 B4 C5 D5 | E5 F#5 G#5 A5 | Gn5 Fn5 E5 D5 | C5 B4 A4:2"),
  relative: s("C4 D4 E4 G4 | C5:2 G4:2 | A4 B4 C5 E5 | A5:2 A4:2", undefined, { bpm: 96 }), parallel: s("C4 D4 E4 G4 | A4 B4 C5:2 | C4 D4 Eb4 G4 | Ab4 Bb4 C5:2", undefined, { bpm: 96 }),
  "mode-tool": { tool: "scale", only: ["major", "dorian", "phrygian", "lydian", "mixolydian", "minor", "locrian"] }, pentatonic: { tool: "scale", only: ["penta", "pentaMinor"] }, "blues-scale": s("A4 C5 D5 Eb5 | E5 G5 A5:2 | G5 E5 Eb5 D5 | C5 A4:3"),
  chromatic: s("C4:.5 C#4:.5 D4:.5 D#4:.5 E4:.5 F4:.5 F#4:.5 G4:.5 | G#4:.5 A4:.5 A#4:.5 B4:.5 C5:2"), "whole-tone": s("C4 D4 E4 F#4 | G#4 A#4 C5:2"), octatonic: s("C4 D4 Eb4 F4 | F#4 G#4 A4 B4 | C5:4"),
  "transpose-c": s("C4 D4 E4 C4 | E4 F4 G4:2 | C4 G3 C4:2"), "transpose-d": s("D4 E4 F#4 D4 | F#4 G4 A4:2 | D4 A3 D4:2", undefined, { key: 2 }),
  // 5. Intervals
  "interval-tool": { tool: "interval" }, tritone: s("F4:2 B4:2 | F4+B4:2 E4+C5:2"), "enharmonic-interval": s("C4+D#4:2 C4+E4:2 | C4+Eb4:2 C4+Eb4:2"), inversion: s("C4+E4:2 E4+C5:2 | C4+G4:2 G4+C5:2"), compound: s("C4+D4:2 C4+D5:2 | C4+E4:2 C4+E5:2"),
  consonance: s("C4+G4:4 | C4+E4:4 | C4+C#4:4 | C4+B4:4", undefined, { bpm: 70 }), resolution: s("C4+D4:2 C4+E4:2 | F4+B4:2 E4+C5:2 | D4+C5:2 D4+B4:2", undefined, { bpm: 70 }), "hear-intervals": { tool: "drill", type: "interval" },
  // 6. Chords
  "chord-tool": { tool: "chord" }, "triad-four": s(chords([["C"], ["Cm"], ["Cdim"], ["Caug"]])), inversions: s(chords([["C"], ["C", 1], ["C", 2]], 4, 60)), "voice-leading-short": s("C4+E4+G4:2[C] C4+F4+A4:2[F] | B3+D4+G4:2[G] C4+E4+G4:2[C]"),
  symbols: s(chords([["C"], ["Am"], ["Bdim"], ["G7"]], 2) + " " + "G4+C5+E5:2[C/E] C4+F4+G4:2[Csus4]", "C3:2 A2:2 | B2:2 G2:2 | E3:2 C3:2"), figured: s("E4+G4+C5:2[C] G4+C5+E5:2[C/E] | C5+E5+G5:2[C/G] G4+B4+D5:2[G7/F]", "C3:2 E3:2 | G3:2 F3:2"),
  "seventh-chords": s(chords([["Cmaj7"], ["C7"], ["Cm7"], ["Cm7b5"], ["Cdim7"], ["CmMaj7"]], 4, 60)), "v7-resolution": s("F4+G4+B4:2[G7] E4+G4+C5:2[C]", "G2:2 C3:2"), "sus-chords": s("C4+F4+G4:2[Csus4] C4+E4+G4:2[C] | C4+D4+G4:2[Csus2] C4+E4+G4:2[C]"), "added-chords": s(chords([["C6"], ["Cm6"], ["Cadd9"], ["C69"]], 4, 60)),
  extended: s(`${vo("C9", "3 b7 9", 4, 62)} ${vo("Cmaj9", "3 7 9", 4, 62)} ${vo("Cm11", "b3 b7 11", 4, 62)} ${vo("C13", "b7 3 13", 4, 57)}`, "C3:4 C3:4 C3:4 C3:4"), "altered-resolve": s(`${vo("G7b9", "7 3 5 b9".replace("7", "b7"), 2, 52)} ${vo("Cm", "b3 5 1", 2, 51)} | ${vo("G7b13", "b7 3 b13", 2, 52)} ${vo("C", "3 5 1", 2, 52)}`, "G2:2 C3:2 | G2:2 C3:2"),
  "voicing-close": s("C4+E4+G4+B4:4[Cmaj7]"), "voicing-open": s("E4+B4+G5:4[Cmaj7]", "C3+G3:4"), alberti: s("E5:2 D5 C5 | B4:2 G4:2", "C4:.5 G4:.5 E4:.5 G4:.5 C4:.5 G4:.5 E4:.5 G4:.5 | B3:.5 G4:.5 D4:.5 G4:.5 B3:.5 G4:.5 D4:.5 G4:.5", { clefL: "G" }), "waltz-bass": s("E5:2 D5 | C5:3 | D5:2 C5 | B4:3", "C3 E3+G3 E3+G3 | A2 E3+A3 E3+A3 | D3 F3+A3 F3+A3 | G2 F3+B3 F3+B3", { time: [3, 4], bpm: 132 }),
  "broad-arpeggio": s("E5:4 | C5:4", "C3:.5 G3:.5 C4:.5 E4:.5 C4:.5 G3:.5 C4:.5 G3:.5 | A2:.5 E3:.5 A3:.5 C4:.5 A3:.5 E3:.5 A3:.5 E3:.5", { pedal: true, bpm: 72 }),
  // 7. Harmony
  diatonic: s(chords([["C"], ["Dm"], ["Em"], ["F"], ["G"], ["Am"], ["Bdim"], ["C"]], 2, 60)), functions: s("C4+E4+G4:2[C] C4+F4+A4:2[F] | B3+F4+G4:2[G7] C4+E4+G4:2[C]", "C3:2 F2:2 | G2:2 C3:2"),
  "cadence-authentic": s("D4+F4+B4:2[G7] C4+E4+C5:2[C]", "G2:2 C3:2"), "cadence-half": s("E4+G4+C5:2[C] D4+A4+D5:2[Dm] | D4+G4+B4:4[G]", "C3:2 F3:2 | G3:4"), "cadence-plagal": s("F4+A4+C5:2[F] E4+G4+C5:2[C]", "F2:2 C3:2"), "cadence-deceptive": s("D4+G4+B4:2[G] C4+E4+C5:2[Am]", "G2:2 A2:2"),
  "voice-leading": s("C4+E4+G4:2[C] C4+E4+A4:2[Am] | C4+F4+A4:2[F] B3+D4+G4:2[G] | C4+E4+G4:4[C]", "C3:2 A2:2 | F2:2 G2:2 | C3:4"), passing: s("C5:.5 D5:.5 E5 G5:.5 F5:.5 E5 | E5:.5 F5:.5 E5 D5:.5 C5:1.5", "C3+E3+G3:4 | C3+E3+G3:4"), suspension: s("C5:3 B4 | C5:4", "A2+E3:2 G2+D3:2 | C3+G3:4"), "pedal-point": s("E4+G4+C5:2 F4+A4+C5:2 | F4+G4+B4:2 E4+G4+C5:2", "C3:2 C3:2 | C3:2 C3:2"),
  "progression-tool": { tool: "progression" }, secondary: s("E4+G4+C5:2[C] F#4+A4+C5+D5:2[D7] | G4+B4+D5:2[G] F4+G4+B4:2[G7] | E4+G4+C5:4[C]", "C3:2 D3:2 | G2:2 G2:2 | C3:4"), borrowed: s("C4+F4+A4:2[F] C4+F4+Ab4:2[Fm] | C4+E4+G4:4[C]", "F2:2 F2:2 | C3:4"), picardy: s("F4+Ab4+C5:2[Fm] D4+G4+Bn4:2[G] | C4+En4+G4:4[C]", "F2:2 G2:2 | C3:4", { key: -3 }),
  neapolitan: s("F4+Ab4+Db5:2[Db/F] D4+G4+Bn4:2[G] | C4+Eb4+C5:4[Cm]", "F2:2 G2:2 | C3:4", { key: -3 }), "augmented-sixth": s("C4+Eb4+F#4:2 Bn3+D4+G4:2[G]", "Ab2:2 G2:2", { key: -3 }), "tritone-sub": s("C4+F4+A4:2[Dm7] B3+F4+Ab4:2[Db7] | B3+E4+G4:4[Cmaj7]", "D3:2 Db3:2 | C3:4"),
  modulation: s("E4+G4+C5:2[C] E4+A4+C5:2[Am] | F#4+A4+C5:2[D7] G4+B4:2[G] | F#4+A4+C5+D5:2[D7] G4+B4+D5:2[G]", "C3:2 A2:2 | D3:2 G2:2 | D3:2 G2:2"), "two-five-one": s(`${vo("Dm7", "b3 b7 9", 2, 52)} ${vo("G7", "b7 3 13".replace("13", "5"), 2, 52)} | ${vo("Cmaj7", "3 7", 4, 52)}`, "D3:2 G2:2 | C3:4"),
  "minor-two-five": s("F4+Ab4+C5:2[Dm7b5] F4+Ab4+B4:2[G7b9] | Eb4+G4+A4:4[Cm6]", "D3:2 G2:2 | C3:4"), analysis: s("G4 B4 D5 B4 | A4 C5 E5 C5 | A4 F#4 D4 F#4 | G4:4", "G2+D3:4 | C3+E3:4 | D3+A3:4 | G2+D3:4", { key: 1 }),
  // 8. Melody and counterpoint
  period: s("E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2", undefined, { bpm: 112 }), contour: s("!p C4 D4 E4 G4 | !cresc A4:2 G4 A4 | !f C5:2 !dim B4 A4 | G4 E4 D4 !p C4"),
  "texture-homophony": s("E4+G4+C5 F4+A4+C5 D4+G4+B4 E4+G4+C5", "C3+G3 F3+C4 G3+B3 C3+G3"), "texture-polyphony": s("C5:.5 B4:.5 C5 r:.5 G4:.5 A4 | B4:.5 A4:.5 B4 C5:2", "r:2 C3:.5 B2:.5 C3 | G3:.5 F3:.5 G3 C3:2"),
  "first-species": s("C5:4 | A4:4 | G4:4 | B4:4 | C5:4", "C4:4 | F3:4 | E3:4 | D3:4 | C3:4", { bpm: 120 }), "second-species": s("r:2 G4:2 | A4:2 C5:2 | G4:2 A4:2 | B4:4 | C5:4", "C3:4 | F3:4 | E3:4 | D3:4 | C3:4", { bpm: 120 }),
  canon: s("C5 D5 E5 C5 | C5 D5 E5 C5 | E5 F5 G5:2 | E5 F5 G5:2", "r:4 | r:4 | C4 D4 E4 C4 | C4 D4 E4 C4", { bpm: 108 }),
  // 9. Form
  "form-abab": { form: [{ name: "A", bars: 8, key: "I" }, { name: "B", bars: 8, key: "V" }, { name: "A'", bars: 8, key: "I" }] }, "form-aba": { form: [{ name: "A", bars: 16, key: "I" }, { name: "B", bars: 16, key: "IV" }, { name: "A", bars: 16, key: "I" }] },
  "variation-theme": s("C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2"), "variation-one": s("C4:.5 B3:.5 C4:.5 D4:.5 G4:.5 F#4:.5 G4:.5 A4:.5 | A4:.5 G#4:.5 A4:.5 B4:.5 G4:2 | F4:.5 E4:.5 F4:.5 G4:.5 E4:.5 D#4:.5 E4:.5 F4:.5 | D4:.5 C#4:.5 D4:.5 E4:.5 C4:2"),
  "form-sonata": { form: [{ name: "1", bars: 12, key: "I" }, { name: "2", bars: 12, key: "V" }, { name: "↔", bars: 20, key: "…V" }, { name: "1", bars: 12, key: "I" }, { name: "2", bars: 12, key: "I" }] }, "form-aaba": { form: [{ name: "A", bars: 8, key: "I" }, { name: "A", bars: 8, key: "I" }, { name: "B", bars: 8, key: "IV" }, { name: "A", bars: 8, key: "I" }] },
  "nocturne-texture": s("!p (G5:2 F5 | Eb5:2 D5) | C5:3", "Eb2:.5 Bb2:.5 G3:.5 Bb3:.5 G3:.5 Bb2:.5 | Bb1:.5 F2:.5 Ab3:.5 Bb3:.5 Ab3:.5 F2:.5 | Ab1:.5 Eb2:.5 C3:.5 Eb3:.5 C3:.5 Eb2:.5", { key: -3, time: [3, 4], pedal: true, bpm: 80 }),
  // 10. Expression
  dynamics: s("!pp G4 G4 !p G4 G4 | !mp G4 G4 !mf G4 G4 | !f G4 G4 !ff G4 G4"), crescendo: s("!p !cresc C4 D4 E4 F4 | !f G4:2 !dim F4 E4 | D4 E4 !p C4:2"), legato: s("(C4 E4 G4 E4 | F4 D4 C4:2)"), staccato: s("C4' E4' G4' E4' | F4' D4' C4':2"), accents: s("C4> E4 G4> E4 | F4 D4> C4:2"),
  ritardando: s("G4 A4 B4 G4 | !rit A4 B4 A4 F#4 | G4^:4", undefined, { key: 1 }), fermata: s("E4 G4 C5^:2 | A4 G4 F4 D4 | C4^:4"), trill: s("G4:2 A4{tr}:2 | G4:4", undefined, { bpm: 66 }), mordent: s("C5{mordent}:2 B4:2 | A4{mordent}:2 G4:2", undefined, { bpm: 66 }), turn: s("G4{turn}:2 A4 B4 | C5:4", undefined, { bpm: 66 }), grace: s("C5{D5}:2 A4{B4} G4 | F4{G4}:2 E4:2", undefined, { bpm: 72 }),
  "phrase-shape": s("!p (E4 G4 !cresc A4 B4 | !mf D5:2 !dim C5 B4 | A4 G4 F#4 A4 | !p G4:4)", undefined, { key: 1, bpm: 76 }), character: s("!p (E5:2 D5 C5 | B4:4) | !f C4'> E4'> G4'> E4'> | C5'> G4'> C4:2"),
  // 11. The piano
  "keyboard-88": { keys: [21, 108], mark: [21, 24, 36, 48, 60, 72, 84, 96, 108] }, velocity: { tool: "velocity" }, "hands-both": { hands: "both" }, "five-fingers": s("C4/1 D4/2 E4/3 F4/4 | G4/5 F4/4 E4/3 D4/2 | C4/1:4", "C3/5 D3/4 E3/3 F3/2 | G3/1 F3/2 E3/3 D3/4 | C3/5:4"), "thumb-under": s("C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5 | B4/4 A4/3 G4/2 F4/1 | E4/3 D4/2 C4/1:2"),
  "touch-five": s("!p !cresc C4/1 D4/2 E4/3 F4/4 | !f G4/5 !dim F4/4 E4/3 D4/2 | !p C4/1:4"), "scale-two-hands": s("C4/1 D4/2 E4/3 F4/1 | G4/2 A4/3 B4/4 C5/5 | B4/4 A4/3 G4/2 F4/1 | E4/3 D4/2 C4/1:2", "C3/5 D3/4 E3/3 F3/2 | G3/1 A3/3 B3/2 C4/1 | B3/2 A3/3 G3/1 F3/2 | E3/3 D3/4 C3/5:2"),
  "arpeggio-c": s("C4/1:.5 E4/2:.5 G4/3:.5 C5/1:.5 E5/2:.5 G5/3:.5 C6/5 | G5/3:.5 E5/2:.5 C5/1:.5 G4/3:.5 E4/2:.5 C4/1:1.5", undefined, { bpm: 66 }), "pedal-legato": s("E4+G4+C5:4[C] | F4+A4+C5:4[F] | D4+G4+B4:4[G] | E4+G4+C5:4[C]", "C3:4 | F2:4 | G2:4 | C3:4", { pedal: true, bpm: 72 }), "melody-over": s("!f E5 D5 C5 G4 | A4 B4 C5:2", "!p C3 E3+G3 C3 E3+G3 | F3 A3+C4 C3 E3+G3"),
  octaves: s("C4+C5/5 D4+D5/5 E4+E5/5 F4+F5/5 | G4+G5/5:2 C4+C5/5:2", undefined, { bpm: 66 }), jumps: s("E4+G4+C5:4 | F4+A4+C5:4", "C2 C3+G3 C2 C3+G3 | F2 C3+F3 F2 C3+F3", { bpm: 66 }), "practice-rhythms": s("C4:.75 D4:.25 E4:.75 F4:.25 G4:.75 F4:.25 E4:.75 D4:.25 | C4:.25 D4:.75 E4:.25 F4:.75 G4:.25 F4:.75 E4:.25 D4:.75 | C4:4"),
  "read-groups": s("C4 E4 G4 C5 | A4 G4 F4 E4 | D4 F4 A4 D5 | B4 G4 C5:2"), "memory-harmony": s("C4:.5 E4:.5 G4:.5 E4:.5 A3:.5 C4:.5 E4:.5 C4:.5 | F4:.5 A4:.5 C5:.5 A4:.5 G4:.5 B4:.5 D5:.5 B4:.5 | C5:4", "C3:2 A2:2 | F2:2 G2:2 | C3:4"), "relaxed-five": s("G4/5:2 F4/4:2 | E4/3:2 D4/2:2 | C4/1:4", undefined, { bpm: 60 }),
  // 12. Ear and creation
  "ear-degrees": { tool: "drill", type: "dict" }, transcribe: s("E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2"), "lead-one": s("E4[C] G4 A4[F] C5 | B4[G] G4 E4[C]:2", "C3:2 F2:2 | G2:2 C3:2"), "lead-two": s("C4+E4[C] G4 C4+F4+A4[F] C5 | D4+G4+B4[G] G4 C4+E4[C]:2", "C3:.5 G3:.5 C4 F2:.5 C3:.5 F3 | G2:.5 D3:.5 G3 C3:.5 G3:.5 C4"),
  "improvise-penta": s("A4 C5:.5 D5:.5 E5 r | E5 D5:.5 C5:.5 D5 r | A4 C5:.5 D5:.5 E5 G5 | E5 D5 C5 A4", "A2+E3:4 | G2+D3:4 | A2+E3:4 | A2+E3:4", { bpm: 88 }), harmonise: s("G4[C] E4 A4[F] C5 | B4[G7] D5 C5:2[C]", "C3+E3:2 F3+A3:2 | G2+F3:2 C3+E3:2"),
  "arrange-simple": s("E4 E4 F4 G4 | G4 F4 E4 D4", "C3:4 | G2:4"), "arrange-full": s("G4+C5+E5 G4+C5+E5 A4+C5+F5 B4+D5+G5 | B4+D5+G5 A4+C5+F5 G4+C5+E5 F4+B4+D5", "C3 G3 F3 G3 | G2 D3 C3 G2"),
  // 13. Styles
  baroque: s("C5:.25 D5:.25 E5:.25 F5:.25 D5:.25 E5:.25 C5:.25 D5:.25 G5:.5 C5:.5 B4:.5 C5:.5 | D5:.25 E5:.25 F5:.25 G5:.25 E5:.25 F5:.25 D5:.25 E5:.25 C5:2", "C3 E3 G3 E3 | G2 B2 C3:2", { bpm: 76 }), classical: s("!p C5:2 E5 G5 | B4:1.5 C5:.25 D5:.25 C5:2", "C4:.5 G4:.5 E4:.5 G4:.5 C4:.5 G4:.5 E4:.5 G4:.5 | D4:.5 G4:.5 F4:.5 G4:.5 C4:.5 G4:.5 E4:.5 G4:.5", { clefL: "G", bpm: 126 }),
  romantic: s("!p (C5:1.5 B4:.5 E5:2 | D5:1.5 C5:.5 A4:2)", "A2:.5 E3:.5 C4:.5 E4:.5 C4:.5 E3:.5 C4:.5 E3:.5 | D2:.5 A2:.5 F3:.5 A3:.5 F3:.5 A2:.5 F3:.5 A2:.5", { pedal: true, bpm: 66 }), impressionist: s("!pp C4+E4+G4+B4 D4+F#4+A4+C#5 E4+G#4+B4+D#5 D4+F#4+A4+C#5 | C4+E4+G4+B4:4", "C3+G3:4 | C3+G3:4", { pedal: true, bpm: 60 }), "tone-row": s("C4 E4 F#4 F4 | A4 G#4 C#5 D5 | B4 G4 Bb4 Eb5", undefined, { bpm: 80 }),
  "twelve-bar": s("E4+Bb4:4[C7] | E4+Bb4:4[C7] | E4+Bb4:4[C7] | E4+Bb4:4[C7] | Eb4+A4:4[F7] | Eb4+A4:4[F7] | E4+Bb4:4[C7] | E4+Bb4:4[C7] | F4+B4:4[G7] | Eb4+A4:4[F7] | E4+Bb4:4[C7] | F4+B4:4[G7]", "C3:4 | C3:4 | C3:4 | C3:4 | F2:4 | F2:4 | C3:4 | C3:4 | G2:4 | F2:4 | C3:4 | G2:4", { bpm: 144 }),
  ragtime: s("E5:.25 C5:.5 E5:.25 G5:.5 E5:.5~ E5:.25 C5:.5 A4:.25 G4 | C5:.25 E5:.5 D5:.25~ D5:.5 B4:.5 C5:2", "C2 E3+G3 G2 E3+G3 | G2 F3+B3 C3 E3+G3", { bpm: 76 }), boogie: s("E4+G4+C5 r E4+G4+C5:.5 E4+G4+C5:1.5 | r E4+G4+C5 r E4+G4+C5", "C3:.5 E3:.5 G3:.5 A3:.5 Bb3:.5 A3:.5 G3:.5 E3:.5 | C3:.5 E3:.5 G3:.5 A3:.5 Bb3:.5 A3:.5 G3:.5 E3:.5", { bpm: 144 }),
  "jazz-comping": s("C4+E4+F4+A4:1.5[Dm9] C4+E4+F4+A4:.5 r:2 | r B3+E4+F4+A4:.5[G13] r:.5 r B3+E4+F4+A4 | B3+D4+E4+G4:1.5[Cmaj9] B3+D4+E4+G4:.5 r:2", "D3:4 | G2:4 | C3:4", { bpm: 126 }), walking: s("r F4+C5 r F4+C5 | r F4+B4 r F4+B4 | r E4+B4 r E4+B4", "D3 E3 F3 F#3 | G3 F3 E3 D3 | C3 E3 G3 E3", { bpm: 132 }),
  "clave-pattern": s("C5 r:.5 C5 r:.5 C5 | r C5 C5 r", "C3:4 | C3:4", { bpm: 126 }), bossa: s("E4+G4+B4:1.5[Cmaj7] E4+G4+B4 E4+G4+B4:1.5 | r:.5 E4+G4+B4 E4+G4+B4:1.5 E4+G4+B4", "C3:1.5 G2:.5 G2:1.5 C3:.5 | C3:1.5 G2:.5 G2:1.5 C3:.5", { bpm: 126 }), tango: s("E5:.75 D5:.25 C5:.5 B4:.5 C5 A4 | B4:.75 C5:.25 B4:.5 A4:.5 G#4:2", "A2'> A3+C4'> A2'> A3+C4'> | E2'> G#3+D4'> E2'> G#3+D4'>", { bpm: 112 }),
  "pop-pattern": s("C4+E4+G4[C] C4+E4+G4 C4+E4+G4 C4+E4+G4 | B3+D4+G4[G] B3+D4+G4 B3+D4+G4 B3+D4+G4 | C4+E4+A4[Am] C4+E4+A4 C4+E4+A4 C4+E4+A4 | C4+F4+A4[F] C4+F4+A4 C4+F4+A4 C4+F4+A4", "C2+C3:3 C2+C3 | G1+G2:3 G1+G2 | A1+A2:3 A1+A2 | F1+F2:3 F1+F2", { bpm: 108 }), "film-chords": s("C4+E4+G4:4[C] | C4+Eb4+Ab4:4[Ab] | C4+E4+G4:4[C] | B3+E4+G#4:4[E]", "C2+C3:4 | Ab1+Ab2:4 | C2+C3:4 | E2+E3:4", { bpm: 80, pedal: true }),
  "final-example": s("!p (G4:1.5 A4:.5 B4 D5 | C5:1.5 B4:.5 A4:2) | !cresc (B4 C5 D5 E5 | !f F#5:2 E5 D5) | !dim (C5 B4 A4 F#4 | !p !rit G4^:4)", "G2:.5 D3:.5 G3:.5 D3:.5 B2:.5 D3:.5 G3:.5 D3:.5 | C3:.5 E3:.5 A3:.5 E3:.5 D3:.5 F#3:.5 A3:.5 F#3:.5 | G2:.5 D3:.5 G3:.5 D3:.5 C3:.5 E3:.5 G3:.5 E3:.5 | D3:.5 A3:.5 C4:.5 A3:.5 D3:.5 G3:.5 B3:.5 G3:.5 | C3:.5 E3:.5 A3:.5 E3:.5 D3:.5 F#3:.5 A3:.5 C4:.5 | G2+D3+B3:4", { key: 1, bpm: 88, pedal: true }),
};
