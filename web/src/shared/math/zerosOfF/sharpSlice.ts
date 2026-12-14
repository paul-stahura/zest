import type { ZerosDisplayView } from "@/features/zeros-of-f/types";
import { harvestPointXyz } from "@/shared/math/zerosOfF/displayView";

/**
 * Close-up window whose dots are stored as index T minus {@link SharpWindow.anchor}.
 * The camera and the fit group shift by the same anchor, so the GPU never adds
 * the large T back in 32-bit floats. Wide zooms leave this unset and keep the
 * absolute buffers.
 */
export type SharpWindow = {
  anchor: number;
  tMin: number;
  tMax: number;
};

export type SharpSliceDecision =
  | { active: false }
  | { active: true; window: SharpWindow; rebuild: boolean };

/** Step taller than this many pixels before the close view takes over. */
const BAND_PIXELS_ON = 2;
/** Stay in the close view until the step shrinks below this, so the handoff does not flicker. */
const BAND_PIXELS_OFF = 1;
/**
 * Slice half-width in units of the visible half-span. The buffer is recopied
 * only after the view leaves this padding, not on every drag.
 */
const MARGIN_HALF_SPANS = 4;

/**
 * Spacing of 32-bit floats around `value`. At index T ≈ 45001 this is 1/256,
 * which is why a fully zoomed cloud there sits on horizontal bands.
 */
export function float32Ulp(value: number): number {
  const abs = Math.abs(value);
  if (!Number.isFinite(abs) || abs < 2 ** -126) return 2 ** -149;
  const exponent = Math.floor(Math.log2(abs));
  return 2 ** (exponent - 23);
}

/**
 * The flat index-T plane. Fractional T and the orbit view keep absolute
 * coordinates: {T} is already small, and a pitched camera no longer treats
 * data T as world Y.
 */
export function sharpSliceApplies(
  yAxisMode: "T" | "fracT",
  displayView: ZerosDisplayView,
): boolean {
  return yAxisMode === "T" && displayView !== "fracT3d";
}

/**
 * Turn the close view on when one 32-bit step of T is taller than a couple of
 * pixels. `previous` is the window already uploaded; while the visible span
 * stays inside it, `rebuild` is false and the anchor does not move.
 */
export function sharpSliceDecision(
  tCenter: number,
  spanT: number,
  pixelHeight: number,
  previous: SharpWindow | null,
): SharpSliceDecision {
  if (!Number.isFinite(tCenter) || !Number.isFinite(spanT) || spanT <= 0 || pixelHeight <= 0) {
    return { active: false };
  }
  const pixelT = spanT / pixelHeight;
  const ulp = float32Ulp(tCenter);
  const threshold = previous === null ? BAND_PIXELS_ON : BAND_PIXELS_OFF;
  if (!(ulp > threshold * pixelT)) return { active: false };
  const half = spanT / 2;
  if (
    previous !== null
    && tCenter - half >= previous.tMin
    && tCenter + half <= previous.tMax
  ) {
    return { active: true, window: previous, rebuild: false };
  }
  const pad = half * MARGIN_HALF_SPANS;
  return {
    active: true,
    rebuild: true,
    window: { anchor: tCenter, tMin: tCenter - pad, tMax: tCenter + pad },
  };
}

/**
 * Plotted Y in the close view. Fractional-T mode and an idle anchor leave Y
 * alone. The subtraction happens in full precision before the value is stored
 * in a float32 buffer.
 */
export function sharpDataY(
  y: number,
  yAxisMode: "T" | "fracT",
  anchor: number | null,
): number {
  if (anchor === null || yAxisMode === "fracT") return y;
  return y - anchor;
}

/**
 * One harvest point in a float32 buffer, with Y measured from `anchor` when
 * the close view is on. `dest` is the xyz slot already multiplied by 3.
 */
export function writeSharpHarvestPoint(
  positions: { [index: number]: number },
  dest: number,
  sigma: number,
  T: number,
  anchor: number | null,
  view: ZerosDisplayView,
  yAxisMode: "T" | "fracT",
): void {
  const placed = harvestPointXyz(sigma, T, view, yAxisMode);
  positions[dest] = placed.x;
  // Subtract before the float32 store. Writing T first would snap it.
  positions[dest + 1] = sharpDataY(placed.y, yAxisMode, anchor);
  positions[dest + 2] = placed.z;
}

/** True when two close-view windows would upload the same slice. */
export function sharpWindowsEqual(a: SharpWindow | null, b: SharpWindow | null): boolean {
  if (a === null || b === null) return a === b;
  return a.anchor === b.anchor && a.tMin === b.tMin && a.tMax === b.tMax;
}
