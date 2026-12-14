/**
 * Where each Zero-sets checkbox's zeros sit in (σ, T), so the viewport can
 * draw a region for every unchecked set and tick its box on a click.
 *
 * A region is four corners: a horizontal bottom edge at the set's lowest T,
 * a horizontal top edge at its highest, and straight sides. Every zero of
 * the set lies inside its region; where the set's true edge curves, the
 * straight side also takes in some empty space.
 */
import type { DisplayControlsState } from "@/features/zeros-of-f/types";
import {
  ABOVE_CURVE_COUNT,
  ABOVE_CURVE_LABEL,
  AK_FS_ZERO_ROWS,
  MAIN_ZEROS_COUNT,
  MAIN_ZEROS_LABEL,
  OVERLAY_AK_ROWS,
  OVERLAY_T_ROWS,
  OVERLAY_WINDOW_ROWS,
  T_BAND_SIGMA_0_TO_1_LABEL,
  T_BAND_SIGMA_LT0_LABEL,
  akFsZeroPatch,
  overlayRowChecked,
  overlayRowPatch,
  type AkFsZeroFlag,
  type OverlayRowCounts,
  type OverlayRowId,
} from "@/features/zeros-of-f/overlaySets";

/** Which Zero-sets checkbox a region ticks. */
export type ZeroSetKey =
  | { kind: "mainZeros" }
  | { kind: "aboveCurve" }
  | { kind: "overlayRow"; id: OverlayRowId }
  | { kind: "akFs"; flag: AkFsZeroFlag };

/** Four corners in (σ, T): horizontal bottom and top edges joined by straight sides. */
export type ZeroSetQuad = {
  tBottom: number;
  tTop: number;
  sigmaBottomLeft: number;
  sigmaBottomRight: number;
  sigmaTopLeft: number;
  sigmaTopRight: number;
};

/** One zero set's checkbox label and the region its zeros fill. */
export type ZeroSetRegion = {
  key: ZeroSetKey;
  label: string;
  quad: ZeroSetQuad;
  /** Color of the σ text beside the checkbox. Absent keeps the usual light text. */
  labelTextColor?: "red";
};

type SigmaCorners = {
  bottomLeft: number;
  bottomRight: number;
  topLeft: number;
  topRight: number;
};

function corners(
  tBottom: number,
  sigmaBottomLeft: number,
  sigmaBottomRight: number,
  tTop: number,
  sigmaTopLeft: number,
  sigmaTopRight: number,
): ZeroSetQuad {
  return { tBottom, tTop, sigmaBottomLeft, sigmaBottomRight, sigmaTopLeft, sigmaTopRight };
}

function rect(sigmaLeft: number, sigmaRight: number, tBottom: number, tTop: number): ZeroSetQuad {
  return corners(tBottom, sigmaLeft, sigmaRight, tTop, sigmaLeft, sigmaRight);
}

const OVERLAY_ROW_QUADS: Record<OverlayRowId, ZeroSetQuad> = {
  akSigmaGtNeg50: rect(-50, 1, 0, 398.45),
  t3975To4000_sigmaLt0: rect(-50, 0, 3975, 4000),
  t3975To4000_sigma0To1: rect(0, 1, 3975, 4000),
  t3950To3975_sigmaLt0: rect(-50, 0, 3950, 3975),
  t3950To3975_sigma0To1: rect(0, 1, 3950, 3975),
  t3925To3950_sigmaLt0: rect(-50, 0, 3925, 3950),
  t3925To3950_sigma0To1: rect(0, 1, 3925, 3950),
  t3900To3925_sigmaLt0: rect(-50, 0, 3900, 3925),
  t3900To3925_sigma0To1: rect(0, 1, 3900, 3925),
  t398To3900_sigmaNeg50ToNeg10: rect(-50, -10, 398.44, 3900),
  // Its zeros stop at T ≈ 2537, short of the 3900 in its file name.
  t398To3900_sigmaNeg20To0: rect(-10, 0, 398.44, 2537.2),
};

