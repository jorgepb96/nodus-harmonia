/** A provider that only exists in memory, with the shape of OpenAI's. Each model fails, or works, in its own way. */
import http from "node:http";
const bar = (i, beats, level) => {
  const s = ["C4", "D4", "E4", "F4", "G4", "A4", "G4", "E4"], step = level > 4 ? 0.5 : 1, n = beats / step;
  return { right: Array.from({ length: n }, (_, k) => `${s[(i * 3 + k * (level > 4 ? 3 : 1)) % 8]}:${step}`).join(" "), left: level > 2 ? Array.from({ length: beats }, (_, k) => (k ? "E3+G3:1" : "C3:1")).join(" ") : `C3:${beats}` };
};
export async function fakeProvider() {
  const seen = [], count = {};
  const server = http.createServer((q, r) => {
    let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => {
      const send = (code, x) => { r.writeHead(code, { "content-type": "application/json" }); r.end(JSON.stringify(x)); };
      if (q.url.endsWith("/models")) return send(200, { data: ["bueno", "torpe", "roto", "lento", "sin-saldo"].map((id) => ({ id, context_length: 128000 })) });
      const x = JSON.parse(b), text = x.messages.at(-1).content, n = (count[x.model] = (count[x.model] ?? 0) + 1); seen.push({ model: x.model, text, system: x.messages[0].content, key: q.headers.authorization, schema: x.response_format?.json_schema?.name });
      const say = (o) => send(200, { choices: [{ message: { content: typeof o === "string" ? o : JSON.stringify(o) }, finish_reason: "stop" }] });
      if (x.model === "sin-saldo") return send(402, { error: "no credit" });
      if (x.model === "roto") return say("Lo siento, no sé música.");
      const kind = x.response_format?.json_schema?.name ?? "", item = (notes, k = "", beats = []) => ({ notes, kind: k, beats });
      const reply = () => {
        if (kind === "exercise_round") { const type = /kind "(\w+)"/.exec(text)[1]; return say({ type, level: 1, title: "Ronda", why: "Para afianzar lo que falla.", items: ["C", "D", "E", "F", "G", "A", "B", "F#"].map((k) => item([`${k}4`])) }); }
        if (kind === "practice_session") return say({ title: "Bajos firmes", diagnosis: "La mano izquierda va un paso por detrás. Hoy le toca a ella.", advice: "Cuenta en voz alta.", drills: [{ type: "bass", level: 1, title: "Notas del bajo", why: "Lo que más se repite.", items: ["C3", "G2", "F3", "A2", "D3", "E3"].map((k) => item([k])) }, { type: "chord", level: 2, title: "Acordes con séptima", why: "Un paso más allá de la tríada.", items: ["C4", "D4", "F4", "G4", "A3", "E4"].map((k, i) => item([k], i % 2 ? "minor7" : "major7")) }, { type: "dict", level: 1, title: "Ecos", why: "Oído y mano a la vez.", items: [["C4", "D4", "E4"], ["E4", "D4", "C4"], ["C4", "E4", "G4"], ["G4", "E4", "C4"], ["D4", "E4", "F4"], ["C4", "C4", "D4"]].map((k) => item(k)) }], study: { idea: "Bajo que camina por grados con una melodía tranquila", focus: "independence", hands: "both", level: 2 } });
        const level = Number(/level (\d+) of 10/.exec(text)?.[1] ?? 2), six = /Time signature: (\d)\/(\d)/.exec(text), [beats, unit] = six ? [Number(six[1]), Number(six[2])] : [4, 4], len = (beats * 4) / unit;
        const bars = Array.from({ length: 16 }, (_, i) => bar(i, len, level)); if (x.model === "torpe" && n % 2) { bars[2].right = "C4:1 D4:1"; bars[5].left = "H9:4"; }
        say({ title: /easier/.test(text) ? "Marea suave" : /study/.test(text) ? "Estudio del bajo" : `Marea ${seen.length}`, description: "Una melodía que sube y baja como el mar. Trabaja el legato.", tonic: /Tonic (\w[#b]?)/.exec(text)?.[1] ?? "C", mode: /minor/.test(text.split("Tonic")[1] ?? "") ? "minor" : "major", beats, unit, bpm: 80 + level * 4 + (seen.length % 7), pedal: false, bars: bars.map((y, i) => (i === seen.length % 16 ? { ...y, right: y.right.replace("C4", "B3") } : y)) });
      };
      if (x.model === "lento") setTimeout(reply, 6000); else setTimeout(reply, 250);
    });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { seen, base: `http://127.0.0.1:${server.address().port}/v1`, close: () => { server.closeAllConnections(); server.close(); } };
}
