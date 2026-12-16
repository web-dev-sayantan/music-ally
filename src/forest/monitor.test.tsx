import { createSignal, flush } from "solid-js";
import { createAgent } from "@ui-sdk/solid/agent";
import { render, cleanup } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { swar, westernNote } from "./pitch";
import { tonicHz } from "./drone";
import { Monitor, MonitorToggle } from "./Monitor";
import { createVoice } from "./voice";
import { createThread, quiet } from "./thread";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("exposes one named monitor toggle and forwards changes", () => {
  const agent = createAgent();
  const change = vi.fn();
  const view = render(() => <MonitorToggle pressed={false} change={change} />);
  expect(agent.snapshot().map((entry) => entry.label)).toContain("Pitch monitor");
  const mic = view.getByRole("button", { name: "Pitch monitor" });
  expect(mic).toHaveAttribute("aria-pressed", "false");
  mic.click();
  expect(change.mock.calls[0][0]).toBe(true);
});

function setup() {
  const track = Object.assign(new EventTarget(), { stop: vi.fn() });
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const node = { connect: vi.fn(), disconnect: vi.fn(), frequency: { value: 0 }, Q: { value: 0 } };
  const context = Object.assign(new EventTarget(), {
    state: "running",
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    resume: vi.fn(),
    createMediaStreamSource: () => node,
    createBiquadFilter: () => node,
  });
  const port = { close: vi.fn(), postMessage: vi.fn() };
  vi.stubGlobal(
    "AudioWorkletNode",
    class {
      port = port;
      disconnect = vi.fn();
    },
  );
  const report = vi.fn();
  const voice = createVoice(() => context as unknown as AudioContext, report, vi.fn());
  return { track, getUserMedia, voice, report, port, context };
}

it("releases a late microphone grant after cancellation", async () => {
  const { voice, track, report } = setup();
  const pending = voice.start();
  voice.stop();
  await pending;
  expect(track.stop).toHaveBeenCalledOnce();
  expect(report).toHaveBeenLastCalledWith("idle");
});
it("handles denial, retries and releases a disconnected input", async () => {
  const { voice, track, report, port, context, getUserMedia } = setup();
  getUserMedia.mockRejectedValueOnce(new DOMException("denied", "NotAllowedError"));
  await voice.start();
  expect(report).toHaveBeenLastCalledWith("denied");
  await voice.start();
  expect(report).toHaveBeenLastCalledWith("listening");
  expect(context.audioWorklet.addModule).toHaveBeenCalledOnce();
  track.dispatchEvent(new Event("ended"));
  expect(port.postMessage).toHaveBeenCalledWith("stop");
  expect(port.close).toHaveBeenCalledOnce();
  expect(track.stop).toHaveBeenCalledOnce();
  expect(report).toHaveBeenLastCalledWith("interrupted");
});
it("settles on a swar, clears silence and resets after retuning", () => {
  const read = vi.fn(),
    thread = createThread(read);
  for (let i = 0; i < 36; i++) thread.push({ time: i / 60, hz: 110 }, 220);
  expect(read).toHaveBeenLastCalledWith(expect.objectContaining({ base: -24, hint: "tuned" }));
  thread.push({ time: 0.9, hz: 0 }, 220);
  expect(read.mock.lastCall![0].note).toBe("");
  thread.reset();
  expect(read.mock.lastCall![0].base).toBe(-12);
});

it("centers a sustained note and keeps Sa fixed across both octaves", () => {
  const read = vi.fn();
  const thread = createThread(read);
  const sa = tonicHz("C");
  for (let i = 0; i < 40; i++) thread.push({ time: i / 60, hz: 330.1 }, sa);
  const reading = read.mock.lastCall![0];
  expect(reading).toMatchObject({ note: "Ga", base: -8, step: 4, hz: 330.1, hint: "tuned" });
  const view = render(() => (
    <Monitor sa={sa} reading={reading} starting={false} playing={false} canvas={() => {}} />
  ));
  const rows = view.container.querySelectorAll<HTMLElement>(".pitch-row");
  expect(rows).toHaveLength(25);
  expect([0, 12, 24].map((i) => [rows[i].textContent, rows[i].style.top])).toEqual([
    ["GạE3", "100%"],
    ["GaE4", "50%"],
    ["Ga′E5", "0%"],
  ]);
  expect(view.container.querySelector(".frequency")).toHaveTextContent("E4 · 330.1 Hz");
  expect(view.container.querySelector(".active")).toHaveTextContent("GaE4");
});