/** Sides of each later-AK row's region; its bottom and top edges are the row's tMin and tMax. */
const AK_FS_SIGMA_CORNERS: Record<AkFsZeroFlag, SigmaCorners> = {
  // One column of width 2250, so both σ edges are the search bounds.
  showAkFsZerosT435kS3250: { bottomLeft: -3250, bottomRight: -1000, topLeft: -3250, topRight: -1000 },
  showAkFsZerosT435kS5500: { bottomLeft: -5500, bottomRight: -3250, topLeft: -5500, topRight: -3250 },
  showAkFsZerosT435kS7750: { bottomLeft: -7750, bottomRight: -5500, topLeft: -7750, topRight: -5500 },
  showAkFsZerosT435kS10000: { bottomLeft: -10000, bottomRight: -7750, topLeft: -10000, topRight: -7750 },
  showAkFsZerosT430kS3250: { bottomLeft: -3250, bottomRight: -1000, topLeft: -3250, topRight: -1000 },
  showAkFsZerosT430kS5500: { bottomLeft: -5500, bottomRight: -3250, topLeft: -5500, topRight: -3250 },
  showAkFsZerosT430kS7750: { bottomLeft: -7750, bottomRight: -5500, topLeft: -7750, topRight: -5500 },
  showAkFsZerosT430kS10000: { bottomLeft: -10000, bottomRight: -7750, topLeft: -10000, topRight: -7750 },
  showAkFsZerosT425kS3250: { bottomLeft: -3250, bottomRight: -1000, topLeft: -3250, topRight: -1000 },
  showAkFsZerosT425kS5500: { bottomLeft: -5500, bottomRight: -3250, topLeft: -5500, topRight: -3250 },
  showAkFsZerosT425kS7750: { bottomLeft: -7750, bottomRight: -5500, topLeft: -7750, topRight: -5500 },
  showAkFsZerosT425kS10000: { bottomLeft: -10000, bottomRight: -7750, topLeft: -10000, topRight: -7750 },
  showAkFsZerosT420kS3250: { bottomLeft: -3250, bottomRight: -1000, topLeft: -3250, topRight: -1000 },
  showAkFsZerosT420kS5500: { bottomLeft: -5500, bottomRight: -3250, topLeft: -5500, topRight: -3250 },
  showAkFsZerosT420kS7750: { bottomLeft: -7750, bottomRight: -5500, topLeft: -7750, topRight: -5500 },
  showAkFsZerosT420kS10000: { bottomLeft: -10000, bottomRight: -7750, topLeft: -10000, topRight: -7750 },
  // One column of width 5000, so both σ edges are the search bounds.
  showAkFsZerosT320kS9000: { bottomLeft: -9000, bottomRight: -4000, topLeft: -9000, topRight: -4000 },
  // One column of width 1600, so both σ edges are the search bounds.
  showAkFsZerosT300kS5000: { bottomLeft: -5000, bottomRight: -3400, topLeft: -5000, topRight: -3400 },
  showAkFsZerosT300kS3400: { bottomLeft: -3400, bottomRight: -1800, topLeft: -3400, topRight: -1800 },
  showAkFsZerosT319kS1800: { bottomLeft: -1800, bottomRight: -200, topLeft: -1800, topRight: -200 },
  // One column of width 2, so both σ edges are the search bounds.
  showAkFsZerosMain5T3950: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  showAkFsZerosMain5Redo0: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  showAkFsZerosMain5Redo1: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  showAkFsZerosMain5Redo2: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  showAkFsZerosMain5Redo3: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  showAkFsZerosMain5T45000: { bottomLeft: -1, bottomRight: 1, topLeft: -1, topRight: 1 },
  // Finished columns only: every strip reaches −2150, and 306 also reach −1600.
  showAkFsZerosT105kS2700: { bottomLeft: -2700, bottomRight: -1600, topLeft: -2700, topRight: -1600 },
  showAkFsZerosT340kS9000: { bottomLeft: -9000, bottomRight: -4000, topLeft: -9000, topRight: -4000 },
  showAkFsZerosT360kS9000: { bottomLeft: -9000, bottomRight: -4000, topLeft: -9000, topRight: -4000 },
  showAkFsZerosT400kS9000: { bottomLeft: -9000, bottomRight: -4000, topLeft: -9000, topRight: -4000 },
  showAkFsZerosT380kS9000: { bottomLeft: -9000, bottomRight: -4000, topLeft: -9000, topRight: -4000 },
  // Cut at σ = −4999, where the σ = −5000 to −3400 row takes over.
  showAkFsZerosT300k: { bottomLeft: -6899, bottomRight: -4999, topLeft: -7200, topRight: -4999 },
  // Cut at σ = −3000, where the five σ = −1.1t^(1/3) to −3000 rows take over.
  showAkFsZerosT195kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT190kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT185kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT180kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT175kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT170kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT165kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT160kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT155kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT150kS1000: { bottomLeft: -3000, bottomRight: -1000, topLeft: -3000, topRight: -1000 },
  showAkFsZerosT190k: { bottomLeft: -5103, bottomRight: -3000, topLeft: -5278, topRight: -3000 },
  showAkFsZerosT180k: { bottomLeft: -4924, bottomRight: -3000, topLeft: -5103, topRight: -3000 },
  showAkFsZerosT170k: { bottomLeft: -4750, bottomRight: -3000, topLeft: -4923, topRight: -3000 },
  showAkFsZerosT160k: { bottomLeft: -4589, bottomRight: -3000, topLeft: -4752, topRight: -3000 },
  showAkFsZerosT150k: { bottomLeft: -4419, bottomRight: -3000, topLeft: -4587, topRight: -3000 },
  showAkFsZerosT100k: { bottomLeft: -3488, bottomRight: -2487, topLeft: -3687, topRight: -2618 },
  showAkFsZerosT45k: { bottomLeft: -2182, bottomRight: -500, topLeft: -2321, topRight: -500 },
  showAkFsZerosT40k: { bottomLeft: -2034, bottomRight: -500, topLeft: -2183, topRight: -500 },
  showAkFsZerosT35k: { bottomLeft: -1881, bottomRight: -500, topLeft: -2036, topRight: -500 },
  showAkFsZerosT30k: { bottomLeft: -1715, bottomRight: -500, topLeft: -1882, topRight: -500 },
  showAkFsZerosT25k: { bottomLeft: -1542, bottomRight: -500, topLeft: -1717, topRight: -500 },
  showAkFsZerosT20k: { bottomLeft: -1350, bottomRight: -679, topLeft: -1541, topRight: -789 },
  // Cut at T = 12999, where the AK locator set below takes over.
  showAkFsZerosT12k: { bottomLeft: -1049, bottomRight: -450, topLeft: -1353, topRight: -450 },
};

