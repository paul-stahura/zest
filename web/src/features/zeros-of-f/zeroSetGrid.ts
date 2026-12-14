/**
 * The Zero-sets accordion laid out like the left half plane: one row per T
 * range with the highest T on top, and in each row one checkbox per σ range
 * with the most positive σ on the right. Both ranges are the extents of the
 * set's region, so a set is named only by where its zeros lie.
 */
import type { DisplayControlsState } from "@/features/zeros-of-f/types";
import { akFsZeroPatch, overlayRowPatch } from "@/features/zeros-of-f/overlaySets";
import type { ZeroSetKey, ZeroSetQuad, ZeroSetRegion } from "@/features/zeros-of-f/zeroSetRegions";

/**
 * Checkboxes per line of a row. Two fit beside the widest T range in the
 * 348px dock; a row with more continues on the lines below.
 */
export const ZERO_SET_GRID_SLOTS = 2;

/** One checkbox and the grid cell it sits in. Column 1 holds the T ranges. */
export type ZeroSetGridCell = {
  region: ZeroSetRegion;
  sigmaLabel: string;
  gridRow: number;
  gridColumn: number;
};

/** The sets whose regions span one T range, and the grid lines they take. */
export type ZeroSetGridRow = {
  tLabel: string;
  tBottom: number;
  tTop: number;
  gridRow: number;
  lineCount: number;
  cells: ZeroSetGridCell[];
};

type TRangeGroup = {
  tLabel: string;
  tBottom: number;
  tTop: number;
  regions: ZeroSetRegion[];
};

/**
 * Decimals kept at each end of a T range. Some regions end at exact strip
 * edges like 44998.500000925946, and the T column must stay as narrow as
 * "434999.5-440000.5" for two σ checkboxes to fit beside it; two decimals
 * still tell the main5 redo strips apart.
 */
const T_LABEL_DECIMALS = 2;

function formatNumber(value: number): string {
  return value < 0 ? `−${String(-value)}` : String(value);
}

/**
 * Stable id of a set's checkbox: its display flag's row id, AK flag, or kind.
 */
export function zeroSetKeyId(key: ZeroSetKey): string {
  switch (key.kind) {
    case "overlayRow":
      return key.id;
    case "akFs":
      return key.flag;
    case "mainZeros":
    case "aboveCurve":
      return key.kind;
    default: {
      const _never: never = key;
      return _never;
    }
  }
}

/**
 * σ of the region's leftmost and rightmost corners. Every zero of the set
 * lies between them, at whatever T.
 */
export function zeroSetSigmaExtent(quad: ZeroSetQuad): { left: number; right: number } {
  return {
    left: Math.min(quad.sigmaBottomLeft, quad.sigmaTopLeft),
    right: Math.max(quad.sigmaBottomRight, quad.sigmaTopRight),
  };
}

/** The region's T range as "bottom-top", e.g. "434999.5-440000.5", each end to at most two decimals. */
export function zeroSetTLabel(quad: ZeroSetQuad): string {
  const end = (T: number): string => formatNumber(parseFloat(T.toFixed(T_LABEL_DECIMALS)));
  return `${end(quad.tBottom)}-${end(quad.tTop)}`;
}

/** The region's σ range, e.g. "−5500 to −3250". */
export function zeroSetSigmaLabel(quad: ZeroSetQuad): string {
  const { left, right } = zeroSetSigmaExtent(quad);
  return `${formatNumber(left)} to ${formatNumber(right)}`;
}

/**
 * A set's name away from the grid, as in the popup over its region: its
 * row's T range, then its checkbox's σ range.
 */
export function zeroSetName(region: ZeroSetRegion): string {
  return `${zeroSetTLabel(region.quad)}, σ ${zeroSetSigmaLabel(region.quad)}`;
}

/** Sets with exactly the same T range share a row; the rounded label is only for display. */
function groupByTRange(regions: readonly ZeroSetRegion[]): TRangeGroup[] {
  const groups = new Map<string, TRangeGroup>();
  for (const region of regions) {
    const { tBottom, tTop } = region.quad;
    const key = `${String(tBottom)}|${String(tTop)}`;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, { tLabel: zeroSetTLabel(region.quad), tBottom, tTop, regions: [region] });
    } else {
      group.regions.push(region);
    }
  }
  return [...groups.values()];
}

function compareTRanges(a: TRangeGroup, b: TRangeGroup): number {
  if (a.tBottom !== b.tBottom) return b.tBottom - a.tBottom;
  return b.tTop - a.tTop;
}

function compareSigma(a: ZeroSetRegion, b: ZeroSetRegion): number {
  const extentA = zeroSetSigmaExtent(a.quad);
  const extentB = zeroSetSigmaExtent(b.quad);
  if (extentA.right !== extentB.right) return extentA.right - extentB.right;
  return extentA.left - extentB.left;
}

/**
 * Rows of the Zero-sets grid. Rows go by the bottom of their T range, highest
 * first, and of two rows that start together the one reaching higher goes
 * first, so overlapping ranges stay separate rows. A row's checkboxes go by σ
 * from left to right and wrap after ZERO_SET_GRID_SLOTS; its last line is
 * pushed right, so every row ends in the last column with its most positive σ.
 */
export function zeroSetGridRows(regions: readonly ZeroSetRegion[]): ZeroSetGridRow[] {
  const rows: ZeroSetGridRow[] = [];
  let gridRow = 1;
  for (const group of groupByTRange(regions).sort(compareTRanges)) {
    const sorted = [...group.regions].sort(compareSigma);
    const lineCount = Math.ceil(sorted.length / ZERO_SET_GRID_SLOTS);
    const lastLineStart = (lineCount - 1) * ZERO_SET_GRID_SLOTS;
    const lastLineShift = lineCount * ZERO_SET_GRID_SLOTS - sorted.length;
    const cells = sorted.map((region, index): ZeroSetGridCell => {
      const slot = index < lastLineStart ? index : index + lastLineShift;
      return {
        region,
        sigmaLabel: zeroSetSigmaLabel(region.quad),
        gridRow: gridRow + Math.floor(slot / ZERO_SET_GRID_SLOTS),
        gridColumn: 2 + (slot % ZERO_SET_GRID_SLOTS),
      };
    });
    rows.push({ tLabel: group.tLabel, tBottom: group.tBottom, tTop: group.tTop, gridRow, lineCount, cells });
    gridRow += lineCount;
  }
  return rows;
}

/**
 * The patch a set's checkbox sends: that set on or off, and no other.
 */
export function zeroSetPatch(key: ZeroSetKey, on: boolean): Partial<DisplayControlsState> {
  switch (key.kind) {
    case "mainZeros":
      return { showMainZeros: on };
    case "aboveCurve":
      return { showAboveCurveZeros: on };
    case "overlayRow":
      return overlayRowPatch(key.id, on);
    case "akFs":
      return akFsZeroPatch(key.flag, on);
    default: {
      const _never: never = key;
      return _never;
    }
  }
}

/**
 * The patch the Clear-all button sends: every set off, and nothing turned
 * on. One patch, so the model syncs its layers once rather than per set.
 */
export function zeroSetClearPatch(regions: readonly ZeroSetRegion[]): Partial<DisplayControlsState> {
  return regions.reduce<Partial<DisplayControlsState>>(
    (patch, region) => ({ ...patch, ...zeroSetPatch(region.key, false) }),
    {},
  );
}
