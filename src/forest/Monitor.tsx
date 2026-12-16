import { Toggle } from "@ui-sdk/solid/toggle";
import { createMemo, For } from "solid-js";
import { swar, westernNote } from "./pitch";
import { span, type Reading } from "./thread";

export function MonitorToggle(props: {
  pressed: boolean;
  change: (value: boolean) => void;
  keyshortcuts?: string;
}) {
  return (
    <Toggle
      class="mic"
      aria-label="Pitch monitor"
      aria-keyshortcuts={props.keyshortcuts}
      pressed={props.pressed}
      data-agent-confirm="Changes microphone access"
      onPressedChange={props.change}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <rect x="11" y="3" width="10" height="17" rx="5" />
        <path d="M6 14a10 10 0 0 0 20 0M16 24v5M11 29h10" />
      </svg>
      <span>Monitor</span>
    </Toggle>
  );
}

const tuningHints = {
  "": "",
  tuned: "In tune",
  higher: "↑ A little higher",
  lower: "↓ A little lower",
};

export function Monitor(props: {
  reading: Reading;
  sa: number;
  canvas: (el: HTMLCanvasElement) => void;
  starting: boolean;
  playing: boolean;
}) {
  const note = () => (props.reading.note ? westernNote(props.sa, props.reading.step) : "");
  const guides = createMemo<number[]>((previous) => {
    const first = Math.ceil(props.reading.base);
    const last = Math.floor(props.reading.base + span);
    if (previous?.[0] === first && previous.at(-1) === last) return previous;
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  });
  const degree = (step: number) => ((step % 12) + 12) % 12;
  return (
    <div>
      <div class="plot" aria-hidden="true">
        <div>
          <For each={guides()}>
            {(step) => (
              <div
                class={[
                  "pitch-row",
                  {
                    anchor: [0, 7].includes(degree(step)),
                    altered: [1, 3, 6, 8, 10].includes(degree(step)),
                    closePair: [4, 11].includes(degree(step)),
                    center: step === 0,
                    active: props.reading.step === step,
                    adjacent: Math.abs(props.reading.step - step) === 1,
                  },
                ]}
                style={{ top: ((span + props.reading.base - step) / span) * 100 + "%" }}
              >
                <span>
                  <bdi>{swar(step)}</bdi>
                  <small>{westernNote(props.sa, step)}</small>
                </span>
              </div>
            )}
          </For>
        </div>
        <canvas ref={props.canvas} />
      </div>
      <div class="reading" data-tuning={props.reading.hint}>
        <div class="swar">{props.reading.note}</div>
        <div>
          {props.reading.note && (
            <div class="frequency">
              <strong>{note()}</strong> · {props.reading.hz.toFixed(1)} Hz
            </div>
          )}
          <div class="caption">
            {props.starting ? (
              "Allow microphone access"
            ) : props.reading.note ? (
              tuningHints[props.reading.hint]
            ) : (
              <span class="listening">
                <svg viewBox="0 0 64 40" fill="none" aria-hidden="true">
                  <g stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                    <path d="M14 5a23 23 0 0 0 0 30M50 5a23 23 0 0 1 0 30" />
                    <path d="M22 11a14 14 0 0 0 0 18M42 11a14 14 0 0 1 0 18" />
                  </g>
                  <circle cx="32" cy="20" r="4" fill="currentColor" />
                </svg>
                Listening
              </span>
            )}
          </div>
        </div>
        <span class="sr-only" aria-live="polite">
          {props.reading.hint ? props.reading.note + " " + note() : ""}
        </span>
      </div>
      {props.playing && <div class="mic-tip">Use headphones for better monitoring.</div>}
    </div>
  );
}