it("ignores brief excursions, follows sustained edges and keeps the frame through silence", () => {
  const read = vi.fn();
  const thread = createThread(read);
  let tick = 0;
  function sing(hz: number, frames: number) {
    for (let i = 0; i < frames; i++) thread.push({ time: tick++ / 60, hz }, 220);
    return read.mock.lastCall![0];
  }
  expect(sing(220, 40).base).toBe(-12);
  expect(sing(440, 12).base).toBe(-12);
  expect(sing(330, 40).base).toBe(-12);
  expect(sing(440, 26).base).toBeGreaterThan(-12);
  expect(sing(440, 24).base).toBe(0);
  expect(sing(0, 30)).toEqual({ ...quiet, base: 0 });
  expect(sing(220, 50).base).toBe(-12);
});

it("uses the selected tonic for altered swars and keeps the measured pitch", () => {
  const read = vi.fn();
  const thread = createThread(read);
  for (const [tonic, note] of [
    ["C", "re"],
    ["C♯", "Sa"],
  ]) {
    thread.reset();
    const sa = tonicHz(tonic);
    for (let i = 0; i < 40; i++) thread.push({ time: i / 60, hz: 282 }, sa);
    const reading = read.mock.lastCall![0];
    expect(reading).toMatchObject({ note, hint: "lower" });
    const view = render(() => (
      <Monitor sa={sa} reading={reading} starting={false} playing={false} canvas={() => {}} />
    ));
    expect(view.container.querySelector(".frequency")).toHaveTextContent("C♯4 · 282.0 Hz");
    expect(view.container.querySelector(".active")).toHaveTextContent(note + "C♯4");
    view.unmount();
  }
});

it("moves the guides with the trace and clears live details on silence", () => {
  const [reading, setReading] = createSignal(quiet);
  const thread = createThread(setReading);
  const view = render(() => (
    <Monitor sa={220} reading={reading()} starting={false} playing={false} canvas={() => {}} />
  ));
  for (let i = 0; i < 45; i++) {
    thread.push({ time: i / 60, hz: 440 }, 220);
    flush();
  }
  const rows = view.container.querySelectorAll(".pitch-row");
  expect(rows).toHaveLength(25);
  rows.forEach((row, step) => {
    expect(row.textContent).toBe(swar(step) + westernNote(220, step));
    expect(row.querySelector("bdi")?.textContent).toBe(swar(step));
  });
  expect(view.container.querySelector(".active")).toHaveStyle({ top: "50%" });
  expect(view.container.querySelector(".active")).toHaveTextContent("Sa′A4");
  thread.push({ time: 1, hz: 0 }, 220);
  flush();
  expect(view.container.querySelector(".frequency")).toBeNull();
  expect(view.container.querySelector(".active")).toBeNull();
  expect(view.getByText("Listening")).toBeVisible();
});

it("keeps the tuning color and caption in sync and clears them on silence", () => {
  const [reading, setReading] = createSignal(quiet);
  const thread = createThread(setReading);
  const view = render(() => (
    <Monitor sa={220} reading={reading()} starting={false} playing={false} canvas={() => {}} />
  ));
  let tick = 0;
  for (const [hz, tone, caption] of [
    [220, "tuned", "In tune"],
    [216, "higher", "↑ A little higher"],
    [224, "lower", "↓ A little lower"],
    [0, "", "Listening"],
  ] as const) {
    for (let i = 0; i < 24; i++) thread.push({ time: tick++ / 60, hz }, 220);
    flush();
    expect(view.container.querySelector(".reading")).toHaveAttribute("data-tuning", tone);
    expect(view.container.querySelector(".caption")).toHaveTextContent(caption);
    expect(!!view.container.querySelector(".listening svg")).toBe(hz === 0);
  }
});

it("skips unavailable canvas colors and stale resize callbacks", () => {
  const canvas = document.createElement("canvas");
  document.body.append(canvas);
  Object.defineProperties(canvas, { clientWidth: { value: 300 }, clientHeight: { value: 160 } });
  const addColorStop = vi.fn();
  const context = { setTransform: vi.fn(), createLinearGradient: () => ({ addColorStop }) };
  Object.defineProperty(canvas, "getContext", { value: () => context });
  let resize!: () => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  let color = "";
  vi.stubGlobal("getComputedStyle", () => ({ color }));
  const detach = createThread(vi.fn()).attach(canvas);
  expect(addColorStop).not.toHaveBeenCalled();
  color = "rgb(255, 225, 154)";
  resize();
  expect(addColorStop).toHaveBeenLastCalledWith(0.72, color);
  canvas.remove();
  resize();
  document.body.append(canvas);
  detach?.();
  resize();
  canvas.remove();
  expect(addColorStop).toHaveBeenCalledTimes(2);
});
