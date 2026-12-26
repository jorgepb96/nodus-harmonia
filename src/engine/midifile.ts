/** Writes what was played as a MIDI file, which any other program can open. One tick is one millisecond. */
export function midiFile(notes: readonly number[], name = ""): Uint8Array {
  const ev: { t: number; on: boolean; midi: number; vel: number }[] = [];
  for (let i = 0; i + 3 < notes.length; i += 4) { ev.push({ t: notes[i], on: true, midi: notes[i + 1], vel: Math.max(1, Math.min(127, notes[i + 2])) }, { t: notes[i] + Math.max(1, notes[i + 3]), on: false, midi: notes[i + 1], vel: 0 }); }
  // A key that is struck again goes up first.
  ev.sort((a, b) => a.t - b.t || Number(a.on) - Number(b.on));
  const length = (n: number) => { const out = [n & 127]; while ((n >>= 7)) out.unshift((n & 127) | 128); return out; }, title = [...new TextEncoder().encode(name)].slice(0, 120);
  const track = [0, 0xff, 0x03, title.length, ...title, 0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20]; let at = 0;
  for (const e of ev) { track.push(...length(e.t - at), e.on ? 0x90 : 0x80, e.midi, e.vel); at = e.t; }
  track.push(0, 0xff, 0x2f, 0);
  const four = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...four(6), 0, 0, 0, 1, 500 >> 8, 500 & 255, 0x4d, 0x54, 0x72, 0x6b, ...four(track.length), ...track]);
}
