import type { FVariant } from "@/shared/math/zerosOfF";
import {
  DEFAULT_FRAC_T_QUARTERS,
  type FracTQuarterMask,
} from "@/shared/math/zerosOfF/fracTDisplayFilter";
import type { ZerosHarvestFamily } from "@/shared/math/zerosOfF/harvestFamily";
import type { ScanAlgorithm, ScanBackendChoice } from "@/shared/scan/scanBackend";

/** Persistent state envelope for the zeros-of-f workspace. */
export type ZerosOfFSerializableState = {
  scan: ScanControlsState;
  display: DisplayControlsState;
  /** Packed harvest: Siegel Σ₁+R1ak or the AWS R1ps hunt. */
  harvestFamily: ZerosHarvestFamily;
  backendId: ScanBackendChoice;
  workersHint: number;
  /** Most recently archived scan; loaded back from IndexedDB on resume. */
  activeScanId: string | null;
  /** Camera pan / zoom snapshot (units = data space). */
  view: { panX: number; panY: number; zoom: number };
};

export type ScanControlsState = {
  variant: FVariant;
  /** Which sign of the imaginary part to investigate.
   *  - `pos`: t > 0, imaginary part +I(T), remainder R1ak/R1ps (the `variant`).
   *  - `neg`: t < 0, imaginary part −I(T), remainder R1nak (negative-t formulas).
   *  The effective scan variant is `"R1nak"` when `branch === "neg"`, otherwise
   *  `variant`. Stored separately so flipping back to `pos` restores the exact
   *  prior positive-t variant. */
  branch: "pos" | "neg";
  /** Negative-t branch only: when on, ignore the `tMin`/`tMax` boxes and scan a
   *  thin T band straddling the R1nak zeros ridge σ*(T) (each σ line scans
   *  `T*(σ) ± Δ`). The T boxes grey out. Ignored when `branch === "pos"`. */
  ridgeRange: boolean;
  tMin: number;
  tMax: number;
  sigmaMin: number;
  sigmaMax: number;
  linesPerSigma: number;
  /** When on, scale `linesPerSigma` by `1/|σ|` for σ < −1 so deep negative σ
   *  uses fewer scan lines. σ ≥ −1 keeps the unscaled value. */
  linesPerSigmaAdaptive: boolean;
  /** Initial uniform sampling density of `Z(t) = log|R₁| − log|Σ₁|` per integer-T period. */
  samplesPerT: number;
  /** Binary bisection iterations applied to each Z sign-change bracket
   * (sign-change algorithm) OR golden-section iterations (minima algorithm). */
  bisectionIters: number;
  /** Detection algorithm. Defaults to legacy `sign-change`. */
  algorithm: ScanAlgorithm;
  /** Acceptance threshold for `minima` algorithm. Range 0..1. */
  acceptDepth: number;
  seed: number;
};

/**
 * Color mode for the live scatter.
 *  - `spectrum`: HSV by `frac(T)` via the no-wrap `fracToHue` mapping.
 *  - `grayscale`: every point neutral white; only positional info matters.
 *  - `depth`: white modulated by goodness from `−log10(depth)`, auto-fit
 *    to the data's range. Deeper |f|-minimum → brighter.
 *  - `spectrum-depth`: spectrum hue (frac T) modulated by depth goodness.
 *    Combines both signals: hue tells you `frac(T)`, brightness tells you
 *    how close to a true zero the point is.
 *
 * `depth` and `spectrum-depth` only carry their depth signal for points
 * produced by the `minima` scan algorithm — points without depth fall back
 * to magnitude-thresholded grayscale (depth) or full-brightness spectrum
 * (spectrum-depth).
 */
export type ColorMode = "spectrum" | "grayscale" | "depth" | "spectrum-depth" | "phase-r" | "r1-mag" | "f-rform" | "by-family";

/** Mode switch at the top of the Display Misc accordion: normal zeros explorer vs frozen-zeros + spiral sum view. */
export type ZerosTabViewMode = "zeros" | "sum";

export type SumViewAnimSpeed = 1 | 2 | 3 | 4 | 5;

export type SumViewControlsState = {
  sigma: number;
  sigmaMin: number;
  sigmaMax: number;
  index: number;
  showR1ak: boolean;
  chainExtent: "entire" | "floorT";
  lastLinksOnly: boolean;
  lastLinksCount: number;
  zerosDimmer: number;
  showCrosshair: boolean;
  chainFromZero: boolean;
  animSpeed: number;
  animSpeedMax: SumViewAnimSpeed;
};

