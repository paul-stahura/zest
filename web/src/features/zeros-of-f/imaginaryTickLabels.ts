import { indexToImag } from "@/shared/math/zetaEms";

/** "6.35 × 10⁴": two decimals unless neighbouring ticks would then read the same. */
const MIN_DECIMALS = 2;
/** A double holds about 16 significant digits, so more decimals would show only noise. */
const MAX_DECIMALS = 14;

/** Superscript forms of what toExponential writes after the "e". The plus sign is dropped. */
const SUPERSCRIPT: Readonly<Record<string, string>> = {
  "+": "",
  "-": "⁻",
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

/**
 * `value` as "X.XX × 10ʸ" with `decimals` digits after the point and the power in
 * superscript digits, so an SVG label needs no markup. Zero has no power and reads "0".
 */
export function formatScientific(value: number, decimals: number): string {
  if (value === 0) return "0";
  const [mantissa = "", power = ""] = value.toExponential(decimals).split("e");
  const raised = [...power].map((char) => SUPERSCRIPT[char] ?? char).join("");
  return `${mantissa.replace("-", "−")} × 10${raised}`;
}

/**
 * Scientific-notation labels for ascending tick values. Two decimals, unless
 * neighbouring ticks would then read the same, as they do zoomed in at large t;
 * then every tick gets as many more as it takes to tell them apart.
 */
export function scientificTickLabels(values: readonly number[]): string[] {
  let labels: string[] = values.map((value) => formatScientific(value, MIN_DECIMALS));
  for (let decimals = MIN_DECIMALS + 1; decimals <= MAX_DECIMALS && hasRepeats(labels); decimals++) {
    labels = values.map((value) => formatScientific(value, decimals));
  }
  return labels;
}

/**
 * Y-axis labels in t = I(T) for ticks at ascending index heights T ≥ 0, written
 * as {@link scientificTickLabels} writes them.
 */
export function imaginaryTickLabels(indices: readonly number[]): string[] {
  // A tick at T = 0 often comes out as −0, where indexToImag gives NaN instead of t = 0.
  return scientificTickLabels(indices.map((index) => (index === 0 ? 0 : indexToImag(index, false))));
}

function hasRepeats(labels: readonly string[]): boolean {
  return labels.some((label, i) => i > 0 && label === labels[i - 1]);
}
