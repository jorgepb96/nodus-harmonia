import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { PORTED_EN } from "../src/i18nPorted";
import { translate } from "../src/i18n";
import { firstLanguage, lookUp, say } from "../shared/i18n";
import fr from "../shared/locales/fr.json";
import pt from "../shared/locales/pt.json";
import { programme, studyFound } from "../src/music/studies";
import { noteName } from "../src/music/theory";
const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const visit = (f: string, g: (n: ts.Node, s: ts.SourceFile) => void) => { const s = ts.createSourceFile(f, fs.readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS), go = (n: ts.Node) => { g(n, s); ts.forEachChild(n, go); }; go(s); };
const ES = /[áéíóúñ¿¡]|\b(el|la|los|las|una?|para|con|que|del|se|tu|por)\b/i;

test("every t() has its English, given there or in the dictionary", () => {
  const bad: string[] = []; let n = 0;
  for (const f of files("src")) visit(f, (x, s) => {
    if (!ts.isCallExpression(x) || !ts.isIdentifier(x.expression) || x.expression.text !== "t") return; const a = x.arguments; n++;
    if (a.length === 1 && ts.isStringLiteralLike(a[0]) && translate("en", a[0].text) === a[0].text && !/^(MIDI|USB|Reddit|YouTube|X|PayPal|Ko-fi)$/.test(a[0].text)) bad.push(`${f}:${s.getLineAndCharacterOfPosition(x.pos).line + 1} ${a[0].text}`);
    if (a.length === 2 && ts.isStringLiteralLike(a[0]) && ts.isStringLiteralLike(a[1]) && a[0].text === a[1].text && ES.test(a[0].text)) bad.push(`${f} same text: ${a[0].text}`);
  });
  assert.ok(n > 400, String(n)); assert.deepEqual(bad, []);
});
test("no text is written in the page without t()", () => {
  const bad: string[] = [], free = /^(Nodus Harmonia|NODUS|HARMONIA|Tempo|Pedal|USB|MIDI DIN|Bluetooth|Español|English|Wikimedia Commons|min|ms|MB|C D E|Ko-fi|PayPal|Reddit|YouTube|LinkedIn|PDMX|OPEN SOURCE|NODUS HARMONIA {2}v|Kofi|AGPL|NODUS HARMONIA)$/;
  for (const f of files("src")) if (f.endsWith("x")) visit(f, (x, s) => { if (ts.isJsxText(x)) { const w = x.text.replace(/[^\p{L} ]/gu, "").trim(); if (w.length > 1 && !free.test(w)) bad.push(`${f}:${s.getLineAndCharacterOfPosition(x.getStart()).line + 1} ${w}`); } });
  assert.deepEqual(bad, []);
});
test("errors of the main process that reach the page are in the dictionary", () => {
  const bad: string[] = []; for (const f of ["electron/main.ts", "electron/store.ts", "electron/updates.ts", "electron/ai/secrets.ts", "shared/ai/config.ts"]) visit(f, (x) => { if (!(ts.isNewExpression(x) || ts.isCallExpression(x)) || x.expression.getText() !== "Error" || !x.arguments?.[0]) return; const a = x.arguments[0], s = ts.isStringLiteralLike(a) ? a.text : ts.isTemplateExpression(a) ? a.head.text : ""; if (ES.test(s) && translate("en", s) === s) bad.push(`${f} ${s}`); });
  assert.deepEqual(bad, []);
});
test("the dictionary has no empty or repeated-in-Spanish entries", () => { for (const [k, v] of Object.entries(PORTED_EN)) { assert.ok(v, k); if (k.length > 24) assert.notEqual(k, v); } });

const DICTIONARIES: Record<string, Record<string, string>> = { fr, pt };
test("each dictionary has every text of the app, with its values, and nothing else", async () => {
  const { texts } = await import(pathToFileURL(path.resolve("scripts/texts.mjs")).href) as { texts: () => string[] }, all = texts(), holes = (s: string) => (s.match(/\{\w\}/g) ?? []).sort().join();
  assert.ok(all.length > 1800, String(all.length));
  for (const [lang, d] of Object.entries(DICTIONARIES)) {
    assert.deepEqual(all.filter((x) => !d[x]), [], lang); assert.deepEqual(Object.keys(d).filter((x) => !all.includes(x)), [], `${lang}, no longer used`);
    for (const [en, x] of Object.entries(d)) { assert.equal(holes(x), holes(en), x); if (en.length > 32 && !/^https?:/.test(en)) assert.notEqual(x, en); assert.equal(/ $/.test(x), / $/.test(en), x); }
  }
});
test("texts with values inside are found, and what the app does not know stays as it is", () => {
  assert.equal(translate("fr", "Nivel 3 de 10, según lo que tocas.", "Level 3 of 10, from what you play."), "Niveau 3 sur 10, d’après ce que tu joues.");
  assert.equal(translate("pt", "Datos no válidos (x)."), "Dados inválidos (x)."); assert.equal(translate("fr", "xx yy", "zz ww"), "zz ww");
  assert.equal(say("fr", "Escala de do♯ menor armónica", "C♯ harmonic minor scale"), "Gamme de do♯ mineure harmonique");
  assert.deepEqual([60, 61, 63, 69].map((m) => noteName(m, "pt")), ["dó", "dó♯", "mi♭", "lá"]); assert.equal(noteName(62, "fr"), "ré"); assert.equal(noteName(62, "fr", "letters"), "D"); assert.equal(noteName(62, "en"), "D"); assert.equal(noteName(66, "es"), "fa♯");
  assert.deepEqual(["pt-BR", "fr_CA", "es", "de-DE", "en-GB", "FR"].map(firstLanguage), ["pt", "fr", "es", "en", "en", "fr"]);
});
test("the names of the studies are said in every language", () => {
  const left = new Set<string>();
  for (const id of [...programme(), "st.jam.blues.boogie.0", "st.rhythm.3.4", "st.read.5.9", "st.scale.blues.3.1.p.2"]) { const w = studyFound(id)!.work; for (const lang of ["fr", "pt"] as const) for (const x of [w.en, w.originEn!]) { const r = lookUp(lang, x); if (r === null || /\b(hands|scale|of|and|together|with|motion|quarter|minor|over|octave,)\b/i.test(r)) left.add(`${x} => ${r}`); } }
  assert.deepEqual([...left], []);
});
