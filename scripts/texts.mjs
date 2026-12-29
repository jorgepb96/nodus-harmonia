/** Every English text of the interface, as the keys of the other languages' dictionaries. Values in a text become {0}, {1}…
 *   node scripts/texts.mjs           lists what each dictionary of shared/locales lacks or no longer needs */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
const ROOT = path.resolve(import.meta.dirname, ".."), walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) && e.name !== "spoken.ts" ? [`${d}/${e.name}`] : []));
const text = (x) => { if (ts.isParenthesizedExpression(x)) return text(x.expression); if (ts.isStringLiteralLike(x)) return [x.text]; if (ts.isTemplateExpression(x)) return [x.head.text + x.templateSpans.map((s, i) => `{${i}}${s.literal.text}`).join(""), ...x.templateSpans.flatMap((s) => (ts.isConditionalExpression(s.expression) ? text(s.expression) : []))]; if (ts.isConditionalExpression(x)) return [...text(x.whenTrue), ...text(x.whenFalse)]; return []; };
export function texts() {
  const out = new Set(), add = (l) => { for (const s of l) if (/\p{L}{2}/u.test(s.replace(/\{\d\}/g, "")) && !/^(#|rgb|var\()/.test(s) && !NOT.has(s)) out.add(s); };
  const NOT = new Set(["richer-harmony", "stage3-pieces", "accompany-style", "big-works", "pentaMinor", "polyrhythm", "modes", "2m7 57 1maj7", "1 4 7dim 3m 6m 2m 5 1", "NotFoundError", "broken", "weave", "slurStop", "beamStop", "fix", "harmonia:leave"]);
  for (const f of [...walk("src"), "electron/main.ts", ...walk("electron/ai"), "shared/releaseNotes.ts", "shared/releaseNotesPresentation.ts", "shared/ai/reasoning.ts"]) {
    if (/web\/main/.test(f)) continue; const s = ts.createSourceFile(f, fs.readFileSync(path.join(ROOT, f), "utf8"), 99, true, f.endsWith("x") ? 4 : 3), course = /music\/(course\d|songs)/.test(f);
    const main = f.startsWith("electron"), visit = (x) => {
      if (ts.isCallExpression(x)) {
        const n = x.expression.getText(s), a = x.arguments;
        if (n === "t" && a.length === 2) add(text(a[1])); if ((n === "translate" || n === "say") && a.length === 3) add(text(a[2])); if ((n === "speak" || n === "this.say") && a.length === 2) add(text(a[1])); if (n === "translate" && a.length === 3) add(text(a[2]));
        if (course && ["read", "press", "play", "ask", "drill", "free", "piece"].includes(n)) { for (const e of a[1].elements ?? []) add(text(e)); if (n === "ask") for (const o of a[2].elements) add(text(o.elements[1])); }
        if (/music\/chords/.test(f) && n === "k" && a.length === 4) add(text(a[2]));
        if (course && n === "lesson") add(text(a[3])); if (course && n === "stretch") add(text(a[1]));
      }
      if (main && ts.isAsExpression(x) && ts.isArrayLiteralExpression(x.expression) && x.expression.elements.length === 2 && x.expression.elements.every(ts.isStringLiteralLike)) add(text(x.expression.elements[1]));
      if (main) { ts.forEachChild(x, visit); return; }
      if (ts.isPropertyAssignment(x)) { const n = x.name.getText(s); if (/^(en|\w+En)$/.test(n)) { add(text(x.initializer)); if (ts.isArrayLiteralExpression(x.initializer)) for (const e of x.initializer.elements) add(text(e)); } if (/^(hint|why)$/.test(n) && ts.isArrayLiteralExpression(x.initializer) && x.initializer.elements.length === 2) add(text(x.initializer.elements[1])); }
      // Pairs [Spanish, English] outside the lessons, where a pair of texts is always one of those.
      if (!course && ts.isArrayLiteralExpression(x) && x.elements.length === 2) { const [a, b] = x.elements.map(text); if (a.length && b.length && !/^(https?:|[a-z]+$)/.test(b[0]) || (a.length && b.length && /studies|exercises/.test(f))) add(b); }
      // [name, address, Spanish, English]
      if (!course && ts.isArrayLiteralExpression(x) && x.elements.length === 4 && x.elements.every((e) => ts.isStringLiteralLike(e)) && /^https:/.test(x.elements[1].text)) add(text(x.elements[3]));
      // [value, Spanish, English]
      if (!course && ts.isArrayLiteralExpression(x) && x.elements.length === 3 && x.elements.every((e) => ts.isStringLiteralLike(e))) add(text(x.elements[2]));
      // [Spanish, English, degrees or ratio…] in the figures of the theory
      if (/TheoryFigure/.test(f) && ts.isArrayLiteralExpression(x) && x.elements.length >= 3 && x.elements.slice(0, 3).every((e) => ts.isStringLiteralLike(e)) && /^[\d#b:. ]+$/.test(x.elements[2].text)) add(text(x.elements[1]));
      ts.forEachChild(x, visit);
    };
    if (!/i18nPorted/.test(f)) visit(s); else ts.forEachChild(s, function v(x) { if (ts.isPropertyAssignment(x)) add(text(x.initializer)); ts.forEachChild(x, v); });
  }
  for (const w of JSON.parse(fs.readFileSync(path.join(ROOT, "public/library/catalog.json"), "utf8")).works) if (w.originEn && (w.originEn !== w.originEs || ["China", "Bahamas", "Australia", "Austria", "Asturias"].includes(w.originEn))) out.add(w.originEn);
  return [...out];
}
if (import.meta.filename === process.argv[1]) {
  const all = texts(); if (process.argv[2] === "dump") fs.writeFileSync(process.argv[3], all.map((s, i) => `${i}\t${s.replace(/\n/g, "\\n")}`).join("\n"));
  console.log(`${all.length} texts, ${all.reduce((n, s) => n + s.length, 0)} characters`);
  for (const f of fs.existsSync(path.join(ROOT, "shared/locales")) ? fs.readdirSync(path.join(ROOT, "shared/locales")) : []) { const d = JSON.parse(fs.readFileSync(path.join(ROOT, "shared/locales", f), "utf8")), miss = all.filter((s) => !d[s]); console.log(`${f}: ${miss.length} missing, ${Object.keys(d).filter((k) => !all.includes(k)).length} no longer used`); for (const s of miss.slice(0, 60)) console.log("  ", s); }
}
