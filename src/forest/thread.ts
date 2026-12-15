import { relativePitch, swar } from "./pitch";
import type { Frame } from "./voice";

export const span = 24;
const initialBase = -12;
export const guideSteps = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
export type Reading = { note: string; hint: string; base: number; step: number };
export const quiet: Reading = { note: "", hint: "", base: initialBase, step: NaN };

export function createThread(read: (value: Reading) => void) {
  const times = new Float64Array(256),
    pitches = new Float32Array(256);
  let end = 0,
    base = initialBase,
    lastRead = -Infinity,
    lastVoiced = -Infinity;
  let pending = 0,
    candidate = NaN,
    since = 0;
  let displayed = quiet;
  function update(value: Reading) {
    if (
      displayed.note === value.note &&
      displayed.hint === value.hint &&
      displayed.base === value.base
    )
      return;
    displayed = value;
    read(value);
  }
  let paint: (() => void) | undefined;
  function schedule() {
    if (!pending && paint)
      pending = requestAnimationFrame(() => {
        pending = 0;
        paint?.();
      });
  }
  function reset() {
    end = 0;
    base = initialBase;
    lastRead = lastVoiced = -Infinity;
    candidate = NaN;
    update(quiet);
    schedule();
  }
  function push({ time, hz }: Frame, sa: number) {
    if (!hz && time - lastVoiced > 4.1) return;
    const value = hz ? relativePitch(hz, sa) : NaN;
    const index = end++ % 256;
    times[index] = time;
    pitches[index] = value;
    if (hz) {
      lastVoiced = time;
      const step = Math.round(value);
      if (step !== candidate) {
        candidate = step;
        since = time;
      }
      // Keep the shared octave in view when a singer crosses an outer Sa.
      if (value < base - 0.75) base = 12 * Math.floor(value / 12);
      else if (value > base + span + 0.75) base = 12 * Math.ceil(value / 12) - span;
      if (time - lastRead >= 0.1 || base !== displayed.base) {
        lastRead = time;
        const cents = (value - step) * 100;
        const hint =
          time - since < 0.12
            ? ""
            : Math.abs(cents) <= 20
              ? "In tune"
              : cents < 0
                ? "↑ A little higher"
                : "↓ A little lower";
        update({ note: swar(step), hint, base, step });
      }
    } else {
      candidate = NaN;
      if (time - lastVoiced > 0.18 && lastRead !== -Infinity) {
        update({ ...quiet, base });
        lastRead = -Infinity;
      }
    }
    schedule();
  }
  function attach(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      gradient: CanvasGradient,
      ink = "";
    function resize() {
      const ratio = Math.min(devicePixelRatio, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      ink = getComputedStyle(canvas).color;
      gradient = ctx!.createLinearGradient(0, 0, w, 0);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(0.72, ink);
      schedule();
    }
    paint = () => {
      ctx.clearRect(0, 0, w, h);
      if (!end) return;
      const now = times[(end - 1) % 256];
      let prev = Infinity,
        y = NaN;
      ctx.beginPath();
      for (let j = end - 1; j >= Math.max(0, end - 256); j--) {
        const index = j % 256,
          t = times[index];
        if (now - t > 4) break;
        const x = w - 10 - ((now - t) * (w - 10)) / 4;
        // The canvas extends 10% beyond each edge of the guide grid.
        const pos = (h * (1.1 - (pitches[index] - base) / span)) / 1.2;
        if (j === end - 1) y = pos;
        if (!Number.isFinite(pos)) {
          prev = Infinity;
          continue;
        }
        if (reduced.matches) break;
        if (prev - t < 0.05) ctx.lineTo(x, pos);
        else ctx.moveTo(x, pos);
        prev = t;
      }
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = "round";
      ctx.stroke();
      if (Number.isFinite(y)) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(w - 10, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(w - 10, y, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(pending);
      pending = 0;
      paint = undefined;
    };
  }
  return { push, reset, attach };
}
