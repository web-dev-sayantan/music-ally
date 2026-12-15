// Two overlapping reads of the same recording. Each follows the chosen pitch.
// Every 120 ms, move the silent read head to follow the independent tempo clock.
class TanpuraProcessor extends AudioWorkletProcessor {
  constructor({ processorOptions: { channels, recordedSa } }) {
    super();
    this.channels = channels;
    this.tempoBlend = 1 - Math.exp(-1 / (sampleRate * 0.03));
    this.length = channels[0].length;
    this.period = (4 * sampleRate) / recordedSa; // common period of Pa, Sa and low Sa
    this.fade = new Float32Array(Math.round(sampleRate * 0.12));
    for (let i = 0; i < this.fade.length; i++) {
      this.fade[i] = Math.sin((i * Math.PI) / (2 * this.fade.length)) ** 2;
    }
    this.port.onmessage = ({ data }) => {
      if (data.start) {
        this.a = this.b = this.clock = this.step = 0;
        this.rate = data.rate;
        this.tempo = data.tempo;
        this.running = true;
      }
      if (data.stop) this.running = false;
      this.target = data.rate;
      this.targetTempo = data.tempo;
    };
  }

  process(_, [output]) {
    if (!this.running) return true;
    for (let i = 0; i < output[0].length; i++) {
      if (this.step === this.fade.length) {
        this.step = 0;
        this.a = this.b;
        // Keep the overlapping strings in phase, including across loop wraps.
        let delta = this.clock - this.a;
        delta -= Math.round(delta / this.length) * this.length;
        this.b =
          (this.a + Math.round(delta / this.period) * this.period + this.length) % this.length;
      }
      const mix = this.fade[this.step++];
      const a = Math.floor(this.a),
        b = Math.floor(this.b);
      for (let c = 0; c < output.length; c++) {
        const x = this.channels[c];
        const left = x[a] + (x[(a + 1) % this.length] - x[a]) * (this.a - a);
        const right = x[b] + (x[(b + 1) % this.length] - x[b]) * (this.b - b);
        output[c][i] = left + mix * (right - left);
      }
      this.rate += (this.target - this.rate) * 0.001;
      this.a = (this.a + this.rate) % this.length;
      this.b = (this.b + this.rate) % this.length;
      this.tempo += (this.targetTempo - this.tempo) * this.tempoBlend;
      this.clock = (this.clock + this.tempo) % this.length;
    }
    return true;
  }
}
registerProcessor("tanpura", TanpuraProcessor);
