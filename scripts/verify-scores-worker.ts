/** Opens scores one by one and has them played from beginning to end by pupils that are only in memory. */
import { createHash } from "node:crypto";
import fs from "node:fs";
import { parentPort, workerData } from "node:worker_threads";
import createVerovioModule from "verovio/wasm";
import { VerovioToolkit } from "verovio/esm";
import { buildModel, readMei, stepsOf } from "../src/engine/model";
import { musicXmlOf } from "../src/music/zip";
import { fitScore, fitsIn, PIANO_SIZES, PIANOS } from "../src/engine/fit";
import { Judge } from "../src/engine/practice";
import { recommend } from "../src/engine/practice";
import { rig } from "../tests/helpers";
import type { Version, Work } from "../src/music/library";

const { items, dir } = workerData as { items: { work: Work; version: Version }[]; dir: string };
const tk = new VerovioToolkit(await createVerovioModule({ print() {}, printErr() {} } as never) as never);
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
for (const { work, version } of items) {
  const bad: string[] = [], must = (ok: boolean, why: string) => { if (!ok) bad.push(why); }, info = { notes: 0, steps: 0, tempo: 0, slips: 0, rhythm: 0, hash: "", fits: 0, moved: 0, dropped: 0 };
  try {
    if (!version.own) { must(["PDM-1.0", "CC0-1.0"].includes(version.license), `licence ${version.license}`); must(/^https:\/\//.test(version.url), "no source"); }
    const b = fs.readFileSync(`${dir}/scores/${version.id}.mxl`);
    tk.setOptions({ breaks: "auto", scale: 45, pageWidth: 2800, pageHeight: 60000, svgViewBox: true, xmlIdSeed: 1 } as never);
    must(tk.loadZipDataBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer) && tk.getPageCount() > 0, "does not open");
    const m = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch);
    // Pitches against the file itself: under an octave line the engraver's own answer can be an octave off.
    const count = (l: number[]) => { const c = new Map<number, number>(); for (const x of l) c.set(x, (c.get(x) ?? 0) + 1); return c; }, xml = await musicXmlOf(b), SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const written: number[] = []; for (const part of xml.split(/<part /).slice(1)) { let up = 0; for (const x of part.matchAll(/<transpose[^>]*>([\s\S]*?)<\/transpose>|<step>(\w)<\/step>\s*(?:<alter>([^<]*)<\/alter>\s*)?<octave>(\d)/g)) { if (x[1] !== undefined) up = Number(/<chromatic>([^<]*)/.exec(x[1])?.[1] ?? 0) + 12 * Number(/<octave-change>([^<]*)/.exec(x[1])?.[1] ?? 0); else written.push(12 * (Number(x[4]) + 1) + SEMI[x[2]] + Math.round(Number(x[3] ?? 0)) + up); } }
    const file = count(written), mei = tk.getMEI({}), own = readMei(mei).pitchOf,
      // In transposed parts the app takes the engraver's sounding pitch.
      mine = count(own.size ? [...own.values()] : [...mei.matchAll(/<note [^>]*xml:id="([^"]+)"/g)].map((x) => (tk.getMIDIValuesForElement(x[1]) as unknown as { pitch: number }).pitch));
    let off = 0; for (const k of new Set([...file.keys(), ...mine.keys()])) off += Math.abs((file.get(k) ?? 0) - (mine.get(k) ?? 0)); must(!off, `${off} notes with another pitch than the file's`);
    const svg = Array.from({ length: tk.getPageCount() }, (_, i) => tk.renderToSVG(i + 1)).join("");
    info.notes = m.notes.length; info.hash = createHash("sha256").update(m.notes.map((n) => `${n.q.toFixed(2)}:${n.midi}`).join(" ")).digest("hex");
    must(m.notes.every((n) => n.midi >= 21 && n.midi <= 108 && n.ms >= 0 && n.dms >= 0 && Number.isFinite(n.ms)), "note out of the piano or out of time");
    must(m.notes.every((n, i) => !i || n.ms >= m.notes[i - 1].ms - 0.01), "notes out of order"); must(m.hands.length === version.hands, `hands ${m.hands.length} / ${version.hands}`);
    must(m.writtenMeasures === version.bars, `bars ${m.writtenMeasures} / ${version.bars}`); must(Math.abs(m.totalMs / 1000 - version.seconds) < 3, `length ${m.totalMs / 1000} / ${version.seconds}`);
    // Every note that will be coloured is on the page.
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((x) => x[1])), lost = m.notes.filter((n) => !ids.has(n.id)); must(!lost.length, `${lost.length} notes not on the page`);
    // 1. Guided: chords arrive in any order, and the pupil slips now and then.
    const g = rig(m, { mode: "wait" }); g.session.start(); let guard = 0, slips = 0;
    while (!g.passes.length && guard++ < 30000) {
      const next = [...g.session.next].sort(() => rnd() - 0.5); if (!next.length) break; info.steps++;
      if (guard % 23 === 0) { const x = next[0].midi + (next[0].midi > 100 ? -1 : 1); if (!next.some((n) => n.midi === x)) { g.session.noteOn(x, 60); slips++; } }
      for (const n of next) { g.bench.t += 0.012; g.session.noteOn(n.midi, n.vel); } g.bench.t += 0.05;
    }
    const wait = g.passes[0]; must(Boolean(wait), "guided practice does not reach the end"); if (wait) { must(wait.hit === wait.total, `guided ${wait.hit}/${wait.total}`); must(wait.wrong <= slips, `guided invents ${wait.wrong - slips} slips`); }
    // 2. In time: a good player, some milliseconds off, and the same one playing one note in six wrong.
    const play = (wrongness: number) => {
      const j = new Judge(m, { mode: "tempo", hands: m.hands, speed: 1 }), ev = j.expected.map((n) => ({ at: n.ms + gauss() * 14 + 5, n, slip: rnd() < wrongness })).sort((a, b) => a.at - b.at); let made = 0;
      for (const e of ev) { j.advance(e.at); if (e.slip) { made++; j.noteOn(e.n.midi === 108 ? 107 : e.n.midi + 1, 70, e.at); } else j.noteOn(e.n.midi, e.n.vel, e.at); }
      j.advance(Infinity); return { r: j.result(m.totalMs / 1000), made };
    };
    const good = play(0).r, poor = play(1 / 6); info.tempo = good.accuracy; info.rhythm = good.rhythm ?? 100;
    must(good.missed === 0 && good.wrong === 0, `in time: ${good.missed} missed, ${good.wrong} wrong of ${good.total}`); must(good.stars === 5, `good player gets ${good.stars} stars (${good.score})`); must((good.rhythm ?? 100) >= 85, `rhythm ${good.rhythm}`);
    if (poor.made > 4) { must(poor.r.accuracy < 93, `poor player gets ${poor.r.accuracy}`); must(poor.r.stars < 5, "poor player gets five stars"); const s = recommend([poor.r], m.writtenMeasures, m.hands); must(s.length > 0 && s.every((x) => x.from === undefined || (x.from >= 0 && x.to! < m.writtenMeasures && x.from <= x.to!)), "bad suggestion"); }
    // 3. The whole session with its clock, for the shorter ones: the pass ends by itself with every note right.
    if (version.seconds < 75) { const t = rig(m, { mode: "tempo", speed: 1 }); t.session.start(); t.run(m.totalMs / 1000 + 1, t.session.judge!.expected.map((n) => ({ at: n.ms / 1000 + 0.004, midi: n.midi, vel: n.vel }))); const r = t.passes[0]; must(Boolean(r) && r.hit === r.total && r.wrong === 0, r ? `session ${r.hit}/${r.total}, ${r.wrong} wrong` : "session does not end"); }
    // 4. On a keyboard with fewer keys: everything can be reached, at the same time, and it is still the same music.
    for (const size of PIANO_SIZES) {
      const range = PIANOS[size], fitted = fitScore(mei, m, range); must((fitted === null) === fitsIn(version, size), `${size} keys: the catalogue says otherwise`); if (!fitted) continue; info.fits++;
      must(tk.loadData(fitted), `${size} keys: does not open`); tk.renderToSVG(1); const f = buildModel(tk.renderToTimemap({ includeMeasures: true, includeRests: false }) as never, tk.getMEI({}), (id) => (tk.getMIDIValuesForElement(id) as unknown as { pitch: number }).pitch);
      const far = f.notes.filter((n) => n.midi < range[0] || n.midi > range[1]).length; must(!far, `${size} keys: ${far} notes out of reach`);
      const at = (x: typeof m) => new Set(x.notes.map((n) => `${Math.round(n.q * 2)}:${n.midi % 12}`)), all = (x: typeof m, y: Set<string>) => x.notes.every((n) => n.grace || [0, 1, -1].some((d) => y.has(`${Math.round(n.q * 2) + d}:${n.midi % 12}`))); // A chord rolled with one note fewer begins a little later: up to half a beat is the same moment. The engraver places grace notes with more freedom.
      must(all(m, at(f)) && all(f, at(m)), `${size} keys: other notes`); must(Math.abs(f.totalMs - m.totalMs) < 1 && f.writtenMeasures === m.writtenMeasures, `${size} keys: another length`);
      const left = m.notes.length - f.notes.length; must(left >= -m.notes.length * 0.02 && left <= m.notes.length * 0.35, `${size} keys: ${left} of ${m.notes.length} notes left out`); info.dropped += left; const was = new Map(m.notes.map((n) => [`${n.id} ${n.q.toFixed(3)}`, n.midi])); info.moved += f.notes.filter((n) => was.get(`${n.id} ${n.q.toFixed(3)}`) !== n.midi).length;
      const pitch = readMei(fitted).pitchOf; let torn = 0; for (const x of fitted.matchAll(/<tie\b[^>]*>/g)) { const ends = [...x[0].matchAll(/(?:start|end)id="#([^"]+)"/g)].map((y) => pitch.get(y[1])); if (ends.length === 2 && ends[0] !== undefined && ends[1] !== undefined && Math.abs(ends[0] - ends[1]) >= 11) torn++; } must(!torn, `${size} keys: ${torn} ties between two octaves`);
      const r = rig(f, { mode: "wait" }); r.session.start(); for (let k = 0; !r.passes.length && k < 30000; k++) { const next = r.session.next; if (!next.length) break; for (const n of [...next]) { r.bench.t += 0.012; r.session.noteOn(n.midi, n.vel); } r.bench.t += 0.05; }
      const p = r.passes[0]; must(Boolean(p) && p.hit === p.total && p.wrong === 0, p ? `${size} keys: guided ${p.hit}/${p.total}, ${p.wrong} wrong` : `${size} keys: guided does not end`);
    }
    must(stepsOf(m.notes).length > 3, "hardly any notes");
  } catch (e) { bad.push(e instanceof Error ? e.message : String(e)); }
  parentPort!.postMessage({ id: version.id, work: work.id, bad, info });
}
