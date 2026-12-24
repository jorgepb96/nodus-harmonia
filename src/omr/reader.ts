/** Runs the recogniser on the picture of a system. The runtime is handed in: the window and the tests load it differently. */
import type { InferenceSession, Tensor, TypedTensor } from "onnxruntime-web";
import { CANVAS } from "./page.ts";
import { ARTICULATION, LIFT, PITCH, POSITION, RHYTHM, SLUR, type Token } from "./vocabulary.ts";
type Ort = { Tensor: typeof Tensor };
/** A piano reads only the usual two clefs: anything else is a misreading. */
const NEVER = new Set(RHYTHM.flatMap((r, i) => (/^clef_(C|TAB|G1|F3|F5)/.test(r) ? [i] : [])));
const LAYERS = 32, HEADS = 8, DIM = 64, MOST = 608;
export class Reader {
  constructor(private ort: Ort, private encoder: InferenceSession, private decoder: InferenceSession) {}
  async read(image: Uint8Array, progress?: (n: number) => void, stopped?: () => boolean): Promise<Token[]> {
    const { Tensor } = this.ort, x = new Float32Array(CANVAS.w * CANVAS.h); for (let i = 0; i < x.length; i++) x[i] = (image[i] / 255 - 0.7931) / 0.1738;
    const context = (await this.encoder.run({ input: new Tensor("float32", x, [1, 1, CANVAS.h, CANVAS.w]) })).output as TypedTensor<"float32">, width = context.dims[2], short = new Tensor("float32", context.data.slice(0, width), [1, 1, width]);
    const one = (v: number) => new Tensor("int64", BigInt64Array.from([BigInt(v)]), [1, 1]), out: Token[] = []; let last = { r: 1, p: 0, l: 0, a: 0, s: 0 };
    let cache: Tensor[] = Array.from({ length: LAYERS }, () => new Tensor("float32", new Float32Array(0), [1, HEADS, 0, DIM]));
    for (let step = 0; step < MOST; step++) {
      if (stopped?.()) throw new Error("stopped");
      const feeds: Record<string, Tensor> = { rhythms: one(last.r), pitchs: one(last.p), lifts: one(last.l), articulations: one(last.a), slurs: one(last.s), context: step ? short : context, cache_len: new Tensor("int64", BigInt64Array.from([BigInt(step)]), [1]) }; cache.forEach((c, i) => { feeds[`cache_in${i}`] = c; });
      const y = await this.decoder.run(feeds), best = (name: string, never?: Set<number>) => { const t = y[name] as TypedTensor<"float32">, n = t.dims[t.dims.length - 1], d = t.data, from = d.length - n; let k = 0; for (let i = 1; i < n; i++) if (d[from + i] > d[from + k] && !never?.has(i)) k = i; return k; };
      cache = Array.from({ length: LAYERS }, (_, i) => y[`cache_out${i}`]);
      last = { r: best("out_rhythms", NEVER), p: best("out_pitchs"), l: best("out_lifts"), a: best("out_articulations"), s: best("out_slurs") }; if (last.r === 2) break;
      out.push({ rhythm: RHYTHM[last.r], pitch: PITCH[last.p], lift: LIFT[last.l], articulation: ARTICULATION[last.a], slur: SLUR[last.s], position: POSITION[best("out_positions")] }); if (step % 8 === 0) progress?.(step);
    }
    return out;
  }
}
