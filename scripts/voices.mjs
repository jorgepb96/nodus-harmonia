/**
 * Records the voice of the courses: one file per text, in public/voice/<language>/<key>.ogg. Only what is missing is asked for.
 *   OPENROUTER_API_KEY=… node scripts/voices.mjs [--masters <folder>] [--only es,en] [--redo key,key] [--dry]
 * Needs ffmpeg. The chosen voices, and why, are in docs/voces.md. The key is read from the environment and never written anywhere.
 */
import { spawnSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "esbuild";

export const MODEL = "google/gemini-3.8-flash-lite-tts";
/** The two voices of the courses. The piano course is read by the first. */
export const VOICE = { piano: "Despina", other: "Charon" };
const TONE = { es: "Habla en español de España (castellano), con acento peninsular neutro. Eres profesora de piano: cálida, paciente, cercana, natural y clara. Ritmo tranquilo, con pausas naturales. Sin entonación publicitaria, teatral ni robótica. Lee solo el texto, tal cual. La primera línea es el título: haz una pausa breve después.",
  en: "Speak in British English, with a neutral southern English accent. You are a real piano teacher: warm, patient, friendly, natural and clear. Calm pace, with natural pauses. No advertising, theatrical or robotic intonation. Read only the text, exactly as written. The first line is the title: pause briefly after it." };
/** What she says beside the lesson, while the pupil plays: short, and to them. */
const ASIDE = { es: "Habla en español de España (castellano), con acento peninsular neutro. Eres profesora de piano y estás sentada junto a tu alumno: le dices esta frase breve mientras toca. Cálida, cercana, espontánea y alentadora, con naturalidad y sin exagerar. Sin entonación publicitaria, teatral ni robótica. Lee solo el texto, tal cual.",
  en: "Speak in British English, with a neutral southern English accent. You are a piano teacher sitting beside your pupil, and you say this short sentence while they play. Warm, friendly, spontaneous and encouraging, natural and never overdone. No advertising, theatrical or robotic intonation. Read only the text, exactly as written." };
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? null : (process.argv[i + 1] ?? ""); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-voices-")), masters = arg("masters") ?? tmp, redo = new Set((arg("redo") ?? "").split(",").filter(Boolean)), only = (arg("only") ?? "es,en").split(",");
await build({ stdin: { contents: 'export { LESSONS } from "./src/music/course"; export * from "./src/music/spoken"; export { coachTexts } from "./src/music/coach";', resolveDir: process.cwd(), loader: "ts" }, bundle: true, format: "esm", platform: "node", outfile: path.join(tmp, "course.mjs"), logLevel: "error" });
const { LESSONS, coachTexts, allTexts, spoken, voiceKey } = await import(path.join(tmp, "course.mjs"));

const jobs = [];
for (const lang of only) {
  const dir = path.join("public/voice", lang), keep = new Set(); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(masters, lang), { recursive: true });
  const beside = new Set(coachTexts().map((x) => x[lang === "es" ? 0 : 1]));
  for (const text of allTexts(LESSONS, lang)) { const key = voiceKey(text), file = path.join(dir, `${key}.ogg`); keep.add(`${key}.ogg`); if (redo.has(key) || !fs.existsSync(file)) jobs.push({ lang, key, file, say: spoken(text, lang), aside: beside.has(text) }); }
  // A text that is no longer in the course takes its recording with it.
  for (const f of fs.readdirSync(dir)) if (!keep.has(f)) { fs.rmSync(path.join(dir, f)); console.log("gone", lang, f); }
}
console.log(`${jobs.length} to record, ${jobs.reduce((n, j) => n + j.say.length, 0)} characters`);
if (process.argv.includes("--dry") || !jobs.length) process.exit(0);
const key = process.env.OPENROUTER_API_KEY; if (!key) throw new Error("OPENROUTER_API_KEY is missing");
const ff = (...a) => new Promise((ok, no) => { const p = spawn("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...a]); let e = ""; p.stderr.on("data", (d) => { e += d; }); p.on("error", no); p.on("close", (c) => (c ? no(new Error(e.slice(-400))) : ok(e))); });
if (spawnSync("ffmpeg", ["-version"]).status !== 0) throw new Error("ffmpeg does not run");
let done = 0, failed = 0;
async function record(j) {
  const wav = path.join(masters, j.lang, `${j.key}.wav`);
  for (let n = 0; ; n++) try {
    if (redo.has(j.key) || !fs.existsSync(wav)) {
      const r = await fetch("https://openrouter.ai/api/v1/audio/speech", { method: "POST", signal: AbortSignal.timeout(120000), headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: MODEL, voice: VOICE.piano, response_format: "wav", instructions: j.aside ? ASIDE[j.lang] : TONE[j.lang], input: j.say }) });
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || b.subarray(0, 4).toString() !== "RIFF") { if (r.status === 401 || r.status === 402) { console.error(b.toString().slice(0, 300)); process.exit(1); } throw new Error(`${r.status} ${b.toString().slice(0, 200)}`); }
      fs.writeFileSync(wav, b);
    }
    // The same loudness for all, without the silence at both ends.
    const trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.15,areverse";
    const e = await ff("-i", wav, "-af", `${trim},apad=pad_dur=0.5,loudnorm=print_format=json`, "-f", "null", "-"), m = JSON.parse(e.slice(e.lastIndexOf("{"), e.lastIndexOf("}") + 1));
    if (!Number.isFinite(Number(m.input_i))) throw new Error("silent recording");
    const gain = Math.min(-19 - Number(m.input_i), -1.5 - Number(m.input_tp));
    await ff("-i", wav, "-af", `${trim},volume=${gain.toFixed(2)}dB`, "-ac", "1", "-ar", "48000", "-map_metadata", "-1", "-c:a", "libopus", "-b:a", "28k", "-application", "voip", j.file);
    break;
  } catch (x) { if (n >= 4) { failed++; console.error("FAILED", j.lang, j.key, j.say.slice(0, 60), String(x).slice(0, 200)); break; } fs.rmSync(wav, { force: true }); await new Promise((ok) => setTimeout(ok, 1500 * 2 ** n)); }
  if (++done % 100 === 0) console.log(`${done} done, ${jobs.length} left`);
}
await Promise.all(Array.from({ length: 10 }, async () => { for (let j; (j = jobs.shift());) await record(j); }));
fs.rmSync(tmp, { recursive: true, force: true }); console.log(`done, ${failed} failed`); process.exitCode = failed ? 1 : 0;
