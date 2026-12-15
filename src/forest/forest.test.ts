import { afterEach, expect, it, vi } from "vite-plus/test";
import { forest } from "./art";
import { createDrone, notes } from "./drone";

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

function setupDrone() {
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
  const context = {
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
    createGain: vi.fn(() => ({ gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn() })),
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
  return { drone: createDrone(report), source, context, report, filters };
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
