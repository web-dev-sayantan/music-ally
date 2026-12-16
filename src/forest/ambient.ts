export type Mode = "major" | "minor";

// Generate the stereo room once per session. Damped noise keeps the tail soft.
function createHall(context: AudioContext) {
  const rate = context.sampleRate;
  const impulse = context.createBuffer(2, Math.floor(rate * 5), rate);
  const decay = Math.exp(-1.48 / rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    let air = 0;
    let envelope = 1;
    for (let i = 0; i < data.length; i++) {
      if (i >= rate * 0.035) {
        air += 0.32 * (Math.random() * 2 - 1 - air);
        data[i] = air * envelope;
      }
      envelope *= decay;
    }
  }
  const hall = context.createConvolver();
  hall.buffer = impulse;
  return hall;
}

export function createAmbient(context: AudioContext) {
  const wave = context.createPeriodicWave(
    new Float32Array(10),
    Float32Array.of(0, 1, 0.38, 0.21, 0.11, 0.068, 0.045, 0.024, 0.015, 0.009),
  );
  const hall = createHall(context);
  const wet = context.createGain();
  wet.gain.value = 0.48;
  const output = context.createGain();
  output.gain.value = 0;
  hall.connect(wet).connect(output);
  output.connect(context.destination);
  let release: (() => void) | undefined;

  function play(root: number, mode: Mode) {
    release?.();
    const bus = context.createGain();
    bus.gain.value = 0;
    bus.connect(output);
    bus.connect(hall);
    const sides = [-0.68, 0.68].map((position) => {
      const pan = context.createStereoPanner();
      pan.pan.value = position;
      pan.connect(bus);
      return pan;
    });
    const voices: OscillatorNode[] = [];
    const third = mode === "major" ? 4 : 3;
    const parts = [
      [-12, 0.091],
      [0, 0.065],
      [-5, 0.039],
      [third, 0.05],
      [7, 0.035],
      [12, 0.026],
      [12 + third, 0.015],
      [19, 0.011],
    ] as const;
    for (const [i, [offset, level]] of parts.entries()) {
      // Keep low Sa centered and steady. Only the upper layers drift in level.
      for (const side of [0, -1, 1]) {
        if (i === 0 && side) continue;
        const tone = context.createOscillator();
        tone.setPeriodicWave(wave);
        tone.frequency.value = root * 2 ** (offset / 12);
        tone.detune.value = side * (2.1 + i * 0.36);
        const amp = context.createGain();
        const gain = level * (side ? 0.39 : 1);
        amp.gain.value = gain;
        tone.connect(amp).connect(side ? sides[side < 0 ? 0 : 1] : bus);
        voices.push(tone);
        if (i) {
          const motion = context.createOscillator();
          motion.frequency.value = 0.027 + 0.009 * i + 0.013 * side;
          const depth = context.createGain();
          depth.gain.value = gain * (side ? 0.42 : 0.13);
          motion.connect(depth).connect(amp.gain);
          voices.push(motion);
        }
      }
    }
    const start = context.currentTime;
    bus.gain.setTargetAtTime(1, start, 0.58);
    for (const voice of voices) voice.start(start);
    release = () => {
      const now = context.currentTime;
      bus.gain.setTargetAtTime(0, now, 0.19);
      for (const voice of voices) voice.stop(now + 1.6);
      voices[0].onended = () => bus.disconnect();
    };
  }

  function stop() {
    release?.();
    release = undefined;
    output.gain.setTargetAtTime(0, context.currentTime, 0.09);
  }

  function setVolume(volume: number) {
    output.gain.setTargetAtTime(volume, context.currentTime, 0.015);
  }
  return { play, stop, setVolume };
}
