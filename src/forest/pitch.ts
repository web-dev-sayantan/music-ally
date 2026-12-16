// YIN with a constant comparison length. Stop at the first periodic trough
// so a higher multiple of the period cannot win on a sustained vowel.
export class PitchDetector {
  private readonly minLag: number;
  private readonly maxLag: number;
  private readonly width: number;
  private readonly difference: Float32Array;
  readonly size: number;
  constructor(private readonly rate: number) {
    this.minLag = Math.floor(rate / 1100);
    this.maxLag = Math.ceil(rate / 70);
    this.width = Math.ceil(rate * 0.025);
    this.size = this.width + this.maxLag + 1;
    this.difference = new Float32Array(this.maxLag + 2);
  }
  detect(x: Float32Array) {
    let energy = 0;
    for (let i = 0; i < this.size; i++) energy += x[i] * x[i];
    if (energy < this.size * 0.000004) return 0;
    const d = this.difference;
    let sum = 0;
    for (let lag = 1; lag <= this.maxLag + 1; lag++) {
      let error = 0;
      for (let i = 0; i < this.width; i++) {
        const delta = x[i] - x[i + lag];
        error += delta * delta;
      }
      sum += error;
      d[lag] = sum ? (error * lag) / sum : 1;
      const k = lag - 1;
      if (k < this.minLag || d[k] >= 0.15 || d[k] >= d[k - 1] || d[k] > d[lag]) continue;
      const offset = (d[k - 1] - d[lag]) / (2 * (d[k - 1] + d[lag] - 2 * d[k]));
      const hz = this.rate / (k + offset);
      return hz >= 69.5 && hz <= 1110 ? hz : 0;
    }
    return 0;
  }
}

const names = ["Sa", "re", "Re", "ga", "Ga", "Ma", "Ma♯", "Pa", "dha", "Dha", "ni", "Ni"];
export function swar(step: number) {
  const octave = Math.floor(step / 12);
  return names[step - 12 * octave] + (octave < 0 ? "̣".repeat(-octave) : "′".repeat(octave));
}
export function relativePitch(hz: number, sa: number) {
  return 12 * Math.log2(hz / sa);
}

const westernNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export function westernNote(sa: number, step: number) {
  const midi = 69 + Math.round(relativePitch(sa, 440)) + step;
  return westernNames[midi % 12] + (Math.floor(midi / 12) - 1);
}
