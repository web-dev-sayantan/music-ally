import { afterEach, expect, it, vi } from "vite-plus/test";
import { forest } from "./art";
import { createDrone, notes, tonicHz, type Sound } from "./drone";

it.each([true, false])("renders a stable forest for portrait=%s", (portrait) => {
  const svg = new DOMParser().parseFromString(forest(portrait), "image/svg+xml");
  expect(svg.documentElement.localName).toBe("svg");
  expect(svg.querySelectorAll(".wing")).toHaveLength(4);
  expect(svg.querySelectorAll(".fireflies .firefly")).toHaveLength(21);
  expect(svg.querySelector("ellipse")).toBeNull();
  expect(svg.querySelector(".wind")).toBeTruthy();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function setupDrone(sound: Sound = "tanpura") {
  const source = {
    channels: [] as Float32Array[],
    port: { postMessage: vi.fn() },
    connect: vi.fn(),
  };
  vi.stubGlobal(
    "AudioWorkletNode",
    class {
      constructor(_context: unknown, _name: string, options: AudioWorkletNodeOptions) {
        source.channels = options.processorOptions?.channels;
        return source;
      }
    },
  );
  const samples = Float32Array.from({ length: 1500 }, (_, i) => i);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, arrayBuffer: vi.fn() }));
  const makeFrequency = () => ({
    value: 0,
    setTargetAtTime: vi.fn(),
    setValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  });
  const filters: { type: string; frequency: ReturnType<typeof makeFrequency> }[] = [];
  const connect = (target: AudioNode) => target;
  const oscillator = () => ({
    frequency: { value: 0 },
    detune: { value: 0 },
    setPeriodicWave: vi.fn(),
    connect,
    start: vi.fn(),
    stop: vi.fn(),
  });
  const context = {
    sampleRate: 100,
    createBuffer: () => ({ getChannelData: () => new Float32Array(500) }),
    createOscillator: vi.fn(oscillator),
    createStereoPanner: () => ({ pan: { value: 0 }, connect }),
    createPeriodicWave: vi.fn(),
    createConvolver: vi.fn(() => ({ connect })),

    createDelay: () => ({ delayTime: { value: 0 }, connect: vi.fn() }),
    createBiquadFilter: () => {
      const filter = {
        type: "lowpass",
        frequency: makeFrequency(),
        gain: { value: 0 },
        Q: { value: 0 },
        connect: vi.fn(),
      };
      filters.push(filter);
      return filter;
    },
    currentTime: 1,
    state: "running",
    onstatechange: () => {},
    close: vi.fn(),
    resume: vi.fn(),
    decodeAudioData: vi.fn().mockResolvedValue({
      sampleRate: 100,
      length: samples.length,
      numberOfChannels: 1,
      getChannelData: () => samples,
    }),
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    createGain: vi.fn(() => ({
      gain: { value: 0, setTargetAtTime: vi.fn() },
      connect,
      disconnect: vi.fn(),
    })),
  };
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        return context;
      }
    },
  );
  const report = vi.fn();
  const drone = createDrone(report);
  if (sound === "tanpura") void drone.setSound(sound);
  return { drone, source, context, report, filters };
}

it("loops the recording from middle C and retunes from F3 through E4", async () => {
  const { drone, source, context, report } = setupDrone();
  vi.useFakeTimers();
  await drone.toggle();
  expect(report).toHaveBeenLastCalledWith("playing");
  expect(source.port.postMessage.mock.lastCall![0].rate * 235.6).toBeCloseTo(261.63);
  drone.setTempo(125);
  expect(source.port.postMessage.mock.lastCall![0].tempo).toBe(1.25);
  expect(source.port.postMessage.mock.lastCall![0].rate * 235.6).toBeCloseTo(261.63);
  expect(notes).toEqual(["F", "F♯", "G", "G♯", "A", "A♯", "B", "C", "C♯", "D", "D♯", "E"]);
  for (const [note, hz] of [
    ["F", 174.61],
    ["B", 246.94],
    ["C", 261.63],
    ["E", 329.63],
  ] as const) {
    drone.tune(note);
    expect(source.port.postMessage.mock.lastCall![0].rate * 235.6).toBeCloseTo(hz);
  }
  await drone.toggle();
  vi.advanceTimersByTime(300);
  expect(source.port.postMessage).toHaveBeenLastCalledWith({ stop: true });
  expect(report).toHaveBeenLastCalledWith("idle");
  drone.dispose();
  expect(context.close).toHaveBeenCalledOnce();
});

it("cancels a pending start and reuses the sample with the latest tonic", async () => {
  const { drone, source, context, report } = setupDrone();
  const loading = drone.toggle();
  await drone.toggle();
  await loading;
  expect(source.port.postMessage).not.toHaveBeenCalled();
  expect(report).toHaveBeenLastCalledWith("idle");
  drone.tune("A");
  await drone.toggle();
  expect(source.port.postMessage.mock.lastCall![0].rate * 235.6).toBeCloseTo(220);
  expect(context.decodeAudioData).toHaveBeenCalledOnce();
});