function overlayRowRegion(id: OverlayRowId, label: string): ZeroSetRegion {
  return { key: { kind: "overlayRow", id }, label, quad: OVERLAY_ROW_QUADS[id] };
}

function akFsRegion(row: (typeof AK_FS_ZERO_ROWS)[number]): ZeroSetRegion {
  const sides = AK_FS_SIGMA_CORNERS[row.flag];
  const region: ZeroSetRegion = {
    key: { kind: "akFs", flag: row.flag },
    label: row.label,
    quad: corners(row.tMin, sides.bottomLeft, sides.bottomRight, row.tMax, sides.topLeft, sides.topRight),
  };
  if ("labelTextColor" in row && row.labelTextColor === "red") {
    return { ...region, labelTextColor: "red" };
  }
  return region;
}

/** One region per Zero-sets checkbox, in the accordion's order. */
export const ZERO_SET_REGIONS: readonly ZeroSetRegion[] = [
  { key: { kind: "mainZeros" }, label: MAIN_ZEROS_LABEL, quad: corners(108, -135, -50, 4000, -543, -50) },
  { key: { kind: "aboveCurve" }, label: ABOVE_CURVE_LABEL, quad: corners(4000, -543, -200, 13000, -1070, -200) },
  ...OVERLAY_T_ROWS.flatMap((row) => [
    overlayRowRegion(row.sigmaLt0Id, `${row.label}, ${T_BAND_SIGMA_LT0_LABEL}`),
    overlayRowRegion(row.sigma0To1Id, `${row.label}, ${T_BAND_SIGMA_0_TO_1_LABEL}`),
  ]),
  ...OVERLAY_WINDOW_ROWS.map((row) => overlayRowRegion(row.id, row.label)),
  ...AK_FS_ZERO_ROWS.map((row) => akFsRegion(row)),
  ...OVERLAY_AK_ROWS.map((row) => overlayRowRegion(row.id, row.label)),
];

/**
 * Whether the set's Zero-sets checkbox is on.
 */
export function zeroSetShown(display: DisplayControlsState, key: ZeroSetKey): boolean {
  switch (key.kind) {
    case "mainZeros":
      return display.showMainZeros;
    case "aboveCurve":
      return display.showAboveCurveZeros;
    case "overlayRow":
      return overlayRowChecked(display, key.id);
    case "akFs":
      return display[key.flag];
    default: {
      const _never: never = key;
      return _never;
    }
  }
}

