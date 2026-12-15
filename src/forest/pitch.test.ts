import { expect, it } from "vite-plus/test";
import { PitchDetector, relativePitch, swar } from "./pitch";
import { tonicHz } from "./drone";
it.each([12000, 14700, 16000])("tracks low and high voices with overtones at %i Hz", (rate) => {
  const detector = new PitchDetector(rate);
  for (const hz of [70, 82.41, 110, 174.61, 235.6, 261.63, 440, 659.25, 880, 1046.5]) {
    const x = Float32Array.from({ length: detector.size }, (_, i) => {
      const t = (2 * Math.PI * hz * i) / rate;
      return 0.15 * Math.sin(t) + 0.32 * Math.sin(2 * t) + 0.08 * Math.sin(3 * t);
    });
    expect(Math.abs(100 * relativePitch(detector.detect(x), hz)), String(hz)).toBeLessThan(10);
  }
});
it("rejects silence, DC and aperiodic noise", () => {
  const detector = new PitchDetector(12000);
  let seed = 12;
  const x = Float32Array.from(
    { length: detector.size },
    () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5,
  );
  expect(detector.detect(x)).toBe(0);
  expect(detector.detect(x.fill(0.5))).toBe(0);
  expect(detector.detect(x.fill(0))).toBe(0);
});
it("keeps registers relative to the selected Sa", () => {
  expect(relativePitch(110, tonicHz("A"))).toBe(-12);
  expect(swar(-5)).toBe("Pạ");
  expect(swar(12)).toBe("Sa′");
  expect(swar(3)).toBe("ga");
});
