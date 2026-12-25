import assert from "node:assert/strict";
import { test } from "node:test";
import { Ear, EAR_RATE, partial, type Heard } from "../src/engine/ear";
import { random } from "./helpers";

/* A made-up piano: stretched partials that die away and a little hammer noise. It proves the reasoning, not a real room. */
interface Press { t: number; midi: number; vel?: number; len?: number }
function sound(keys: Press[], seconds: number, noise = 0.0008) {
  const y = new Float32Array(Math.ceil(seconds * EAR_RATE)), r = random(5);
  for (const k of keys) { const a = 0.12 * ((k.vel ?? 80) / 80) ** 1.6, from = Math.round(k.t * EAR_RATE), len = k.len ?? 0.6; for (let p = 1; p <= 12; p++) { const f = partial(k.midi, p); if (f > 9000) break; const g = (a * Math.exp(-0.42 * (p - 1))), d = 1.5 + p * 0.6, ph = r() * 6; for (let i = 0; i < (len + 0.12) * EAR_RATE && from + i < y.length; i++) { const t = i / EAR_RATE; y[from + i] += g * Math.min(1, t / 0.004) * Math.exp(-d * t) * (t > len ? Math.exp(-(t - len) * 45) : 1) * Math.sin(2 * Math.PI * f * t + ph); } } for (let i = 0; i < 300 && from + i < y.length; i++) y[from + i] += (r() - 0.5) * a * 0.3 * (1 - i / 300); }
  for (let i = 0; i < y.length; i++) y[i] += (r() - 0.5) * 2 * noise; return y;
}
function listen(y: Float32Array, expect: (t: number) => [number[], number[]] = () => [[], []], setup?: (e: Ear) => void) { const out: Heard[] = [], ear = new Ear((h) => out.push(h)); setup?.(ear); for (let i = 0; i < y.length; i += 128) { ear.expect(...expect(i / EAR_RATE)); ear.push(y.subarray(i, i + 128)); } return out; }
const near = (h: Heard[], midi: number, t: number) => h.some((x) => x.midi === midi && Math.abs(x.at - t) < 0.06);

test("silence and room noise are not notes", () => { assert.equal(listen(new Float32Array(EAR_RATE)).length, 0); assert.equal(listen(sound([], 2, 0.004), () => [[60], [64]]).length, 0); });
test("a melody the score expects is heard note by note, in its place", () => {
  const tune = [60, 62, 64, 65, 67, 67, 65, 64, 62, 60].map((midi, i) => ({ midi, t: 0.3 + i * 0.4, len: 0.35 })), h = listen(sound(tune, 4.8), (t) => { const i = Math.min(tune.length - 1, Math.max(0, Math.round((t - 0.4) / 0.4))); return [[tune[i].midi], tune[i + 1] ? [tune[i + 1].midi] : []]; });
  for (const n of tune) assert.ok(near(h, n.midi, n.t), `${n.midi} at ${n.t}`); assert.ok(h.length <= tune.length + 1, `${h.length} heard`);
});
test("the three notes of a chord are heard", () => { const h = listen(sound([48, 60, 64, 67].map((midi) => ({ midi, t: 0.3, len: 1 })), 1.6), () => [[48, 60, 64, 67], []]); for (const m of [48, 60, 64, 67]) assert.ok(near(h, m, 0.3), `${m} of ${h.map((x) => x.midi)}`); });
test("another key is not taken for the right one", () => { for (const [want, got] of [[60, 62], [60, 59], [64, 67], [72, 60], [55, 53], [67, 66]]) { const h = listen(sound([{ midi: got, t: 0.3 }], 1.2), () => [[want], []]); assert.ok(!h.some((x) => x.midi === want), `${want} heard when ${got} sounded`); } });
test("louder is heard as louder", () => { const v = (vel: number) => listen(sound([{ midi: 64, t: 0.3, vel }], 1.2), () => [[64], []])[0]?.vel ?? 0; assert.ok(v(110) > v(45)); });
test("what the computer itself plays can be left out", () => { const h = listen(sound([{ midi: 60, t: 0.3 }], 1.2), () => [[], []], (e) => e.mask(60, 2)); assert.ok(!h.some((x) => x.midi === 60)); });
