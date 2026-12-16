import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createAgent } from "@ui-sdk/solid/agent";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vite-plus/test";
import Home from "./index";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubBrowserAudio() {
  const connect = (target: AudioNode) => target;
  const oscillator = () => ({
    frequency: { value: 0 },
    detune: { value: 0 },
    setPeriodicWave: vi.fn(),
    connect,
    start: vi.fn(),
    stop: vi.fn(),
  });
  const node = { connect: vi.fn(), disconnect: vi.fn() };
  const track = Object.assign(new EventTarget(), { stop: vi.fn(), readyState: "live" });
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  const port = { close: vi.fn(), postMessage: vi.fn(), onmessage: null };
  vi.stubGlobal(
    "AudioWorkletNode",
    class {
      port = port;
      disconnect = vi.fn();
      onprocessorerror = null;
    },
  );
  const context = Object.assign(new EventTarget(), {
    sampleRate: 100,
    currentTime: 1,
    state: "running",
    onstatechange: () => {},
    close: vi.fn(),
    resume: vi.fn().mockResolvedValue(undefined),
    audioWorklet: { addModule: vi.fn().mockResolvedValue(undefined) },
    createMediaStreamSource: () => node,
    createBuffer: () => ({ getChannelData: () => new Float32Array(500) }),
    createOscillator: vi.fn(oscillator),
    createStereoPanner: () => ({ pan: { value: 0 }, connect }),
    createPeriodicWave: vi.fn(),
    createConvolver: vi.fn(() => ({ connect })),
    createDelay: () => ({ delayTime: { value: 0 }, connect: vi.fn() }),
    createBiquadFilter: () => ({
      type: "lowpass",
      frequency: {
        value: 0,
        setTargetAtTime: vi.fn(),
        setValueAtTime: vi.fn(),
        cancelScheduledValues: vi.fn(),
      },
      gain: { value: 0 },
      Q: { value: 0 },
      connect,
      disconnect: vi.fn(),
    }),
    createGain: vi.fn(() => ({
      gain: { value: 0, setTargetAtTime: vi.fn() },
      connect,
      disconnect: vi.fn(),
    })),
  });
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        return context;
      }
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  return { context, getUserMedia, track };
}

function renderHome() {
  const audio = stubBrowserAudio();
  const view = render(() => <Home />);
  flush();
  return { ...view, ...audio };
}

async function pressKey(target: EventTarget, init: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
  return event;
}

function pressSpace(target: EventTarget = document.body, init: KeyboardEventInit = {}) {
  return pressKey(target, { key: " ", code: "Space", ...init });
}

it("starts and stops playback with Space, ignoring repeats and modifiers", async () => {
  const view = renderHome();
  const play = view.getByRole("button", { name: "Play ambient pad" });
  expect(play).toHaveAttribute("aria-keyshortcuts", "Space");

  const start = await pressSpace();
  expect(start.defaultPrevented).toBe(true);
  expect(play).toHaveAttribute("aria-label", "Stop ambient pad");

  const held = await pressSpace(document.body, { repeat: true });
  expect(held.defaultPrevented).toBe(true);
  expect(play).toHaveAttribute("aria-label", "Stop ambient pad");

  for (const mod of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }, { shiftKey: true }]) {
    const ignored = await pressSpace(document.body, mod);
    expect(ignored.defaultPrevented).toBe(false);
    expect(play).toHaveAttribute("aria-label", "Stop ambient pad");
  }

  const stop = await pressSpace();
  expect(stop.defaultPrevented).toBe(true);
  expect(play).toHaveAttribute("aria-label", "Play ambient pad");
});

it("toggles playback with Space from sliders and pointer-clicked controls, but leaves keyboard-focused buttons alone", async () => {
  const agent = createAgent();
  const view = renderHome();
  expect(agent.snapshot().map((entry) => entry.label)).toContain("Pitch monitor");

  const play = view.getByRole("button", { name: "Play ambient pad" });
  const volume = view.getByRole("slider", { name: "Volume" });
  const mic = view.getByRole("button", { name: "Pitch monitor" });
  const tonicA = view.getByRole("button", { name: "A3" });

  volume.focus();
  await pressSpace(volume);
  expect(play).toHaveAttribute("aria-label", "Stop ambient pad");

  // Pointer click on a button child focuses the button in Chromium/Firefox; Space should still toggle playback.
  fireEvent.pointerDown(mic.querySelector("span")!);
  mic.focus();
  const afterPointerClick = await pressSpace(mic);
  expect(afterPointerClick.defaultPrevented).toBe(true);
  expect(play).toHaveAttribute("aria-label", "Play ambient pad");
  expect(mic).toHaveAttribute("aria-pressed", "false");

  // Keyboard Tab navigation keeps native Space activation on other buttons.
  fireEvent.keyDown(window, { key: "Tab" });
  tonicA.focus();
  const onKeyboardButton = await pressSpace(tonicA);
  expect(onKeyboardButton.defaultPrevented).toBe(false);
  expect(play).toHaveAttribute("aria-label", "Play ambient pad");
});

