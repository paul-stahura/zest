/**
 * Display-side keep/hide for zeros by frac(T).
 *
 * The range slider uses a closed band. "just one" keeps zeros whose
 * frac(T) shares the slider's first N decimal digits (N = 1..4).
 * Boundaries stay on the thousandths table (N = 3) regardless of N.
 */

export type FracTRangeMode = "between" | "outside";
export type FracTFilterKind = "range" | "justOne";
export type FracTJustOneDigits = 1 | 2 | 3 | 4;

/**
 * Which of the four closed {T} quarters are checked. A shared endpoint
 * belongs to every checked neighbor, so 0.25 is in both 0–.25 and .25–.50.
 * The boxes start as the old "0–.25 & .75–1" radio.
 */
export type FracTQuarterMask = {
  q0: boolean;
  q25: boolean;
  q50: boolean;
  q75: boolean;
};

export const DEFAULT_FRAC_T_QUARTERS: FracTQuarterMask = {
  q0: true,
  q25: false,
  q50: false,
  q75: true,
};

/** True when both masks keep the same quarters. */
export function fracTQuartersEqual(a: FracTQuarterMask, b: FracTQuarterMask): boolean {
  return a.q0 === b.q0 && a.q25 === b.q25 && a.q50 === b.q50 && a.q75 === b.q75;
}

export const FRAC_T_JUST_ONE_DIGITS: readonly FracTJustOneDigits[] = [1, 2, 3, 4];

export type FracTDisplayFilter = {
  kind: FracTFilterKind;
  rangeMin: number;
  rangeMax: number;
  rangeMode: FracTRangeMode;
  justOne: number;
  /** Prefix length for exact-{T}. Missing means 3 (legacy / range modes). */
  justOneDigits?: FracTJustOneDigits;
  /**
   * When true and kind is "range", the checked quarters replace the slider.
   * Unset or false leaves the slider and between/outside toggle in charge.
   */
  quarterEnabled?: boolean;
  /** Checked quarters. Missing means {@link DEFAULT_FRAC_T_QUARTERS}. */
  quarters?: FracTQuarterMask;
};

/**
 * Accept 1..4 from persisted UI; anything else is the historical 3-digit bin.
 */
export function parseFracTJustOneDigits(raw: unknown): FracTJustOneDigits {
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4) return raw;
  return 3;
}

/**
 * Map a value in [0, 1] onto bin 0..10^N−1. Slider = 1 snaps to the last
 * bin because frac(T) never equals 1.
 */
export function fracTJustOneBin(value: number, digits: FracTJustOneDigits): number {
  const scale = 10 ** digits;
  const last = scale - 1;
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(1, Math.max(0, value));
  if (clamped >= 1) return last;
  return Math.min(last, Math.floor(clamped * scale + 1e-9));
}

/**
 * Slider readout / step target for the chosen digit count.
 */
export function fracTJustOneSnapped(value: number, digits: FracTJustOneDigits): number {
  return fracTJustOneBin(value, digits) / 10 ** digits;
}

/**
 * Map a value in [0, 1] to the thousandths bin 0..999.
 * Slider = 1 snaps to the last bin (0.999) because frac(T) never equals 1.
 */
export function fracTThousandthsBin(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(Math.min(1, Math.max(0, value)) * 1000);
  return Math.min(999, snapped);
}

/**
 * True when frac(T) begins with the same N digits as `justOne`.
 * `digits` defaults to 3 so callers that predate the radio still match
 * thousandths.
 */
export function fracTMatchesJustOne(
  t: number,
  justOne: number,
  digits: FracTJustOneDigits = 3,
): boolean {
  const scale = 10 ** digits;
  const last = scale - 1;
  const frac = t - Math.floor(t);
  const fracBin = Math.min(last, Math.max(0, Math.floor(frac * scale + 1e-9)));
  return fracBin === fracTJustOneBin(justOne, digits);
}

/**
 * Map a saved radio id onto the checkboxes that drew the same quarters.
 * The .333–.666 radios had no quarter equivalent, so those saves land on
 * the nearest quarter union (middle, or the two ends).
 */
export function fracTQuartersFromLegacyPreset(raw: unknown): FracTQuarterMask {
  switch (raw) {
    case "q0":
      return { q0: true, q25: false, q50: false, q75: false };
    case "q25":
      return { q0: false, q25: true, q50: false, q75: false };
    case "q50":
      return { q0: false, q25: false, q50: true, q75: false };
    case "q75":
      return { q0: false, q25: false, q50: false, q75: true };
    case "middle":
    case "thirdsBetween":
      return { q0: false, q25: true, q50: true, q75: false };
    case "q25q75":
      return { q0: false, q25: true, q50: false, q75: true };
    case "q0q50":
      return { q0: true, q25: false, q50: true, q75: false };
    case "ends":
    case "thirdsOutside":
      return DEFAULT_FRAC_T_QUARTERS;
    default:
      return DEFAULT_FRAC_T_QUARTERS;
  }
}

/**
 * Prefer a saved checkbox object. A missing or partial object falls back
 * to the radio id from older saves.
 */