export const DEFAULT_SUM_VIEW_CONTROLS: SumViewControlsState = {
  sigma: 0.5,
  sigmaMin: -500,
  sigmaMax: 1,
  index: 6.18,
  showR1ak: true,
  chainExtent: "floorT",
  lastLinksOnly: false,
  lastLinksCount: 2,
  zerosDimmer: 0.25,
  showCrosshair: true,
  chainFromZero: false,
  animSpeed: 0,
  animSpeedMax: 3,
};

/** How the harvest is shown: one {T} bin, a {T} band, or σ–T–{T} 3D. */
export type ZerosDisplayView = "exactFracT" | "rangeFracT" | "fracT3d";

/** Backdrop picked by the Background color toggle in the Display Misc accordion. */
export type ZerosColorTheme = "black" | "white";

/** Spectrum switch over the spectrum bar: quarter bands with a feather, or one smooth fade. */
export type SpectrumStyle = "stark" | "fade";

/** Units of the raw Y-axis labels: index T, or t = I(T), the imaginary part of s. */
export type ImaginaryUnits = "T" | "t";

export type DisplayControlsState = {
  /** Critical-strip guides: solid green at σ=0 and σ=1, dashed green at
   *  σ=1/2. When ON, also clamps the viewport to σ ∈ [-8, 8] and T ∈ [0, 10]
   *  so the guides occupy a useful fraction of the screen. */
  showCriticalStripGuides: boolean;
  colorMode: ColorMode;
  /** "stark": the quarter-band spectrum, softened by `spectrumFeather`.
   *  "fade": one smooth gradient that ignores the feather. */
  spectrumStyle: SpectrumStyle;
  /** Transition feather around the quarter-mark secondary colors in zeros-of-f. */
  spectrumFeather: number;
  /** Black: near-black backdrop with white lines and text. White: off-white
   *  backdrop, the light toolbox chrome, and near-black lines and text. */
  colorTheme: ZerosColorTheme;
  /** Default-on-startup background scan filename (matches an archive label). */
  backgroundDefaultName: string;
  /** "Strip mode": σ axis locked to [-1, 2], wheel/drag zoom and pan only
   *  affect T. Toggled on by the Strip canvas button; toggled off by Plane. */
  stripMode: boolean;
  /** "Plane mode": σ ∈ [-350, 10], T ∈ [-30, 3000], generous zoom-out so the
   *  full data range is reachable. Mutually exclusive with stripMode — the
   *  active mode's button greys out. */
  planeMode: boolean;
  /** Which backend handles zero-count computation. `local` = Web Workers in
   *  the browser (default, free, slower for high T). `lambda` = AWS Lambda
   *  via the Fly hosted control plane (faster, $0.50–1 per T=0..300 sweep). */
  zeroCountBackend: "local" | "lambda";
  /** "Zero count boxes": draw a stack of unit-T-tall yellow boxes spanning the
   *  σ range, run the argument-principle to count zeros of the selected f in
   *  each box, and overlay an inline count-vs-box graph. Only meaningful for
   *  f-families that have isolated zeros (sum1R1, sum2R2). */
  showZeroCountBoxes: boolean;
  /** "Circles mode": every frame, lock pixel_per_T = pixel_per_σ · I'(T_center)
   *  so leg-ratio (and similar) ovals always render as circles regardless of
   *  zoom level. Mutually exclusive with stripMode / planeMode. */
  circlesMode: boolean;
  /** Show the first 10 000 nontrivial ζ zeros at σ = 1/2, in critical-strip magenta. */
  showZetaZeros: boolean;
  /** |Z| peaks of zeta at σ = 1/2, in the critical-strip champion red. */
  showZetaChampions: boolean;
  /** "Solo" overlay: when true, show ONLY Arias de Reyna's positive-t zeros of
   *  f(s) (162k, at their σ and T) and hide ALL other scene content — every
   *  scan, background, and overlay — regardless of their own toggles. */
  showAriasSolo: boolean;
  /** Horizontal grid lines at every integer T value (visualises Σ₁/Σ₂'s
   *  partial-sum jumps + the missing-point bands the scan algorithm skips). */
  showIntegerTGrid: boolean;
  /** Phase-field heatmap controls. The heatmap renders a textured plane
   *  behind the scan scatter; user clicks Refresh to recompute. */
  showPhaseHeatmap: boolean;
  heatmapFamily: "legAngle" | "legAngleOut" | "legRatio" | "sum1R1Angle";
  heatmapRForm: "ak" | "ps";
  /** Pixels per σ-unit and T-unit (independent). Texture width = densitySigma
   *  × σ-span; height = densityT × T-span. Per-axis density keeps detail
   *  consistent regardless of how wide a bounds rectangle is selected. */
  heatmapDensitySigma: number;
  heatmapDensityT: number;
  /** Partition the T axis into this many tiles, each a separate texture, so
   *  the total T-pixel count can exceed the 16384 GPU-per-texture cap. */
  heatmapTilesT: number;
  /** 0..1 — fades color by near-zero-ness. 0 = uniform brightness;
   *  1 = only the zero/green band stays bright. Live (no rebuild). */
  heatmapBrightness: number;
  /** Three "canned" leg-feature backgrounds, each loading a pre-saved scan
   *  and rendering it with phase-R color at full brightness. */
  showBgLegRatio: boolean;
  showBgLegFoldBack: boolean;
  showBgLegFoldOut: boolean;
  /** Background overlay for the "sum1+R1ak points" archived scan. Renders at
   *  1.5× normal point size to make the (typically sparse) zeros stand out. */
  showBgSum1R1ak: boolean;
  showBgSum1R1akV1: boolean;
  showBgLegRakFolded: boolean;
  showBgLegRpsFolded: boolean;
  showBgSum1R1ps: boolean;
  /** Background layer brightness multiplier (0..1). */
  backgroundOpacity: number;
  /** Background point-size multiplier relative to the live scatter's 2 px. */
  backgroundSizeMult: number;
  /**
   * Magnitude threshold: points with `yVal < magThresh` render at 100%
   * brightness; others dim to 10%. Slider goes 0…`magThreshMax`.
   */
  magThresh: number;
  magThreshMax: number;
  /** Show only points whose fractional T is in the (closed) interval
   * [fracTRangeMin, fracTRangeMax]. Defaults to [0, 1] = no filter.
   * Outside-range points are hidden (rendered transparent), not dimmed. */
  fracTRangeMin: number;
  fracTRangeMax: number;
  /** Selector for which side of the [min, max] band the visible points fall
   *  on. "between" = inside the band (default, original behavior). "outside"
   *  = inverse (hide inside, show points whose frac(T) is outside the band). */
  fracTRangeMode: "between" | "outside";
  /**
   * When true, the checked {T} quarters replace the slider. When false the
   * slider and between/outside toggle behave as before.
   */
  fracTQuarterEnabled: boolean;
  /** Which quarters are checked. Ignored until {@link fracTQuarterEnabled}. */
  fracTQuarters: FracTQuarterMask;
  /**
   * Kept so an older save still loads. The "drag .75–1" toggle is gone,
   * and nothing reads this to move a cloud.
   */
  fracTTwinNudge: boolean;
  /**
   * Which frac(T) control is live. `range` is the two-handle band;
   * `justOne` keeps zeros whose frac(T) starts with the slider's 3 digits.
   * Driven by {@link DisplayControlsState.displayView}.
   */
  fracTFilterKind: "range" | "justOne";
  /** Slider in [0, 1]; first `fracTJustOneDigits` decimals pick the match bin. */
  fracTJustOne: number;
  /**
   * How many leading {T} decimals the exact-{T} slider matches.
   * Boundaries always use 3 (the thousandths table).
   */
  fracTJustOneDigits: 1 | 2 | 3 | 4;
  /**
   * Top-of-Display dropdown. Exact {T} shows the just-one slider; range and
   * 3D show the band + between/outside; 3D also lifts {T} onto Z.
   */
  displayView: ZerosDisplayView;
  /**
   * Visual length of the {T} axis as a fraction of the fitted T axis
   * (depth = 1 → same world length as T). Used only in 3D.
   */
  fracT3dDepth: number;
  /** Orbit around Y (σ stays "horizontal-ish"), degrees 0..360. */
  orbitYawDeg: number;
  /** Orbit around X, degrees −85..85. */
  orbitPitchDeg: number;
  /** Beige outline of the configured scan rectangle. */
  showScanRect: boolean;
  showBoundary: boolean;
  /** Harvest lower edge for T ≥ 10: T = 0.173·|σ|^{1.61}. */
  showPaulsBoundary: boolean;
  /**
   * Exact-{T} slice envelope for thousandths 0.000..0.999.
   * Label and color follow the exact-{T} slider.
   */
  showFracTSliceBoundary: boolean;
  /** Slice identity: π-boundary × (2−sin πθ)² / |cos 2πθ|. */
  showFracTClosedBoundary: boolean;
  /** Pre-identity 10-harmonic Fourier+spike fit of L(θ)+P(θ) ln|σ|. */
  showFracTFourierBoundary: boolean;
  /**
   * Figure 2 mixed envelope: navy ã(ϑ) (high-cut of ln a) times
   * gold p̃(ϑ) (mid-cut of p). Color follows the exact-{T} slider.
   */
  showFracTSmoothApBoundary: boolean;
  /** AK list through Im(s)=10⁶ with σ > −50. Default off. */
  showAkZerosSigmaGtNeg50: boolean;
  /** AK f-zeros with index T from 19999.5 to 25000.5. Default off. */
  showAkFsZerosT20k: boolean;
  /** AK f-zeros with index T from 99999.5 to 110000.5. Default off. */
  showAkFsZerosT100k: boolean;
  /** AK f-zeros with index T from 299999.5 to 319998.5. Default off. */
  showAkFsZerosT300k: boolean;
  /** main3 run on bombus: index T from 12999 to 20000.5, σ from −1400 to −450. Default off. */
  showAkFsZerosT12k: boolean;
  /** main3 run on bombus: index T from 24999.5 to 29999.5, σ from −1.1·t^(1/3) to −500. Default off. */
  showAkFsZerosT25k: boolean;
  /** main3 run on bombus: index T from 29999.5 to 34999.5, σ from −1.1·t^(1/3) to −500. Default off. */
  showAkFsZerosT30k: boolean;
  /** main3 run on bombus: index T from 34999.5 to 39999.5, σ from −1.1·t^(1/3) to −500. Default off. */
  showAkFsZerosT35k: boolean;
  /** main3 run on bombus: index T from 39999.5 to 44999.5, σ from −1.1·t^(1/3) to −500. Default off. */
  showAkFsZerosT40k: boolean;
  /** main3 run on bombus: index T from 44999.5 to 50000.5, σ from −1.1·t^(1/3) to −500. Default off. */
  showAkFsZerosT45k: boolean;
  /** main3 run on bombus: index T from 149999.5 to 159999.5, σ from −1.1·t^(1/3) to −3000. Default off. */
  showAkFsZerosT150k: boolean;
  /** main3 run on bombus: index T from 159999.5 to 169999.5, σ from −1.1·t^(1/3) to −3000. Default off. */
  showAkFsZerosT160k: boolean;
  /** main3 run on bombus: index T from 169999.5 to 179999.5, σ from −1.1·t^(1/3) to −3000. Default off. */
  showAkFsZerosT170k: boolean;
  /** main3 run on bombus: index T from 179999.5 to 189999.5, σ from −1.1·t^(1/3) to −3000. Default off. */
  showAkFsZerosT180k: boolean;
  /** main3 run on bombus: index T from 189999.5 to 200000.5, σ from −1.1·t^(1/3) to −3000. Default off. */
  showAkFsZerosT190k: boolean;
  /** main3 run on bombus: index T from 149999.5 to 154999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT150kS1000: boolean;
  /** main3 run on bombus: index T from 154999.5 to 159999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT155kS1000: boolean;
  /** main3 run on bombus: index T from 159999.5 to 164999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT160kS1000: boolean;
  /** main3 run on bombus: index T from 164999.5 to 169999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT165kS1000: boolean;
  /** main3 run on bombus: index T from 169999.5 to 174999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT170kS1000: boolean;
  /** main3 run on bombus: index T from 174999.5 to 179999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT175kS1000: boolean;
  /** main3 run on bombus: index T from 179999.5 to 184999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT180kS1000: boolean;
  /** main3 run on bombus: index T from 184999.5 to 189999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT185kS1000: boolean;
  /** main3 run on bombus: index T from 189999.5 to 194999.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT190kS1000: boolean;
  /** main3 run on bombus: index T from 194999.5 to 200000.5, σ from −3000 to −1000. Default off. */
  showAkFsZerosT195kS1000: boolean;
  /** main3 run on bombus: index T from 419999.5 to 424999.5, σ from −3250 to −1000. Default off. */
  showAkFsZerosT420kS3250: boolean;
  /** main3 run on bombus: index T from 424999.5 to 429999.5, σ from −3250 to −1000. Default off. */
  showAkFsZerosT425kS3250: boolean;
  /** main3 run on bombus: index T from 429999.5 to 434999.5, σ from −3250 to −1000. Default off. */
  showAkFsZerosT430kS3250: boolean;
  /** main3 run on bombus: index T from 434999.5 to 440000.5, σ from −3250 to −1000. Default off. */
  showAkFsZerosT435kS3250: boolean;
  /** main3 run on bombus: index T from 419999.5 to 424999.5, σ from −5500 to −3250. Default off. */
  showAkFsZerosT420kS5500: boolean;
  /** main3 run on bombus: index T from 424999.5 to 429999.5, σ from −5500 to −3250. Default off. */
  showAkFsZerosT425kS5500: boolean;
  /** main3 run on bombus: index T from 429999.5 to 434999.5, σ from −5500 to −3250. Default off. */
  showAkFsZerosT430kS5500: boolean;
  /** main3 run on bombus: index T from 434999.5 to 440000.5, σ from −5500 to −3250. Default off. */
  showAkFsZerosT435kS5500: boolean;
  /** main3 run on bombus: index T from 419999.5 to 424999.5, σ from −7750 to −5500. Default off. */
  showAkFsZerosT420kS7750: boolean;
  /** main3 run on bombus: index T from 424999.5 to 429999.5, σ from −7750 to −5500. Default off. */
  showAkFsZerosT425kS7750: boolean;
  /** main3 run on bombus: index T from 429999.5 to 434999.5, σ from −7750 to −5500. Default off. */
  showAkFsZerosT430kS7750: boolean;
  /** main3 run on bombus: index T from 434999.5 to 440000.5, σ from −7750 to −5500. Default off. */
  showAkFsZerosT435kS7750: boolean;
  /** main3 run on bombus: index T from 419999.5 to 424999.5, σ from −10000 to −7750. Default off. */
  showAkFsZerosT420kS10000: boolean;
  /** main3 run on bombus: index T from 424999.5 to 429999.5, σ from −10000 to −7750. Default off. */
  showAkFsZerosT425kS10000: boolean;
  /** main3 run on bombus: index T from 429999.5 to 434999.5, σ from −10000 to −7750. Default off. */
  showAkFsZerosT430kS10000: boolean;
  /** main3 run on bombus: index T from 434999.5 to 440000.5, σ from −10000 to −7750. Default off. */
  showAkFsZerosT435kS10000: boolean;
  /** main3 run on bombus: index T from 319999.5 to 339999.5, σ from −9000 to −4000. Default off. */
  showAkFsZerosT320kS9000: boolean;
  /** main3 run on bombus: index T from 299999.5 to 319999.5, σ from −5000 to −3400. Default off. */
  showAkFsZerosT300kS5000: boolean;
  /** main3 run on bombus: index T from 299999.5 to 319999.5, σ from −3400 to −1800. Default off. */
  showAkFsZerosT300kS3400: boolean;
  /** Finished top of the main3 σ −1800 to −200 column: index T from 319103.5 to 319999.5. Default off. The rest of that column is still running. */
  showAkFsZerosT319kS1800: boolean;
  /** main5 test on bombus: index T from 3949.5 to 3955.5, σ from −1 to 1. Default off. */
  showAkFsZerosMain5T3950: boolean;
  /**
   * Recomputed quarter of the main5 search, four contiguous blocks of index T
   * from the bottom of strip 44999 up to where the saved upper part begins.
   * σ from −1 to 1. Default off, and a reload leaves them off.
   */
  showAkFsZerosMain5Redo0: boolean;
  /** Second block of the recomputed quarter. See `showAkFsZerosMain5Redo0`. */
  showAkFsZerosMain5Redo1: boolean;
  /** Third block of the recomputed quarter. See `showAkFsZerosMain5Redo0`. */
  showAkFsZerosMain5Redo2: boolean;
  /** Fourth block of the recomputed quarter. See `showAkFsZerosMain5Redo0`. */
  showAkFsZerosMain5Redo3: boolean;
  /**
   * Upper part of the main5 search of strips 44999 to 45003: index T from
   * 44999.75 to 45003.5, σ from −1 to 1. The four redo rows cover the part
   * below it. Default off, and a reload leaves it off.
   */
  showAkFsZerosMain5T45000: boolean;
  /**
   * Finished columns of the v3 search that was stopped early. Strips 104552 to
   * 104999, index T from 104551.5 to 104999.5. Every strip has σ from −2700 to
   * −2150, and 306 of them also have σ from −2150 to −1600. Default off.
   */
  showAkFsZerosT105kS2700: boolean;
  /** main3 run on bombus: index T from 339999.5 to 359999.5, σ from −9000 to −4000. Default off. */
  showAkFsZerosT340kS9000: boolean;
  /** main3 run on bombus: index T from 359999.5 to 379999.5, σ from −9000 to −4000. Default off. */
  showAkFsZerosT360kS9000: boolean;
  /** main3 run on bombus: index T from 399999.5 to 419999.5, σ from −9000 to −4000. Default off. */
  showAkFsZerosT400kS9000: boolean;
  /** main3 run on bombus: index T from 379999.5 to 399999.5, σ from −9000 to −4000. Default off. */
  showAkFsZerosT380kS9000: boolean;
  /**
   * Separate σ ∈ [−500, −400] layer. Those zeros now live in the main
   * catalog, so this stays off and the bin is empty.
   */
  showSigmaNeg500ToNeg400: boolean;
  /**
   * Catalog in committed-scan.bin: T up to 4000, σ < −50, including the
   * zeros left of σ = −400. Default on.
   */
  showMainZeros: boolean;
  /**
   * f_N zeros for T from 4000 to 13000 above T = 0.173·|σ|^1.61 − 100.
   * Default off. A reload starts with only the main f(s) catalog.
   */
  showAboveCurveZeros: boolean;
  /**
   * Text beside a hovered zero: its σ and T, and the same for its twin.
   * The ring on the zero under the cursor stays either way. Default off.
   */
  showHoverInfo: boolean;
  /**
   * Print each Zero-sets region's zero count on the canvas: inside a grey
   * region when it fits, otherwise with a leader line from a column right of
   * σ = 2 (regions below T = 5000) or from beside the region. Default off.
   */
  showZeroSetCounts: boolean;
  /** R1ps view only: draw the packed R2ps zeros at σ ↦ 1 − σ. */
  showReflectedR2ps: boolean;
  /** Hunt-3 T ∈ [3975, 4000], σ < 0. Default off. */
  showT3975To4000SigmaLt0: boolean;
  /** Hunt-3 T ∈ [3975, 4000], σ ∈ [0, 1]. Default off. */
  showT3975To4000Sigma0To1: boolean;
  /** Hunt-3 T ∈ [3950, 3975), σ < 0. Default off. */
  showT3950To3975SigmaLt0: boolean;
  /** Hunt-3 T ∈ [3950, 3975), σ ∈ [0, 1]. Default off. */
  showT3950To3975Sigma0To1: boolean;
  /** Hunt-3 T ∈ [3925, 3950), σ < 0. Default off. */
  showT3925To3950SigmaLt0: boolean;
  /** Hunt-3 T ∈ [3925, 3950), σ ∈ [0, 1]. Default off. */
  showT3925To3950Sigma0To1: boolean;
  /** Hunt-3 T ∈ [3900, 3925), σ < 0. Default off. */
  showT3900To3925SigmaLt0: boolean;
  /** Hunt-3 T ∈ [3900, 3925), σ ∈ [0, 1]. Default off. */
  showT3900To3925Sigma0To1: boolean;
  /** Hunt-4 T ∈ [398.44, 3900], σ ∈ [−50, −10]. Default off. */
  showT398To3900SigmaNeg50ToNeg10: boolean;
  /** Hunt-5 T ∈ [398.44, 2537], σ ∈ [−10, 0]. Default off. The strip from −20 to −10 is in hunt 4. */
  showT398To3900SigmaNeg20To0: boolean;
  /** Arias's left-edge boundary of the positive-t zeros: −σ = 2.2·T^(2/3). */
  showAriasBoundary: boolean;
  /** σ = −0.81975 · t^{1/3}, drawn against the index T via t = I(T). */
  showImagCubeRootBoundary: boolean;
  /** main3's default window −0.9 t^{1/3} < σ < −0.5 t^{1/3}, both edges. Default off. */
  showScorerWindow: boolean;
  /**
   * Rightmost string of the {T} ≈ 0.58 braid,
   * σ(T) = −1.36032 T^0.498 (ln T)^0.710 + 0.2905 T^0.245 sin(4.837 √T + 0.592) − 3.389.
   * Default off.
   */
  showBraidCenter: boolean;
  /**
   * Leftmost f(s) strand with {T} near 1/4:
   * σ(T) = −0.81971 t^{1/3} + 1.2986 t^{1/6} − 0.277
   *        + 17400/(T+6000) sin(4.2 √T + 10 T^{0.14} − 2.78),
   * t = I(T). Default off.
   */
  showLeftStrand: boolean;
  /**
   * Leftmost f(s) strand with {T} near 3/4:
   * σ(T) = −0.81979 t^{1/3} − 1.2952 t^{1/6} − 1.037
   *        + 12300/(T+11000) sin(4.2 √T + 10 T^{0.14} + 0.30),
   * t = I(T). Default off.
   */
  showStrandThreeQuarter: boolean;
  /** σ = −0.81975·t^{1/3} − 1.3·t^{1/6} − 0.57, drawn against the index T. */
  showImagCubeRootSeriesBoundary: boolean;
  /**
   * Theorem 5 main terms −σ = C* t^{1/3} + D* t^{1/6} + E*,
   * C* = 0.81974, D* = 1.30445, E* = 0.57973, drawn against the index T.
   */
  showTheorem5Boundary: boolean;
  /** ρ_N^{(ν)} for both resonances, N = 1, …, 4000. */
  showTheorem5Points: boolean;
  /**
   * Kuznetsov's eq. (37) points s_{N,±} for the Scorer zeros z_1, z_2, z_3
   * (Table 2 of Siegel_function_2), N = 1, …, 4000.
   */
  showScorerExpansionPoints: boolean;
  /** Computed left-most Scorer zeros (the z₁ family), both resonances. */
  showScorerZeros: boolean;
  /**
   * Siegel's average real part of the zeros up to height t,
   * σ = −log 2 / log(t/2πe), drawn against the index T via t = I(T). Default off.
   */
  showAverageRealPart: boolean;
  /** T-average post-process visibility + filter threshold on |f|. */
  showTAverages: boolean;
  tAveragesThresh: number;
  /** Highlight row: int(T) + frac slider (0–9999 = 0.0000–0.9999). */
  showTRowHighlight: boolean;
  tRowIntT: number;
  tRowFracPos: number;
  /** Scan floor overlay: max(1, piBoundaryT(σ) − 50). */
  showScanFloor: boolean;
  /** Negative-t (R1nak) zeros ridge overlay: cyan curve σ*(T)=π·I(T)/(2·ln(⌊T⌋+½)),
   *  the locus that holds all the t<0 zeros. */
  showNegTZerosRidge: boolean;
  /** Segment post-process overlay. */
  showSegmentPostProc: boolean;
  segTTol: number;
  segSigmaGap: number;
  segMinPts: number;
  /** Segment refinement overlay. */
  showSegmentRefine: boolean;
  refineNSamples: number;
  refineSigmaDelta: number;
  /** Y-axis display mode: T (raw) or fracT (fractional part only). */
  yAxisMode: "T" | "fracT";
  /** Labels of the raw-T Y axis: T, or t = I(T) in scientific notation. frac(T) has no t. */
  imaginaryUnits: ImaginaryUnits;
  /** Depth-mode contrast curve (gamma). Brightness range is auto-fit to the
   * data's log10(depth) span; this is the gamma exponent on top:
   *   goodness = ((logMax − log10(d)) / (logMax − logMin))^depthLogScale
   * γ=1 linear; γ<1 stretches the bright end; γ>1 stretches the dark end.
   * Range 0.1..5; default 1. (Field kept named `depthLogScale` for backward
   * compatibility with persisted state from the prior log-scale semantics.) */
  depthLogScale: number;
};

