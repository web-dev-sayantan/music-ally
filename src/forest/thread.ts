import { relativePitch, swar } from "./pitch";
import type { Frame } from "./voice";

export const span = 24;
const initialBase = -12;
export type Reading = {
  note: string;
  hz: number;
  hint: "" | "tuned" | "higher" | "lower";
  base: number;
  step: number;
};
export const quiet: Reading = { note: "", hz: 0, hint: "", base: initialBase, step: NaN };

export function createThread(read: (value: Reading) => void) {
  const times = new Float64Array(256),
    pitches = new Float32Array(256);
  let end = 0,
    base = initialBase,
    lastRead = -Infinity,
    lastVoiced = -Infinity;
  let framed = false,
    edge = 0,
    edgeSince = 0,
    target = initialBase,
    from = initialBase,
    movedAt = 0;
  let reduced: MediaQueryList | undefined;
  let pending = 0,
    candidate = NaN,
    since = 0;
  let displayed = quiet;
  function update(value: Reading) {
    if (
      displayed.note === value.note &&
      displayed.hz === value.hz &&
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
    base = target = from = initialBase;
    framed = false;
    edge = 0;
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
      // A glide can cross several notes while staying near the same edge.
      const side = value < target + 3 ? -1 : value > target + span - 3 ? 1 : 0;
      if (edge !== side) {
        edge = side;
        edgeSince = time;
      }
      if ((!framed && time - since >= 0.18) || (edge && time - edgeSince >= 0.3)) {
        from = base;
        target = step - span / 2;
        movedAt = time;
        framed = true;
        edge = 0;
      }
    } else {
      candidate = NaN;
      edge = 0;
    }
    if (base !== target) {
      const t = reduced?.matches ? 1 : Math.min(1, (time - movedAt) / 0.32);
      base = t === 1 ? target : from + (target - from) * t * t * (3 - 2 * t);
    }
    if (hz) {
      const step = candidate;
      if (time - lastRead >= 0.1) {
        lastRead = time;
        const cents = (value - step) * 100;
        const hint =
          time - since < 0.12
            ? ""
            : Math.abs(cents) <= 20
              ? "tuned"
              : cents < 0
                ? "higher"
                : "lower";
        update({ note: swar(step), hz: Math.round(hz * 10) / 10, hint, base, step });
      }
    } else {
      if (time - lastVoiced > 0.18 && lastRead !== -Infinity) {
        update({ ...quiet, base });
        lastRead = -Infinity;
      }
    }
    if (base !== displayed.base) update({ ...displayed, base });
    schedule();
  }
  function attach(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      gradient: CanvasGradient,
      ink = "";
    let disposed = false;
    function resize() {
      if (disposed || !canvas.isConnected) return;
      const color = getComputedStyle(canvas).color;
      if (!color || !canvas.clientWidth || !canvas.clientHeight) return;
      const ratio = Math.min(devicePixelRatio, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      ink = color;
      gradient = ctx!.createLinearGradient(0, 0, w, 0);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(0.72, ink);
      schedule();
    }
    paint = () => {
      if (!ink || !canvas.isConnected) return;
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
        if (reduced?.matches) break;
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
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(pending);
      pending = 0;
      paint = undefined;
    };
  }
  return { push, reset, attach };
}
