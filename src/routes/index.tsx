import { Link, Title } from "@solidjs/meta";
import { useShortcut } from "@ui-sdk/solid/shortcuts";
import { createEffect, For, createSignal, onSettled } from "solid-js";
import { forest } from "../forest/art";
import { createDrone, notes, tonicHz, type Sound, type DroneState } from "../forest/drone";
import type { Mode } from "../forest/ambient";
import { Monitor, MonitorToggle } from "../forest/Monitor";
import { createThread, quiet } from "../forest/thread";
import { createVoice, type VoiceState } from "../forest/voice";
import "../forest/forest.css";
import "../forest/monitor.css";

const sparkles = [
  [7, 16],
  [18, 8],
  [34, 14],
  [48, 23],
  [58, 9],
  [78, 15],
  [88, 29],
  [96, 20],
  [53, 39],
  [11, 42],
  [39, 33],
  [62, 31],
  [28, 5],
  [83, 38],
  [4, 29],
  [67, 18],
];
const spaceControl =
  'button, a[href], select, summary, input:not([type="range"]), [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="link"], [role="tab"], [role="menuitem"], [role="option"]';

export default function Home() {
  const [dark, setDark] = createSignal(false);
  const [portrait, setPortrait] = createSignal(false);
  const [state, setState] = createSignal<DroneState>("idle");
  const [sound, setSound] = createSignal<Sound>("ambient");
  const [mode, setMode] = createSignal<Mode>("major");
  const ambient = () => sound() === "ambient";
  const [tonic, setTonic] = createSignal("C");
  const active = () => state() !== "idle" && state() !== "error";
  const drone = createDrone(setState);
  const [mic, setMic] = createSignal<VoiceState>("idle");
  const monitoring = () => mic() === "starting" || mic() === "listening";
  const monitorOnly = () => monitoring() && state() !== "playing";
  const [reading, setReading] = createSignal(quiet);
  const thread = createThread(setReading);
  let canvas!: HTMLCanvasElement;
  let sa = tonicHz("C");
  const voice = createVoice(
    drone.getContext,
    (state) => {
      setMic(state);
      if (state !== "listening") thread.reset();
    },
    (frame) => thread.push(frame, sa),
  );
  createEffect(
    () => [monitoring(), dark()] as const,
    ([on]) => (on ? thread.attach(canvas) : undefined),
  );
  const [tempo, setTempo] = createSignal(100);
  const [volume, setVolume] = createSignal(100);
  let practice!: HTMLDivElement;
  // Changing CSS durations mid-cycle jumps the strings to a different phase.
  createEffect(
    () => (state() === "playing" ? (ambient() ? 32 : tempo()) : undefined),
    (speed) => {
      if (speed === undefined) return;
      const frame = requestAnimationFrame(() => {
        for (const animation of practice.getAnimations({ subtree: true })) {
          animation.updatePlaybackRate(speed / 100);
        }
      });
      return () => cancelAnimationFrame(frame);
    },
  );
  const status = () =>
    ({
      idle: "",
      starting: "Starting…",
      playing: ambient() ? `Playing ${tonic()} ${mode()} ambient pad` : `Playing Sa · ${tonic()}`,
      paused: "Audio paused",
      error: "Couldn’t play audio",
    })[state()];
  let landscape!: HTMLDivElement;
  createEffect(
    () => forest(portrait()),
    (markup) => {
      const svg = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
      landscape.replaceChildren(svg);
    },
  );
  const toggleMonitoring = (on: boolean) => {
    if (on) void voice.start();
    else voice.stop();
  };
  let pointerTarget: Element | null = null;
  useShortcut(
    "space",
    (event) => {
      if (event.repeat) return;
      void drone.toggle();
    },
    {
      // Prevent scrolling and stray activation on pointer-focused buttons while held.
      repeat: true,
      description: "Play or stop",
      when: () => {
        const active = document.activeElement;
        if (!(active instanceof Element) || active === pointerTarget) return true;
        return !active.matches(spaceControl);
      },
    },
  );
  useShortcut("alt+m", () => toggleMonitoring(!monitoring()), {
    description: "Toggle pitch monitor",
  });
  onSettled(() => {
    const theme = matchMedia("(prefers-color-scheme: dark)");
    const layout = matchMedia("(max-aspect-ratio: 4/5)");
    const resize = () => setPortrait(layout.matches);
    resize();
    setDark(theme.matches);
    layout.addEventListener("change", resize);
    const onPointerDown = (event: PointerEvent) => {
      pointerTarget = event.target instanceof Element ? event.target.closest(spaceControl) : null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") pointerTarget = null;
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    const stop = () => voice.stop();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      pointerTarget = null;
      voice.stop();
      layout.removeEventListener("change", resize);
      drone.dispose();
    };
  });
  return (
    <main class={["forest", { night: dark(), monitoring: monitoring() }]}>
      <Title>Riyaz Studio</Title>
      <Link rel="author" href="/tanpura-credits.txt" title="Tanpura recording credits" />
      <div class="landscape" aria-hidden="true">
        <div class="stars">
          <For each={sparkles}>
            {([x, y], index) => (
              <span
                style={{
                  left: x + "%",
                  top: y + "%",
                  "animation-delay": -index() * 1.73 + "s",
                  "animation-duration": 4 + (index() % 4) + "s",
                }}
              />
            )}
          </For>
        </div>
        <div class="orb">
          <div class="disc">
            <div class="moon-surface" />
          </div>
        </div>
        <div class="ridges" ref={landscape} />
      </div>
      <header>
        <strong>✺ Riyaz Studio</strong>
        <button
          class="mode"
          aria-label={dark() ? "Use light mode" : "Use dark mode"}
          onClick={() => setDark((v) => !v)}
        >
          <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
            <g class="moon-icon">
              <path d="M21 3A13 13 0 1 0 29 21 A13 13 0 0 1 21 3Z" />
              <path d="m24 5 1.3 4.7L30 11l-4.7 1.3L24 17l-1.3-4.7L18 11l4.7-1.3Z" />
            </g>
            <g class="sun-icon">
              <circle cx="16" cy="16" r="8" />
              <path d="M16 0l2.4 5.6h-4.8ZM32 16l-5.6 2.4v-4.8ZM16 32l-2.4-5.6h4.8ZM0 16l5.6-2.4v4.8ZM4.7 4.7l5.8 2.2-3.6 3.6ZM27.3 4.7l-2.2 5.8-3.6-3.6ZM27.3 27.3l-5.8-2.2 3.6-3.6ZM4.7 27.3l2.2-5.8 3.6 3.6Z" />
            </g>
          </svg>
        </button>
      </header>
      <h1>
        Just <i>sing.</i>
      </h1>
      <div class={["practice", { live: state() === "playing", ambient: ambient() }]} ref={practice}>
        <span
          role="status"
          class={state() === "playing" || state() === "idle" ? "sr-only" : "drone-status"}
        >
          {status()}
        </span>
        <div class="transport">
          <button
            class="play"
            aria-label={`${active() ? "Stop" : "Play"} ${ambient() ? "ambient pad" : "tanpura"}`}
            aria-keyshortcuts="Space"
            onClick={() => void drone.toggle()}
          >
            <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
              <path
                d={active() ? "M5 5H27V27H5Z" : "M7 3Q7 1 10 3L29 15Q31 16 29 17L10 29Q7 31 7 29Z"}
              />
            </svg>
          </button>
          <MonitorToggle pressed={monitoring()} keyshortcuts="Alt+M" change={toggleMonitoring} />
        </div>
        <div class={["instrument", { compact: monitorOnly() }]}>
          <div class="strings" role="group" aria-label="Sa tonic">
            <For each={notes}>
              {(note, i) => (
                <button
                  class="string"
                  aria-pressed={tonic() === note ? "true" : "false"}
                  aria-label={note + (i() < 7 ? "3" : "4")}
                  style={{
                    "--length": 0.22 + 0.47 * Math.sin((Math.PI * i()) / 11),
                    "--delay": -i() * 0.19 + "s",
                  }}
                  onClick={() => {
                    if (note === tonic()) return;
                    sa = tonicHz(note);
                    thread.reset();
                    setTonic(note);
                    drone.tune(note);
                  }}
                >
                  <span>{note}</span>
                </button>
              )}
            </For>
          </div>
        </div>
        <div class="levels" hidden={monitorOnly()}>
          <div class="sound-controls">
            <button
              class="swap sound"
              aria-label={ambient() ? "Ambient, switch to Tanpura" : "Tanpura, switch to Ambient"}
              onClick={() => {
                const next = ambient() ? "tanpura" : "ambient";
                setSound(next);
                void drone.setSound(next);
              }}
            >
              <span>{ambient() ? "Ambient" : "Tanpura"}</span>
              <SwapIcon />
            </button>
            <button
              class="swap chord"
              aria-label={`${tonic()} ${mode()}, switch to ${mode() === "major" ? "minor" : "major"}`}
              onClick={() => {
                const next = mode() === "major" ? "minor" : "major";
                setMode(next);
                drone.setMode(next);
              }}
            >
              <span>{tonic() + " " + mode()}</span>
              <SwapIcon />
            </button>
          </div>
          <div class="sound-setting">
            <label>
              Tempo <span>{(tempo() / 100).toFixed(2) + "×"}</span>
              <input
                type="range"
                aria-label="Tempo"
                min="65"
                max="135"
                step="1"
                value={tempo()}
                aria-valuetext={Math.round(tempo()) + " percent"}
                style={{ "--fill": ((tempo() - 65) / 70) * 100 + "%" }}
                onInput={(e) => {
                  const value = e.currentTarget.valueAsNumber;
                  setTempo(value);
                  drone.setTempo(value);
                }}
              />
            </label>
          </div>
          <label>
            Volume <span>{Math.round(volume()) + "%"}</span>
            <input
              type="range"
              aria-label="Volume"
              min="0"
              max="100"
              step="1"
              value={volume()}
              aria-valuetext={Math.round(volume()) + " percent"}
              style={{ "--fill": volume() + "%" }}
              onInput={(e) => {
                const value = e.currentTarget.valueAsNumber;
                setVolume(value);
                drone.setVolume(value);
              }}
            />
          </label>
        </div>
      </div>
      <div class="monitor-layer">
        <Monitor
          sa={tonicHz(tonic())}
          canvas={(el) => {
            canvas = el;
          }}
          reading={reading()}
          starting={mic() === "starting"}
          playing={state() === "playing"}
        />
      </div>
      <div class="mic-error" role="status">
        {mic() === "denied"
          ? "Allow microphone access in site settings, then try again."
          : mic() === "unavailable"
            ? "Microphone unavailable. Check your input and use HTTPS."
            : mic() === "interrupted"
              ? "Microphone disconnected. Tap Monitor to retry."
              : ""}
      </div>
    </main>
  );
}

function SwapIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M2 6h13l-3-3M16 12H3l3 3" />
    </svg>
  );
}