it("reflects interruptions and ignores state changes after stopping", async () => {
  const { drone, context, report } = setupDrone();
  await drone.toggle();
  context.state = "suspended";
  context.onstatechange();
  expect(report).toHaveBeenLastCalledWith("paused");
  await drone.toggle();
  context.state = "running";
  context.onstatechange();
  expect(report).toHaveBeenLastCalledWith("idle");
});

it("does not advertise playback if the browser blocks audio", async () => {
  const { drone, context, report } = setupDrone();
  context.state = "suspended";
  context.resume.mockRejectedValue(new Error("blocked"));
  await drone.toggle();
  expect(report).not.toHaveBeenCalledWith("playing");
  expect(report).toHaveBeenLastCalledWith("error");
});

it("tracks low Sa independently of tempo and resets resonance on restart", async () => {
  const { drone, filters } = setupDrone();
  vi.useFakeTimers();
  drone.tune("A");
  await drone.toggle();
  const bass = filters.find((filter) => filter.type === "peaking")!;
  expect(bass.frequency.setValueAtTime).toHaveBeenCalledWith(110, 1);
  drone.setTempo(135);
  expect(bass.frequency.setTargetAtTime).not.toHaveBeenCalled();
  drone.tune("C");
  expect(bass.frequency.setTargetAtTime).toHaveBeenCalledWith(
    expect.closeTo(130.81),
    1,
    expect.any(Number),
  );
  await drone.toggle();
  drone.tune("F");
  await drone.toggle();
  expect(bass.frequency.cancelScheduledValues).toHaveBeenCalledTimes(2);
  expect(bass.frequency.setValueAtTime).toHaveBeenLastCalledWith(expect.closeTo(87.31), 1);
  drone.dispose();
});

it("ramps volume independently of tempo and keeps the chosen level on restart", async () => {
  const { drone, context, source } = setupDrone();
  vi.useFakeTimers();
  drone.setVolume(50);
  await drone.toggle();
  const output = context.createGain.mock.results[0]!.value.gain.setTargetAtTime;
  expect(output).toHaveBeenCalledWith(0.21, 1, 0.09);
  drone.setVolume(0);
  expect(output).toHaveBeenLastCalledWith(0, 1, 0.015);
  drone.setVolume(100);
  expect(output).toHaveBeenLastCalledWith(0.84, 1, 0.015);
  expect(source.port.postMessage).toHaveBeenCalledOnce();
  await drone.toggle();
  drone.setVolume(50);
  await drone.toggle();
  expect(output).toHaveBeenLastCalledWith(0.21, 1, 0.09);
  drone.dispose();
});

it("loops four recorded cycles from the lead-in to lower Pa", async () => {
  const { drone, source } = setupDrone();
  await drone.toggle();
  const loop = source.channels[0]!;
  expect(loop[0]).toBe(190);
  expect(loop.length).toBe(1205);
  expect(loop[1189]).toBe(1379);
  expect(loop[1204]).toBeCloseTo(324.82, 0);
  drone.dispose();
});

it("synthesizes all 24 chords with one room and releases every oscillator", async () => {
  const { context, report, drone } = setupDrone("ambient");
  expect(context.createConvolver).not.toHaveBeenCalled();
  await drone.toggle();
  expect(report).toHaveBeenLastCalledWith("playing");
  const voices = () => context.createOscillator.mock.results.map((result) => result.value);
  const pitches = () =>
    voices()
      .filter(
        (v) => !v.stop.mock.calls.length && v.setPeriodicWave.mock.calls.length && !v.detune.value,
      )
      .map((v) => v.frequency.value);
  expect(pitches()).toContainEqual(expect.closeTo(329.63));
  for (const mode of ["major", "minor"] as const) {
    drone.setMode(mode);
    for (const note of notes) {
      drone.tune(note);
      const hz = tonicHz(note);
      const third = mode === "major" ? 4 : 3;
      expect(pitches()).toEqual(
        [-12, 0, -5, third, 7, 12, 12 + third, 19].map((n) => expect.closeTo(hz * 2 ** (n / 12))),
      );
    }
  }
  expect(context.createConvolver).toHaveBeenCalledOnce();
  expect(context.createPeriodicWave).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
  expect(context.audioWorklet.addModule).not.toHaveBeenCalled();
  await drone.toggle();
  expect(voices().every((v) => v.stop.mock.calls.length === 1)).toBe(true);
  drone.dispose();
});

it("ignores late Tanpura starts when switching back to Ambient or stopping", async () => {
  const { drone, source, context, report } = setupDrone("ambient");
  await drone.toggle();
  const first = drone.setSound("tanpura");
  await drone.setSound("ambient");
  await first;
  expect(source.port.postMessage).not.toHaveBeenCalled();
  expect(report).toHaveBeenLastCalledWith("playing");
  const second = drone.setSound("tanpura");
  await drone.toggle();
  await second;
  expect(report).toHaveBeenLastCalledWith("idle");
  expect(source.port.postMessage).not.toHaveBeenCalled();
  await drone.toggle();
  expect(source.port.postMessage).toHaveBeenCalledOnce();
  expect(context.decodeAudioData).toHaveBeenCalledOnce();
  drone.dispose();
});
