/**
 * Prints the accidentals of a score written by the app. MusicXML says apart what
 * sounds (`alter`) and what is drawn (`accidental`), and the engraver draws only
 * the latter. Each bar starts from the key; a sign lasts to the end of its bar, for
 * that line of that staff, and a note tied from the bar before needs none.
 */
const SIGNS: Record<string, string> = { "-2": "flat-flat", "-1": "flat", "0": "natural", "1": "sharp", "2": "double-sharp" };
const inKey = (step: string, fifths: number) => (fifths > 0 && "FCGDAEB".indexOf(step) < fifths ? 1 : fifths < 0 && "BEADGCF".indexOf(step) < -fifths ? -1 : 0);
export function withAccidentals(xml: string): string {
  let fifths = 0;
  return xml.replace(/<measure\b[\s\S]*?<\/measure>/g, (measure) => {
    // In the order they sound: a second voice is written after the first, but shares its signs.
    const notes: { index: number; at: number; line: string; step: string; alter: number; tied: boolean }[] = []; let at = 0, struck = 0, index = 0;
    for (const m of measure.matchAll(/<fifths>(-?\d+)<\/fifths>|<(backup|forward)>[\s\S]*?<duration>(\d+)[\s\S]*?<\/\2>|<note\b[^>]*>([\s\S]*?)<\/note>/g)) {
      if (m[1] !== undefined) { fifths = Number(m[1]); continue; }
      if (m[2]) { at += m[2] === "backup" ? -Number(m[3]) : Number(m[3]); continue; }
      const n = m[4], chord = n.includes("<chord/>"), long = Number(/<duration>(\d+)/.exec(n)?.[1] ?? 0); if (!chord) struck = at;
      const p = /<step>(\w)<\/step>(?:<alter>(-?\d+)<\/alter>)?<octave>(-?\d+)/.exec(n);
      if (p) notes.push({ index, at: struck, line: `${/<staff>(\d+)/.exec(n)?.[1] ?? 1}${p[1]}${p[3]}`, step: p[1], alter: Number(p[2] ?? 0), tied: n.includes('<tie type="stop"/>') });
      index++; if (!chord) at += long;
    }
    const now = new Map<string, number>(), drawn = new Map<number, string>();
    for (const n of notes.sort((a, b) => a.at - b.at || a.index - b.index)) if (!n.tied && n.alter !== (now.get(n.line) ?? inKey(n.step, fifths))) { now.set(n.line, n.alter); drawn.set(n.index, SIGNS[n.alter] ?? "natural"); }
    index = 0;
    return measure.replace(/<note\b[^>]*>[\s\S]*?<\/note>/g, (n) => { const sign = drawn.get(index++); return sign && !n.includes("<accidental>") ? n.replace(/<\/type>(?:<dot\/>)*/, (t) => `${t}<accidental>${sign}</accidental>`) : n; });
  });
}
