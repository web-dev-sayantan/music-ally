import { PitchDetector } from "./pitch";

declare const sampleRate: number, currentTime: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: typeof VoiceProcessor): void;

class VoiceProcessor extends AudioWorkletProcessor {
  private readonly stride = Math.max(1, Math.floor(sampleRate / 12000));
  private readonly rate = sampleRate / this.stride;
  private readonly detector = new PitchDetector(this.rate);
  private readonly window = new Float32Array(this.detector.size);
  private readonly hop = Math.round(this.rate / 60);
  private index = 0;
  private skip = 0;

  private running = true;
  private lastVoiced = -Infinity;
  constructor() {
    super();
    this.port.onmessage = () => {
      this.running = false;
    };
  }

  process(inputs: Float32Array[][]) {
    if (!this.running) return false;
    const input = inputs[0]?.[0];
    if (!input) return true;
    let i = this.skip;
    for (; i < input.length; i += this.stride) {
      this.window[this.index++] = input[i];
      if (this.index !== this.window.length) continue;
      const hz = this.detector.detect(this.window);
      const time = currentTime + i / sampleRate - (this.index - 1) / (2 * this.rate);
      if (hz) this.lastVoiced = time;
      if (time - this.lastVoiced < 4.2) this.port.postMessage({ hz, time });
      this.window.copyWithin(0, this.hop);
      this.index -= this.hop;
    }
    this.skip = i - input.length;
    return true;
  }
}
registerProcessor("voice-pitch", VoiceProcessor);
