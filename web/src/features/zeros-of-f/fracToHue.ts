import type { SpectrumStyle, ZerosColorTheme } from "@/features/zeros-of-f/types";

/**
 * Non-linear no-wrap mapping of `frac(T) ∈ [0, 1]` to HSV hue, ported from the
 * Python reference (`_frac_to_hue` in `~/Documents/Zeros_of_f_of_s/zeros_of_f_v3speed.py`).
 *
 * Uses smoothstep × 0.84 so the spectrum stops at violet (hue ≈ 0.84) instead
 * of wrapping back to red — that's what makes the colour bar visually
 * non-cyclic. Saturation and value are both 1.0 to match matplotlib's `hsv`
 * colormap, which the Python preview bar samples.
 */
export function fracToHue(frac: number): number {
  const f = frac < 0 ? 0 : frac > 1 ? 1 : frac;
  const smooth = f * f * (3 - 2 * f);
  return 0.84 * smooth;
}

/** Packed 0xRRGGBB for a `{T}` so curves match the scatter spectrum. */
export function fracTSpectrumHex(frac: number): number {
  const [r, g, b] = hsvToRgb(fracToHue(frac), 1, 1);
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

/** CSS `#rrggbb` for toolbox labels that should match the spectrum curve. */
export function fracTSpectrumCss(frac: number): string {
  return `#${fracTSpectrumHex(frac).toString(16).padStart(6, "0")}`;
}

/** Standard HSV → RGB. h, s, v in [0, 1]. Returns RGB in [0, 1]. */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: return [v, t, p];
    case 1: return [q, v, p];
    case 2: return [p, v, t];
    case 3: return [p, q, v];
    case 4: return [t, p, v];
    default: return [v, p, q];
  }
}

/** Fixed secondary-band half-width around {0, 0.25, 0.5, 0.75} in zeros-of-f. */
export const SPECTRUM_SECONDARY_HALF_WIDTH = 0.0001;

/** Default transition feather around the quarter-mark secondary colors. */
export const DEFAULT_SPECTRUM_FEATHER = 0.015;

/** Slider upper bound for the quarter-band spectrum feather. */
export const MAX_SPECTRUM_FEATHER = 0.2;

/** Four wide primary quarter colors: (0, 0.25), (0.25, 0.5), (0.5, 0.75), (0.75, 1). */
const QUARTER_PRIMARIES: readonly [number, number, number][] = [
  [1, 0, 0],            // Pure vivid red    (#FF0000)
  [1, 1, 0],            // Pure vivid yellow (#FFFF00)
  [0, 128 / 255, 1],    // Electric blue     (#0080FF)
  [0, 1, 51 / 255],     // Neon green        (#00FF33)
];

/** Four narrow secondary colors at 0/1 (dark grey), 0.25, 0.50, and 0.75. */
const QUARTER_SECONDARIES: readonly [number, number, number][] = [
  [85 / 255, 85 / 255, 85 / 255],   // Dark grey     (#555555) at 0 / 1
  [1, 140 / 255, 0],                // Vivid orange  (#FF8C00) at 0.25
  [1, 0, 1],                        // Pure magenta  (#FF00FF) at 0.50
  [0, 1, 1],                        // Pure cyan     (#00FFFF) at 0.75
];

/**
 * White-backdrop primaries. Yellow is held at gold because any yellow dark
 * enough to read on the off-white turns olive.
 */
const WHITE_QUARTER_PRIMARIES: readonly [number, number, number][] = [
  [240 / 255, 20 / 255, 30 / 255],  // Scarlet       (#F0141E)
  [247 / 255, 166 / 255, 0],        // Gold          (#F7A600)
  [0, 102 / 255, 1],                // Royal blue    (#0066FF)
  [0, 177 / 255, 64 / 255],         // Emerald       (#00B140)
];

/**
 * White-backdrop secondaries. Each hue lies between its two neighbors' hues,
 * so the smoothstep blends stay vivid instead of passing through grey.
 */
const WHITE_QUARTER_SECONDARIES: readonly [number, number, number][] = [
  [59 / 255, 63 / 255, 74 / 255],   // Charcoal      (#3B3F4A) at 0 / 1
  [1, 109 / 255, 0],                // Orange        (#FF6D00) at 0.25
  [1, 46 / 255, 147 / 255],         // Hot pink      (#FF2E93) at 0.50
  [0, 174 / 255, 208 / 255],        // Cyan          (#00AED0) at 0.75
];

