// Collects microphone samples into blocks for the speech engine. Runs on the audio thread and keeps nothing.
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.block = new Float32Array(2048); this.at = 0 }
  process([input]) {
    const samples = input[0]
    if (samples) for (const s of samples) {
      this.block[this.at++] = s * 32768
      if (this.at === this.block.length) { this.port.postMessage(this.block); this.at = 0 }
    }
    return true
  }
}
registerProcessor('capture', Capture)
