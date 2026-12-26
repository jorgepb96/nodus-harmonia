/** A PDF with one picture to a page: all that is needed to print a score, and nothing else. */
export interface Sheet300 { width: number; height: number; /** Compressed with deflate. */ data: Uint8Array; grey: boolean }
/** A4 in points. */
export const A4 = [595.28, 841.89] as const;
export function pdfOf(pages: Sheet300[], title: string): Uint8Array {
  const parts: Uint8Array[] = [], offsets: number[] = [], text = new TextEncoder(); let at = 0;
  const raw = (b: Uint8Array | string) => { const x = typeof b === "string" ? text.encode(b) : b; parts.push(x); at += x.length; }, object = (n: number, head: string, stream?: Uint8Array) => { offsets[n] = at; raw(`${n} 0 obj\n${head}\n`); if (stream) { raw("stream\n"); raw(stream); raw("\nendstream\n"); } raw("endobj\n"); };
  // Names go in UTF-16, the only thing every reader understands beyond English.
  const name = `<FEFF${[...title].flatMap((c) => Array.from({ length: c.length }, (_, i) => c.charCodeAt(i).toString(16).padStart(4, "0"))).join("").toUpperCase()}>`;
  raw("%PDF-1.4\n"); raw(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object(1, "<< /Type /Catalog /Pages 2 0 R >>"); object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}] >>`); object(3, `<< /Title ${name} /Producer (Nodus Harmonia) >>`);
  pages.forEach((p, i) => {
    const n = 4 + i * 3, draw = text.encode(`q ${A4[0]} 0 0 ${A4[1]} 0 0 cm /I Do Q`);
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4[0]} ${A4[1]}] /Resources << /XObject << /I ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`); object(n + 1, `<< /Length ${draw.length} >>`, draw);
    object(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /Device${p.grey ? "Gray" : "RGB"} /BitsPerComponent 8 /Filter /FlateDecode /Length ${p.data.length} >>`, p.data);
  });
  const xref = at, count = 4 + pages.length * 3; raw(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => `${String(offsets[i + 1]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(at); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out;
}
