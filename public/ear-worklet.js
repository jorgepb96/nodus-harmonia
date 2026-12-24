/** Passes the microphone's samples on in blocks of 512, each with the number of its first sample. */
class Ear extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(512); this.n = 0; this.first = 0; }
  process(inputs) {
    const x = inputs[0]?.[0]; if (!x) return true;
    for (let i = 0; i < x.length; i++) { if (!this.n) this.first = currentFrame + i; this.block[this.n++] = x[i]; if (this.n === 512) { this.port.postMessage({ first: this.first, block: this.block }, [this.block.buffer]); this.block = new Float32Array(512); this.n = 0; } }
    return true;
  }
}
registerProcessor("harmonia-ear", Ear);
