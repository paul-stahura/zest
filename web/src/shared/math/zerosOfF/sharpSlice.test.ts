import { harvestPointXyz } from "@/shared/math/zerosOfF/displayView";
import {
  float32Ulp,
  sharpDataY,
  sharpSliceApplies,
  sharpSliceDecision,
  sharpWindowsEqual,
  writeSharpHarvestPoint,
} from "@/shared/math/zerosOfF/sharpSlice";

describe("float32Ulp", () => {
  it("is 1/256 around index T 45001 and 1/4096 around 3951", () => {
    expect(float32Ulp(45001)).toBeCloseTo(1 / 256, 12);
    expect(float32Ulp(3951)).toBeCloseTo(1 / 4096, 12);
  });
});

describe("sharpSliceDecision", () => {
  it("stays off when a step is about one pixel, as at T 3951 fully zoomed", () => {
    const spanT = 0.13;
    const pixelHeight = 800;
    const decision = sharpSliceDecision(3951.3, spanT, pixelHeight, null);
    expect(decision.active).toBe(false);
  });

  it("turns on when a step is many pixels, as at T 45001 fully zoomed", () => {
    const spanT = 0.17;
    const pixelHeight = 800;
    const decision = sharpSliceDecision(45001.31, spanT, pixelHeight, null);
    expect(decision.active).toBe(true);
    if (!decision.active) return;
    expect(decision.rebuild).toBe(true);
    expect(decision.window.anchor).toBe(45001.31);
    expect(decision.window.tMin).toBeLessThan(45001.31 - spanT / 2);
    expect(decision.window.tMax).toBeGreaterThan(45001.31 + spanT / 2);
  });

  it("keeps the uploaded window while the view stays inside it", () => {
    const first = sharpSliceDecision(45001.31, 0.17, 800, null);
    if (!first.active) throw new Error("expected the close view");
    const nudged = sharpSliceDecision(45001.34, 0.17, 800, first.window);
    expect(nudged).toEqual({ active: true, window: first.window, rebuild: false });
  });

  it("picks a new anchor after the view leaves the slice", () => {
    const first = sharpSliceDecision(45001.31, 0.17, 800, null);
    if (!first.active) throw new Error("expected the close view");
    const left = sharpSliceDecision(first.window.tMin - 1, 0.17, 800, first.window);
    expect(left.active).toBe(true);
    if (!left.active) return;
    expect(left.rebuild).toBe(true);
    expect(left.window.anchor).toBe(first.window.tMin - 1);
  });

  it("turns off once the step is under a pixel, and not on the first pixel of slack", () => {
    const on = sharpSliceDecision(45001.31, 0.17, 800, null);
    if (!on.active) throw new Error("expected the close view");
    const still = sharpSliceDecision(45001.31, 2.5, 800, on.window);
    expect(still.active).toBe(true);
    const wide = sharpSliceDecision(45001.31, 20, 800, on.window);
    expect(wide.active).toBe(false);
  });
});

describe("sharpDataY", () => {
  it("subtracts the anchor in full precision so the float32 step is fine", () => {
    const T = 45001.316709;
    const anchor = 45001.3;
    const buf = new Float32Array(3);
    writeSharpHarvestPoint(buf, 0, -0.12869, T, anchor, "rangeFracT", "T");
    expect(buf[0]).toBeCloseTo(-0.12869, 5);
    expect(buf[1]).toBeCloseTo(T - anchor, 5);
    expect(Math.fround(T)).not.toBeCloseTo(T, 5);
    expect(sharpDataY(harvestPointXyz(-0.12869, T, "rangeFracT", "T").y, "T", null)).toBe(T);
  });

  it("leaves fractional T and an idle anchor unshifted", () => {
    expect(sharpDataY(0.25, "fracT", 45001)).toBe(0.25);
    expect(sharpDataY(45001.2, "T", null)).toBe(45001.2);
    expect(sharpSliceApplies("T", "rangeFracT")).toBe(true);
    expect(sharpSliceApplies("fracT", "rangeFracT")).toBe(false);
    expect(sharpSliceApplies("T", "fracT3d")).toBe(false);
  });
});

describe("sharpWindowsEqual", () => {
  it("matches the same anchor and span", () => {
    const window = { anchor: 1, tMin: 0, tMax: 2 };
    expect(sharpWindowsEqual(window, { ...window })).toBe(true);
    expect(sharpWindowsEqual(window, null)).toBe(false);
    expect(sharpWindowsEqual(null, null)).toBe(true);
  });
});