it("keeps Sa selectable without the strings while monitoring alone", async () => {
  const view = renderHome();
  const picker = view.getByRole("group", { name: "Sa tonic" });
  const instrument = picker.parentElement;
  const toggleMonitor = () => pressKey(document.body, { key: "m", code: "KeyM", altKey: true });

  await toggleMonitor();
  expect(picker).toBeVisible();
  expect(instrument).toHaveClass("compact");
  const original = view.getByRole("button", { name: "C4" });
  const next = view.getByRole("button", { name: "A3" });
  expect(original).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(next);
  flush();
  expect(original).toHaveAttribute("aria-pressed", "false");
  expect(next).toHaveAttribute("aria-pressed", "true");

  await pressSpace();
  expect(instrument).not.toHaveClass("compact");
  expect(next).toHaveAttribute("aria-pressed", "true");
  await pressSpace();
  expect(instrument).toHaveClass("compact");
  await toggleMonitor();
  expect(instrument).not.toHaveClass("compact");
  expect(next).toHaveAttribute("aria-pressed", "true");
});

it("hides sound controls only while monitoring without playback", async () => {
  const view = renderHome();
  const controls = [
    view.getByRole("button", { name: "Ambient, switch to Tanpura" }),
    view.getByRole("button", { name: /switch to (major|minor)/ }),
    view.getByRole("slider", { name: "Volume" }),
  ];
  const toggleMonitor = () => pressKey(document.body, { key: "m", code: "KeyM", altKey: true });

  for (const control of controls) expect(control).toBeVisible();
  await pressSpace();
  for (const control of controls) expect(control).toBeVisible();
  await toggleMonitor();
  for (const control of controls) expect(control).toBeVisible();
  await pressSpace();
  for (const control of controls) expect(control).not.toBeVisible();
  await pressSpace();
  for (const control of controls) expect(control).toBeVisible();
  await pressSpace();
  await toggleMonitor();
  for (const control of controls) expect(control).toBeVisible();
});

it("hides Tanpura tempo while monitoring alone and restores it when monitoring stops", async () => {
  const view = renderHome();
  fireEvent.click(view.getByRole("button", { name: "Ambient, switch to Tanpura" }));
  flush();
  const tempo = view.getByRole("slider", { name: "Tempo" });
  const mic = view.getByRole("button", { name: "Pitch monitor" });
  expect(tempo).toBeVisible();
  fireEvent.click(mic);
  flush();
  expect(tempo).not.toBeVisible();
  fireEvent.click(mic);
  flush();
  expect(tempo).toBeVisible();
});

it("toggles pitch monitoring with Option+M / Alt+M", async () => {
  const view = renderHome();
  const mic = view.getByRole("button", { name: "Pitch monitor" });
  expect(mic).toHaveAttribute("aria-keyshortcuts", "Alt+M");
  expect(mic).toHaveAttribute("aria-pressed", "false");

  const start = await pressKey(document.body, { key: "m", code: "KeyM", altKey: true });
  expect(start.defaultPrevented).toBe(true);
  expect(view.getUserMedia).toHaveBeenCalledOnce();
  expect(mic).toHaveAttribute("aria-pressed", "true");

  const repeat = await pressKey(document.body, {
    key: "m",
    code: "KeyM",
    altKey: true,
    repeat: true,
  });
  expect(repeat.defaultPrevented).toBe(false);
  expect(mic).toHaveAttribute("aria-pressed", "true");

  const shifted = await pressKey(document.body, {
    key: "M",
    code: "KeyM",
    altKey: true,
    shiftKey: true,
  });
  expect(shifted.defaultPrevented).toBe(false);
  expect(mic).toHaveAttribute("aria-pressed", "true");

  // macOS Option+M reports key "µ" with code "KeyM"; works even from a focused button.
  mic.focus();
  const stop = await pressKey(mic, { key: "µ", code: "KeyM", altKey: true });
  expect(stop.defaultPrevented).toBe(true);
  expect(view.track.stop).toHaveBeenCalledOnce();
  expect(mic).toHaveAttribute("aria-pressed", "false");
});

it("unregisters shortcuts when unmounted", async () => {
  renderHome();
  cleanup();
  flush();
  expect((await pressSpace()).defaultPrevented).toBe(false);
  expect(
    (await pressKey(document.body, { key: "m", code: "KeyM", altKey: true })).defaultPrevented,
  ).toBe(false);
});
