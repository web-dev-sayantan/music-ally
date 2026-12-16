import { Toggle } from "@ui-sdk/solid/toggle";
import { For } from "solid-js";
import { swar } from "./pitch";
import { guideSteps, span, type Reading } from "./thread";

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

export function Monitor(props: {
  reading: Reading;
  canvas: (el: HTMLCanvasElement) => void;
  starting: boolean;
  playing: boolean;
}) {
  return (
    <div>
      <div class="plot" aria-hidden="true">
        <div>
          <For each={guideSteps}>
            {(step) => (
              <div
                class={[
                  "pitch-row",
                  {
                    anchor: step % 12 === 0 || step % 12 === 7,
                    offset: step % 12 === 4 || step % 12 === 11,
                    center: step === 12,
                    active: props.reading.step === props.reading.base + step,
                  },
                ]}
                style={{ top: ((span - step) / span) * 100 + "%" }}
              >
                <span>{swar(props.reading.base + step)}</span>
              </div>
            )}
          </For>
        </div>
        <canvas ref={props.canvas} />
        <div class="axis">
          <span>4 sec ago</span>
          <span>Now</span>
        </div>
      </div>
      <div class="reading">
        <div class="swar">{props.reading.note}</div>
        <div class="caption">
          {props.starting
            ? "Allow microphone access"
            : props.reading.note
              ? props.reading.hint
              : "Listening…"}
        </div>
        <span class="sr-only" aria-live="polite">
          {props.reading.hint ? props.reading.note : ""}
        </span>
      </div>
      {
        props.playing && <div class="mic-tip">
          Use headphones for better monitoring.
        </div>
      }

    </div>
  );
}
