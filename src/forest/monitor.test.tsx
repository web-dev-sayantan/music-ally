import { createAgent } from "@ui-sdk/solid/agent";
import { render, cleanup } from "@solidjs/testing-library";
import { afterEach, expect, it, vi } from "vite-plus/test";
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
  for (let i = 0; i < 20; i++) thread.push({ time: i / 60, hz: 110 }, 220);
  expect(read).toHaveBeenLastCalledWith(expect.objectContaining({ base: -12, hint: "In tune" }));
  thread.push({ time: 0.6, hz: 0 }, 220);
  expect(read.mock.lastCall![0].note).toBe("");
  thread.reset();
  expect(read.mock.lastCall![0].base).toBe(-12);
});

it("shows lower, middle and upper Sa together", () => {
  const view = render(() => (
    <Monitor reading={quiet} starting={false} playing={false} canvas={() => {}} />
  ));
  const rows = view.container.querySelectorAll<HTMLElement>(".pitch-row");
  expect(rows).toHaveLength(15);
  expect([0, 7, 14].map((i) => [rows[i].textContent, rows[i].style.top])).toEqual([
    ["Sạ", "100%"],
    ["Sa", "50%"],
    ["Sa′", "0%"],
  ]);
});
it("keeps two octaves stable through Sa and shifts only beyond the outer notes", () => {
  const read = vi.fn(),
    thread = createThread(read);
  for (const [i, hz] of [110, 220, 440, 450, 494, 440, 220, 196].entries()) {
    thread.push({ time: i * 0.2, hz }, 220);
    expect(read.mock.lastCall![0].base).toBe(i >= 4 && i < 7 ? 0 : -12);
  }
});