export function parseFracTQuarters(raw: unknown, legacyPreset: unknown): FracTQuarterMask {
  if (typeof raw === "object" && raw !== null) {
    const q0 = Reflect.get(raw, "q0");
    const q25 = Reflect.get(raw, "q25");
    const q50 = Reflect.get(raw, "q50");
    const q75 = Reflect.get(raw, "q75");
    if (
      typeof q0 === "boolean"
      && typeof q25 === "boolean"
      && typeof q50 === "boolean"
      && typeof q75 === "boolean"
    ) {
      return { q0, q25, q50, q75 };
    }
  }
  return fracTQuartersFromLegacyPreset(legacyPreset);
}

/**
 * True when frac(T) lies in any checked quarter. Bands are closed, so a
 * shared endpoint such as 0.25 matches both neighboring boxes. No box
 * checked keeps nothing.
 */
export function fracTMatchesQuarters(t: number, mask: FracTQuarterMask): boolean {
  const frac = t - Math.floor(t);
  if (mask.q0 && frac <= 0.25) return true;
  if (mask.q25 && frac >= 0.25 && frac <= 0.5) return true;
  if (mask.q50 && frac >= 0.5 && frac <= 0.75) return true;
  if (mask.q75 && frac >= 0.75) return true;
  return false;
}

function quartersOf(filter: FracTDisplayFilter): FracTQuarterMask {
  return filter.quarters ?? DEFAULT_FRAC_T_QUARTERS;
}

/** True when .25–.50 is the only checked quarter, the old q25 radio. */
function onlyQ25(mask: FracTQuarterMask): boolean {
  return mask.q25 && !mask.q0 && !mask.q50 && !mask.q75;
}

/**
 * Same closed-band rule as the harvest scatter's range slider.
 */
export function fracTInDisplayRange(
  t: number,
  lo: number,
  hi: number,
  mode: FracTRangeMode,
): boolean {
  const frac = t - Math.floor(t);
  const inside = frac >= lo && frac <= hi;
  return mode === "outside" ? !inside : inside;
}

/**
 * Keep/hide a zero under the active Display frac(T) control.
 */
export function fracTKeptByDisplay(t: number, filter: FracTDisplayFilter): boolean {
  if (filter.kind === "justOne") {
    return fracTMatchesJustOne(t, filter.justOne, filter.justOneDigits ?? 3);
  }
  if (filter.quarterEnabled === true) {
    return fracTMatchesQuarters(t, quartersOf(filter));
  }
  return fracTInDisplayRange(t, filter.rangeMin, filter.rangeMax, filter.rangeMode);
}

/**
 * True when the range slider is a no-op (show everything).
 */
export function fracTRangeIsInactive(
  lo: number,
  hi: number,
  mode: FracTRangeMode,
): boolean {
  if (mode === "outside") return lo >= hi;
  return lo <= 0 && hi >= 1;
}

/**
 * True when this filter hides nothing. A checked quarter band is active
 * even if the slider is still sitting on [0, 1].
 */
export function fracTDisplayFilterIsInactive(filter: FracTDisplayFilter): boolean {
  if (filter.kind !== "range") return false;
  if (filter.quarterEnabled === true) return false;
  return fracTRangeIsInactive(filter.rangeMin, filter.rangeMax, filter.rangeMode);
}

/** One drawn slot under the live frac(T) filter, plus the twin-drag mark. */
export type ScatterFracSlot = {
  keep: boolean;
  /** The .75–1 cloud. It alone takes the mouse translation. */
  nudge: boolean;
};

/**
 * Draw-list slot while "drag .75–1" may be on.
 *
 * The toggle only changes a lone .25–.50 check: that band stays put, and its
 * twin band .75–1 is drawn as well so a drag can slide it. Every other
 * display setup ignores the toggle and uses {@link fracTKeptByDisplay}.
 */
export function scatterFracSlot(
  t: number,
  filter: FracTDisplayFilter,
  twinDrag: boolean,
): ScatterFracSlot {
  if (!twinDragEngaged(filter, twinDrag)) {
    return { keep: fracTKeptByDisplay(t, filter), nudge: false };
  }
  const stationary = fracTMatchesQuarters(t, { q0: false, q25: true, q50: false, q75: false });
  const twin = fracTMatchesQuarters(t, { q0: false, q25: false, q50: false, q75: true });
  return { keep: stationary || twin, nudge: twin && !stationary };
}

/**
 * True when the twin-drag toggle should show and move the .75–1 band.
 * Requires the range display, "only this band", and only the .25–.50 box.
 */
export function twinDragEngaged(filter: FracTDisplayFilter, twinDrag: boolean): boolean {
  return twinDrag
    && filter.kind === "range"
    && filter.quarterEnabled === true
    && onlyQ25(quartersOf(filter));
}

/**
 * Data-space step that makes a dragged dot follow the cursor.
 *
 * `worldDx` / `worldDy` are the camera pan step (positive moves the dot
 * right and up). Divide by the fit-group scale so the step is in σ and in
 * the plotted Y (raw T, or frac(T) when that axis is on).
 */
export function twinDragDataDelta(
  worldDx: number,
  worldDy: number,
  scaleX: number,
  scaleY: number,
): { dx: number; dy: number } {
  if (!(scaleX !== 0) || !(scaleY !== 0)) return { dx: 0, dy: 0 };
  return { dx: worldDx / scaleX, dy: worldDy / scaleY };
}