const QUARTER_PALETTES: Record<ZerosColorTheme, {
  primaries: readonly [number, number, number][];
  secondaries: readonly [number, number, number][];
}> = {
  black: { primaries: QUARTER_PRIMARIES, secondaries: QUARTER_SECONDARIES },
  white: { primaries: WHITE_QUARTER_PRIMARIES, secondaries: WHITE_QUARTER_SECONDARIES },
};

function smoothstep01(t: number): number {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  return u * u * (3 - 2 * u);
}

function quarterEdgeWeight(dist: number, halfWidth: number, feather: number): number {
  if (dist <= halfWidth) return 1;
  if (feather <= 0 || dist >= halfWidth + feather) return 0;
  return 1 - smoothstep01((dist - halfWidth) / feather);
}

/**
 * Clamp persisted or user-supplied feather into `[0, MAX_SPECTRUM_FEATHER]`.
 */
export function clampSpectrumFeather(feather: number): number {
  if (!Number.isFinite(feather)) return DEFAULT_SPECTRUM_FEATHER;
  return Math.max(0, Math.min(MAX_SPECTRUM_FEATHER, feather));
}

/**
 * Quarter-band spectrum RGB in `[0, 1]` for `frac ∈ [0, 1]`: four primary colors
 * across the four quarters and four narrow secondary colors at `0/1` (dark grey),
 * `0.25`, `0.50`, and `0.75`, blended with normalized smoothstep weights.
 * `theme` picks the palette drawn on that backdrop.
 */
export function quarterSpectrumRgb(
  frac: number,
  feather: number = DEFAULT_SPECTRUM_FEATHER,
  theme: ZerosColorTheme = "black",
  halfWidth: number = SPECTRUM_SECONDARY_HALF_WIDTH,
): [number, number, number] {
  const x = Number.isFinite(frac) ? (((frac % 1) + 1) % 1) : 0;
  const f = clampSpectrumFeather(feather);
  const q = Math.min(3, Math.floor(x * 4));
  const local = x - q * 0.25;
  const wL = quarterEdgeWeight(local, halfWidth, f);
  const wR = quarterEdgeWeight(0.25 - local, halfWidth, f);

  const aP = (1 - wL) * (1 - wR);
  const aL = wL * (1 - 0.5 * wR);
  const aR = wR * (1 - 0.5 * wL);

  const { primaries, secondaries } = QUARTER_PALETTES[theme];
  const pCol = primaries[q]!;
  const lCol = secondaries[q]!;
  const rCol = secondaries[(q + 1) % 4]!;

  return [
    aP * pCol[0] + aL * lCol[0] + aR * rCol[0],
    aP * pCol[1] + aL * lCol[1] + aR * rCol[1],
    aP * pCol[2] + aL * lCol[2] + aR * rCol[2],
  ];
}