/**
 * The patch the set's checkbox sends when it is ticked.
 */
export function zeroSetShowPatch(key: ZeroSetKey): Partial<DisplayControlsState> {
  switch (key.kind) {
    case "mainZeros":
      return { showMainZeros: true };
    case "aboveCurve":
      return { showAboveCurveZeros: true };
    case "overlayRow":
      return overlayRowPatch(key.id, true);
    case "akFs":
      return akFsZeroPatch(key.flag, true);
    default: {
      const _never: never = key;
      return _never;
    }
  }
}

/**
 * Zero count printed beside the set's checkbox. The T-band, hunt-window and
 * AK rows read `counts`, the same numbers the accordion shows.
 */
export function zeroSetCount(key: ZeroSetKey, counts: OverlayRowCounts): number {
  switch (key.kind) {
    case "mainZeros":
      return MAIN_ZEROS_COUNT;
    case "aboveCurve":
      return ABOVE_CURVE_COUNT;
    case "overlayRow":
      return counts[key.id];
    case "akFs": {
      const flag = key.flag;
      return AK_FS_ZERO_ROWS.find((row) => row.flag === flag)?.count ?? 0;
    }
    default: {
      const _never: never = key;
      return _never;
    }
  }
}

/**
 * Every region's {@link zeroSetCount} added up. Sets whose regions overlap,
 * such as the main catalog and AK's σ < −50 list below T ≈ 398, each count
 * their own zeros, so a zero that two searches found is counted twice.
 */
export function zeroSetTotalCount(regions: readonly ZeroSetRegion[], counts: OverlayRowCounts): number {
  return regions.reduce((sum, region) => sum + zeroSetCount(region.key, counts), 0);
}

/**
 * σ of the region's left and right sides at height T, or null below its
 * bottom edge or above its top edge.
 */
export function zeroSetQuadSidesAt(
  quad: ZeroSetQuad,
  T: number,
): { left: number; right: number } | null {
  if (!(T >= quad.tBottom && T <= quad.tTop)) return null;
  const height = quad.tTop - quad.tBottom;
  const u = height > 0 ? (T - quad.tBottom) / height : 0;
  return {
    left: quad.sigmaBottomLeft + (quad.sigmaTopLeft - quad.sigmaBottomLeft) * u,
    right: quad.sigmaBottomRight + (quad.sigmaTopRight - quad.sigmaBottomRight) * u,
  };
}

/**
 * Whether (σ, T) is inside the region; a point on an edge counts as inside.
 */
export function zeroSetQuadContains(quad: ZeroSetQuad, sigma: number, T: number): boolean {
  const sides = zeroSetQuadSidesAt(quad, T);
  return sides !== null && sigma >= sides.left && sigma <= sides.right;
}

/**
 * Area in σ·T units, which ranks overlapping regions.
 */
export function zeroSetQuadArea(quad: ZeroSetQuad): number {
  const bottomWidth = quad.sigmaBottomRight - quad.sigmaBottomLeft;
  const topWidth = quad.sigmaTopRight - quad.sigmaTopLeft;
  return ((bottomWidth + topWidth) / 2) * (quad.tTop - quad.tBottom);
}

/**
 * Regions in drawing order, largest first, so a smaller region that
 * overlaps a larger one is painted over it.
 */
export function zeroSetRegionsLargestFirst(regions: readonly ZeroSetRegion[]): ZeroSetRegion[] {
  return [...regions].sort((a, b) => zeroSetQuadArea(b.quad) - zeroSetQuadArea(a.quad));
}

/**
 * Region of an unchecked set under (σ, T), or null. Where regions overlap,
 * the smallest wins: it is the one painted on top, and the larger one is
 * still reachable outside it.
 */
export function hiddenZeroSetRegionAt(
  display: DisplayControlsState,
  sigma: number,
  T: number,
): ZeroSetRegion | null {
  let best: ZeroSetRegion | null = null;
  let bestArea = Number.POSITIVE_INFINITY;
  for (const region of ZERO_SET_REGIONS) {
    if (zeroSetShown(display, region.key)) continue;
    if (!zeroSetQuadContains(region.quad, sigma, T)) continue;
    const area = zeroSetQuadArea(region.quad);
    if (area < bestArea) {
      best = region;
      bestArea = area;
    }
  }
  return best;
}