/** Single-slot dataset model. The legacy slot-B path is gone. */
export type ScanSlot = "A";

/** Default state used when nothing is restored. v1 small demo range. */
export const DEFAULT_STATE: ZerosOfFSerializableState = {
  harvestFamily: "siegel",
  scan: {
    variant: "R1ak",
    branch: "pos",
    ridgeRange: false,
    tMin: 1,
    tMax: 300,
    sigmaMin: -100,
    sigmaMax: -20,
    linesPerSigma: 30,
    linesPerSigmaAdaptive: false,
    samplesPerT: 1000,
    bisectionIters: 8,
    algorithm: "sign-change",
    acceptDepth: 0.0005,
    seed: 42,
  },
  display: {
    showCriticalStripGuides: false,
    colorMode: "spectrum",
    spectrumStyle: "stark",
    spectrumFeather: 0.015,
    colorTheme: "black",
    backgroundDefaultName: "scan_default3-post-proc.csv",
    stripMode: false,
    planeMode: false,
    showZeroCountBoxes: false,
    zeroCountBackend: "local",
    circlesMode: false,
    showZetaZeros: false,
    showZetaChampions: false,
    showAriasSolo: false,
    showIntegerTGrid: false,
    showPhaseHeatmap: false,
    heatmapFamily: "legAngle",
    heatmapRForm: "ak",
    heatmapDensitySigma: 50,
    heatmapDensityT: 50,
    heatmapTilesT: 1,
    heatmapBrightness: 0,
    showBgLegRatio: false,
    showBgLegFoldBack: false,
    showBgLegFoldOut: false,
    showBgSum1R1ak: false,
    showBgSum1R1akV1: false,
    showBgLegRakFolded: false,
    showBgLegRpsFolded: false,
    showBgSum1R1ps: false,
    backgroundOpacity: 0.05,
    backgroundSizeMult: 1.0,
    magThresh: Number.MAX_VALUE,
    magThreshMax: Number.MAX_VALUE,
    fracTRangeMin: 0,
    fracTRangeMax: 1,
    fracTRangeMode: "between",
    fracTQuarterEnabled: false,
    fracTQuarters: { ...DEFAULT_FRAC_T_QUARTERS },
    fracTTwinNudge: false,
    fracTFilterKind: "range",
    fracTJustOne: 0,
    fracTJustOneDigits: 3,
    displayView: "rangeFracT",
    fracT3dDepth: 0.4,
    orbitYawDeg: 35,
    orbitPitchDeg: 22,
    showScanRect: false,
    showBoundary: false,
    showPaulsBoundary: false,
    showFracTSliceBoundary: false,
    showFracTClosedBoundary: false,
    showFracTFourierBoundary: false,
    showFracTSmoothApBoundary: false,
    showAkZerosSigmaGtNeg50: false,
    showAkFsZerosT20k: false,
    showAkFsZerosT100k: false,
    showAkFsZerosT300k: false,
    showAkFsZerosT12k: false,
    showAkFsZerosT25k: false,
    showAkFsZerosT30k: false,
    showAkFsZerosT35k: false,
    showAkFsZerosT40k: false,
    showAkFsZerosT45k: false,
    showAkFsZerosT150k: false,
    showAkFsZerosT160k: false,
    showAkFsZerosT170k: false,
    showAkFsZerosT180k: false,
    showAkFsZerosT190k: false,
    showAkFsZerosT150kS1000: false,
    showAkFsZerosT155kS1000: false,
    showAkFsZerosT160kS1000: false,
    showAkFsZerosT165kS1000: false,
    showAkFsZerosT170kS1000: false,
    showAkFsZerosT175kS1000: false,
    showAkFsZerosT180kS1000: false,
    showAkFsZerosT185kS1000: false,
    showAkFsZerosT190kS1000: false,
    showAkFsZerosT195kS1000: false,
    showAkFsZerosT420kS3250: false,
    showAkFsZerosT425kS3250: false,
    showAkFsZerosT430kS3250: false,
    showAkFsZerosT435kS3250: false,
    showAkFsZerosT420kS5500: false,
    showAkFsZerosT425kS5500: false,
    showAkFsZerosT430kS5500: false,
    showAkFsZerosT435kS5500: false,
    showAkFsZerosT420kS7750: false,
    showAkFsZerosT425kS7750: false,
    showAkFsZerosT430kS7750: false,
    showAkFsZerosT435kS7750: false,
    showAkFsZerosT420kS10000: false,
    showAkFsZerosT425kS10000: false,
    showAkFsZerosT430kS10000: false,
    showAkFsZerosT435kS10000: false,
    showAkFsZerosT320kS9000: false,
    showAkFsZerosT300kS5000: false,
    showAkFsZerosT300kS3400: false,
    showAkFsZerosT319kS1800: false,
    showAkFsZerosMain5T3950: false,
    showAkFsZerosMain5Redo0: false,
    showAkFsZerosMain5Redo1: false,
    showAkFsZerosMain5Redo2: false,
    showAkFsZerosMain5Redo3: false,
    showAkFsZerosMain5T45000: false,
    showAkFsZerosT105kS2700: false,
    showAkFsZerosT340kS9000: false,
    showAkFsZerosT360kS9000: false,
    showAkFsZerosT400kS9000: false,
    showAkFsZerosT380kS9000: false,
    showSigmaNeg500ToNeg400: false,
    showMainZeros: true,
    showAboveCurveZeros: false,
    showHoverInfo: false,
    showZeroSetCounts: false,
    showReflectedR2ps: false,
    showT3975To4000SigmaLt0: false,
    showT3975To4000Sigma0To1: false,
    showT3950To3975SigmaLt0: false,
    showT3950To3975Sigma0To1: false,
    showT3925To3950SigmaLt0: false,
    showT3925To3950Sigma0To1: false,
    showT3900To3925SigmaLt0: false,
    showT3900To3925Sigma0To1: false,
    showT398To3900SigmaNeg50ToNeg10: false,
    showT398To3900SigmaNeg20To0: false,
    showAriasBoundary: false,
    showImagCubeRootBoundary: false,
    showScorerWindow: false,
    showBraidCenter: false,
    showLeftStrand: false,
    showStrandThreeQuarter: false,
    showImagCubeRootSeriesBoundary: false,
    showTheorem5Boundary: false,
    showTheorem5Points: false,
    showScorerExpansionPoints: false,
    showScorerZeros: false,
    showAverageRealPart: false,
    showTAverages: false,
    tAveragesThresh: 0.003,
    showTRowHighlight: false,
    tRowIntT: 100,
    tRowFracPos: 0,
    showScanFloor: false,
    showNegTZerosRidge: false,
    showSegmentPostProc: false,
    segTTol: 0.002,
    segSigmaGap: 0.10,
    segMinPts: 1,
    showSegmentRefine: false,
    refineNSamples: 10,
    refineSigmaDelta: 0.1,
    yAxisMode: "T",
    imaginaryUnits: "T",
    depthLogScale: 1,
  },
  backendId: "local",
  workersHint: 0, // 0 = auto (use hardwareConcurrency cap)
  activeScanId: null,
  view: { panX: 0, panY: 0, zoom: 1 },
};