/** Packed `0xRRGGBB` from {@link quarterSpectrumRgb} for `{T}` curves. */
export function quarterSpectrumHex(
  frac: number,
  feather: number = DEFAULT_SPECTRUM_FEATHER,
  theme: ZerosColorTheme = "black",
): number {
  const [r, g, b] = quarterSpectrumRgb(frac, feather, theme);
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

/** CSS `#rrggbb` from {@link quarterSpectrumRgb} for toolbox labels. */
export function quarterSpectrumCss(
  frac: number,
  feather: number = DEFAULT_SPECTRUM_FEATHER,
  theme: ZerosColorTheme = "black",
): string {
  return `#${quarterSpectrumHex(frac, feather, theme).toString(16).padStart(6, "0")}`;
}

/**
 * {@link quarterSpectrumHex} on both backdrops, for curves that hold both
 * colors and switch when the theme flips.
 */
export function quarterSpectrumThemeHex(
  frac: number,
  feather: number = DEFAULT_SPECTRUM_FEATHER,
): Record<ZerosColorTheme, number> {
  return {
    black: quarterSpectrumHex(frac, feather, "black"),
    white: quarterSpectrumHex(frac, feather, "white"),
  };
}

type Rgb255 = readonly [number, number, number];

/**
 * Fade spectrum stops, channels 0–255, sorted by `at` and starting at 0.
 * Pure blue, red, yellow, and green sit on the quarter marks; a navy dip
 * leads into red and a sky-blue rise leads back to blue.
 */
const FADE_STOPS: readonly { at: number; rgb: Rgb255 }[] = [
  { at: 0, rgb: [0, 64, 255] },       // Blue      (#0040FF)
  { at: 0.08, rgb: [15, 9, 129] },    // Navy      (#0F0981)
  { at: 0.25, rgb: [255, 0, 0] },     // Red       (#FF0000)
  { at: 0.5, rgb: [255, 255, 0] },    // Yellow    (#FFFF00)
  { at: 0.75, rgb: [0, 255, 0] },     // Green     (#00FF00)
  { at: 0.89, rgb: [92, 210, 255] },  // Sky blue  (#5CD2FF)
];

/** Width from fade stop `k` to the next, the last stop wrapping to the first one period on. */
function fadeGap(k: number): number {
  const next = k + 1 < FADE_STOPS.length ? FADE_STOPS[k + 1]!.at : 1 + FADE_STOPS[0]!.at;
  return next - FADE_STOPS[k]!.at;
}

/**
 * Per-channel slope at each fade stop for a periodic monotone cubic (the
 * PCHIP rule). The slope is zero wherever a channel peaks, bottoms out, or
 * goes flat, so no channel leaves 0–255 or ripples between two stops.
 */
const FADE_SLOPES: readonly Rgb255[] = FADE_STOPS.map((stop, k): Rgb255 => {
  const n = FADE_STOPS.length;
  const prev = (k + n - 1) % n;
  const hBefore = fadeGap(prev);
  const hAfter = fadeGap(k);
  const before = FADE_STOPS[prev]!.rgb;
  const after = FADE_STOPS[(k + 1) % n]!.rgb;
  const slope = (channel: 0 | 1 | 2): number => {
    const into = (stop.rgb[channel] - before[channel]) / hBefore;
    const out = (after[channel] - stop.rgb[channel]) / hAfter;
    if (into * out <= 0) return 0;
    const wInto = 2 * hAfter + hBefore;
    const wOut = hAfter + 2 * hBefore;
    return (wInto + wOut) / (wInto / into + wOut / out);
  };
  return [slope(0), slope(1), slope(2)];
});

/**
 * Fade spectrum RGB in `[0, 1]` for `frac`, periodic with period 1: one
 * smooth gradient through {@link FADE_STOPS}. It has no feather and draws
 * the same colors on both backdrops.
 */
export function fadeSpectrumRgb(frac: number): [number, number, number] {
  const x = Number.isFinite(frac) ? (((frac % 1) + 1) % 1) : 0;
  let k = FADE_STOPS.length - 1;
  while (FADE_STOPS[k]!.at > x) k -= 1;
  const next = (k + 1) % FADE_STOPS.length;
  const h = fadeGap(k);
  const u = (x - FADE_STOPS[k]!.at) / h;
  const ease = u * u * (3 - 2 * u);
  const leave = h * u * (1 - u) * (1 - u);
  const arrive = -h * u * u * (1 - u);
  const a = FADE_STOPS[k]!.rgb;
  const b = FADE_STOPS[next]!.rgb;
  const da = FADE_SLOPES[k]!;
  const db = FADE_SLOPES[next]!;
  return [
    (a[0] + (b[0] - a[0]) * ease + leave * da[0] + arrive * db[0]) / 255,
    (a[1] + (b[1] - a[1]) * ease + leave * da[1] + arrive * db[1]) / 255,
    (a[2] + (b[2] - a[2]) * ease + leave * da[2] + arrive * db[2]) / 255,
  ];
}

/**
 * Spectrum RGB in `[0, 1]` that the zeros-of-f marks use for `frac`. Stark
 * is {@link quarterSpectrumRgb} with `feather` in `theme`'s palette; fade is
 * {@link fadeSpectrumRgb}, which ignores both.
 */
export function spectrumRgb(
  frac: number,
  style: SpectrumStyle,
  feather: number,
  theme: ZerosColorTheme,
): [number, number, number] {
  return style === "fade" ? fadeSpectrumRgb(frac) : quarterSpectrumRgb(frac, feather, theme);
}

/** Packed `0xRRGGBB` from {@link spectrumRgb}, for `{T}` curves. */
export function spectrumHex(
  frac: number,
  style: SpectrumStyle,
  feather: number,
  theme: ZerosColorTheme,
): number {
  const [r, g, b] = spectrumRgb(frac, style, feather, theme);
  return (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
}

/** CSS `#rrggbb` from {@link spectrumRgb}, for toolbox labels. */
export function spectrumCss(
  frac: number,
  style: SpectrumStyle,
  feather: number,
  theme: ZerosColorTheme,
): string {
  return `#${spectrumHex(frac, style, feather, theme).toString(16).padStart(6, "0")}`;
}

/**
 * {@link spectrumHex} on both backdrops, for curves that hold both colors
 * and switch when the theme flips.
 */
export function spectrumThemeHex(
  frac: number,
  style: SpectrumStyle,
  feather: number,
): Record<ZerosColorTheme, number> {
  return {
    black: spectrumHex(frac, style, feather, "black"),
    white: spectrumHex(frac, style, feather, "white"),
  };
}
