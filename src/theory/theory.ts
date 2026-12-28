/** The theory section: thirteen parts written in Markdown-like files, one set for each language, with the same skeleton. */
export type Block = { is: "p"; text: string } | { is: "list"; items: string[] } | { is: "table"; rows: string[][] } | { is: "figure"; id: string; caption?: string };
export interface Ask { q: string; right: string; wrong: string[]; why: string }
export interface Topic { id: string; part: string; title: string; blocks: Block[]; ask: Ask[]; minutes: number }
export interface Part { id: string; title: string; about: string; topics: Topic[] }
/** Topics in the thirteen parts; a test keeps it true. */
export const THEORY_COUNT = 107;
export function parsePart(source: string): Part {
  let part: Part | undefined, topic: Topic | undefined, ask: Ask | undefined, words = 0;
  const fail = (line: string, why: string): never => { throw new Error(`${why}: ${line}`); }, close = () => { if (topic) topic.minutes = Math.max(1, Math.round(words / 170)); words = 0; ask = undefined; };
  for (const raw of source.split("\n")) {
    const line = raw.trim(); if (!line) continue;
    if (line.startsWith("## ")) { if (!part) fail(line, "No part"); close(); const [id, title] = line.slice(3).split("|").map((x) => x.trim()); if (!title) fail(line, "No title"); topic = { id, part: part!.id, title, blocks: [], ask: [], minutes: 1 }; part!.topics.push(topic); continue; }
    if (line.startsWith("# ")) { const [id, title, about] = line.slice(2).split("|").map((x) => x.trim()); if (!about) fail(line, "No description"); part = { id, title, about, topics: [] }; continue; }
    if (!topic) fail(line, "Outside a topic");
    const t = topic!, last = t.blocks.at(-1), rest = line.slice(2); words += line.split(/\s+/).length;
    const fig = /^\[([a-z0-9-]+)(?::\s*(.+))?\]$/.exec(line);
    if (fig) t.blocks.push({ is: "figure", id: fig[1], ...(fig[2] ? { caption: fig[2] } : {}) });
    else if (line.startsWith("? ")) t.ask.push((ask = { q: rest, right: "", wrong: [], why: "" }));
    else if (/^[+~=] /.test(line)) { if (!ask) fail(line, "No question"); if (line[0] === "+") ask!.right = rest; else if (line[0] === "~") ask!.wrong.push(rest); else ask!.why = rest; }
    else if (line.startsWith("- ")) { if (last?.is === "list") last.items.push(rest); else t.blocks.push({ is: "list", items: [rest] }); }
    else if (line.startsWith("|")) { const row = line.replace(/^\||\|$/g, "").split("|").map((x) => x.trim()); if (last?.is === "table") last.rows.push(row); else t.blocks.push({ is: "table", rows: [row] }); }
    else t.blocks.push({ is: "p", text: line });
  }
  close(); if (!part) throw new Error("Empty part");
  return part;
}
/** What the text says without its marks, for the search. */
export const plain = (s: string) => s.replace(/\*/g, "");
export const textOf = (t: Topic) => [t.title, ...t.blocks.map((b) => (b.is === "p" ? b.text : b.is === "list" ? b.items.join(" ") : b.is === "table" ? b.rows.flat().join(" ") : b.caption ?? ""))].map(plain).join(" ");
/** The lessons of the piano course that put a topic into practice: modules of the course by part of the theory. */
export const MODULES: Record<string, string[]> = {
  sound: ["sound"], reading: ["seven-notes", "reading", "reading-treble", "reading-bass", "reading-both", "accidentals", "other-clefs"], rhythm: ["rhythm", "rhythm-more", "finer-rhythm", "polyrhythm"], scales: ["scales", "more-keys", "modes"], intervals: ["intervals"], chords: ["chords", "all-triads", "colour-chords", "sevenths", "dim-aug", "extended-chords", "altered-chords"],
  harmony: ["harmony", "richer-harmony"], melody: ["two-voices"], form: ["stage2-pieces", "stage3-pieces"], expression: ["expression", "ornaments"], piano: ["first-fingers", "both-hands", "moving", "fingering", "pedal-art", "wider-technique", "octaves", "wide-arpeggios"], ear: ["creation", "accompany-style"], styles: ["styles", "stage4-pieces", "big-works"],
};
