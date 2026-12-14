import type { ZerosColorTheme } from "@/features/zeros-of-f/types";

const BLACK_BACKDROP_HEX = 0x0b0d12;
/** The light chrome's `--surface-1`, so the plot and the toolbox share one off-white. */
const WHITE_BACKDROP_HEX = 0xf4f6fa;
const BLACK_INK_HEX = 0xffffff;
/** The light chrome's `--text`. */
const WHITE_INK_HEX = 0x111111;

/**
 * Brightest luminance a colored mark keeps on the white backdrop: about 3:1
 * contrast against it. Luminance squares the 0–1 channels as a cheap stand-in
 * for sRGB linearization, since spectrum dots are recolored by the million.
 */
const WHITE_MAX_LUMINANCE = 0.27;

/**
 * Pale golds, yellow, and lime darken to mustard and olive, so the white
 * backdrop draws vivid stand-ins instead: the white spectrum's gold, and a
 * green that stays green at 1px.
 */
const WHITE_STAND_INS: ReadonlyMap<number, number> = new Map([
  [0xffff00, 0xf7a600],
  [0xffd933, 0xf7a600],
  [0xffd24a, 0xf7a600],
  [0xf0c14b, 0xf7a600],
  [0xccff66, 0x34a400],
]);

const INK_RGB_VAR = "--zof-ink-rgb";
const BACKDROP_RGB_VAR = "--zof-backdrop-rgb";
/** Page-wide light chrome from index.css, shared with the main workspace's white background. */
const LIGHT_CHROME_CLASS = "light-theme";

function rgbTriple(hex: number): string {
  return `${String((hex >> 16) & 0xff)}, ${String((hex >> 8) & 0xff)}, ${String(hex & 0xff)}`;
}

function hexChannels(hex: number): [number, number, number] {
  return [((hex >> 16) & 0xff) / 255, ((hex >> 8) & 0xff) / 255, (hex & 0xff) / 255];
}

/** Plot background behind every layer. */
export function backdropHex(theme: ZerosColorTheme): number {
  return theme === "white" ? WHITE_BACKDROP_HEX : BLACK_BACKDROP_HEX;
}

/**
 * Lines, rings, and neutral dots drawn straight on the backdrop: white on
 * black, near-black on white. Colored marks keep their own colors.
 */
export function inkHex(theme: ZerosColorTheme): number {
  return theme === "white" ? WHITE_INK_HEX : BLACK_INK_HEX;
}

/** {@link inkHex} as 0–1 channels, for vertex colors. */
export function inkRgb(theme: ZerosColorTheme): [number, number, number] {
  return hexChannels(inkHex(theme));
}

/**
 * Factor that darkens a 0–1 color just enough to read on the white
 * backdrop, keeping its hue: neon green turns forest green. 1 for the black
 * theme and for colors that are already dark enough.
 */
function readableScale(theme: ZerosColorTheme, r: number, g: number, b: number): number {
  if (theme !== "white") return 1;
  const luminance = 0.2126 * r * r + 0.7152 * g * g + 0.0722 * b * b;
  return luminance > WHITE_MAX_LUMINANCE ? Math.sqrt(WHITE_MAX_LUMINANCE / luminance) : 1;
}

/**
 * Packed 0xRRGGBB that reads on the backdrop. On white, the pale golds and
 * lime get vivid stand-ins and other pale colors are darkened by
 * {@link readableScale}.
 */
export function readableHex(theme: ZerosColorTheme, hex: number): number {
  if (theme === "white") {
    const standIn = WHITE_STAND_INS.get(hex);
    if (standIn !== undefined) return standIn;
  }
  const [r, g, b] = hexChannels(hex);
  const scale = readableScale(theme, r, g, b);
  if (scale === 1) return hex;
  return (Math.round(r * scale * 255) << 16) | (Math.round(g * scale * 255) << 8) | Math.round(b * scale * 255);
}

/** {@link readableHex} as 0–1 channels, for hover readouts that match a dot. */
export function readableRgb(theme: ZerosColorTheme, hex: number): [number, number, number] {
  return hexChannels(readableHex(theme, hex));
}

/** {@link readableHex} for a 0–1 color, such as a forced dot tint. */
export function readableChannels(
  theme: ZerosColorTheme,
  rgb: readonly [number, number, number],
): [number, number, number] {
  const [r, g, b] = rgb;
  if (theme !== "white") return [r, g, b];
  return readableRgb(theme, (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255));
}

/** {@link readableHex} as CSS `#rrggbb`, for toolbox labels that match a mark. */
export function readableCss(theme: ZerosColorTheme, hex: number): string {
  return `#${readableHex(theme, hex).toString(16).padStart(6, "0")}`;
}

/**
 * CSS color for text and strokes drawn on the backdrop. The black theme
 * leaves the ink variable unset, so the color stays `blackRgb` there.
 * @param blackRgb "r, g, b" this mark uses in the black theme.
 */
export function inkCss(alpha: number, blackRgb = "255, 255, 255"): string {
  return `rgba(var(${INK_RGB_VAR}, ${blackRgb}), ${String(alpha)})`;
}

/**
 * CSS color for panels and halos that should match the backdrop.
 * @param blackRgb "r, g, b" this surface uses in the black theme.
 */
export function backdropCss(alpha: number, blackRgb: string): string {
  return `rgba(var(${BACKDROP_RGB_VAR}, ${blackRgb}), ${String(alpha)})`;
}

/**
 * Point the page at `theme`. White turns on the light chrome and sets the
 * ink and backdrop variables that {@link inkCss} and {@link backdropCss}
 * read. Black removes both, which is the state other tabs expect, so call
 * this with "black" when the tab closes.
 */
export function applyPageColorTheme(theme: ZerosColorTheme): void {
  const root = document.documentElement;
  const white = theme === "white";
  root.classList.toggle(LIGHT_CHROME_CLASS, white);
  if (white) {
    root.style.setProperty(INK_RGB_VAR, rgbTriple(WHITE_INK_HEX));
    root.style.setProperty(BACKDROP_RGB_VAR, rgbTriple(WHITE_BACKDROP_HEX));
  } else {
    root.style.removeProperty(INK_RGB_VAR);
    root.style.removeProperty(BACKDROP_RGB_VAR);
  }
}
