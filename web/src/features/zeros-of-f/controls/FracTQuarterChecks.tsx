import type { ReactElement } from "react";

import { readableCss } from "@/features/zeros-of-f/colorTheme";
import { quarterSpectrumCss, spectrumHex } from "@/features/zeros-of-f/fracToHue";
import type { SpectrumStyle, ZerosColorTheme } from "@/features/zeros-of-f/types";
import type { FracTQuarterMask } from "@/shared/math/zerosOfF/fracTDisplayFilter";

import "./FracTRangeSlider.css";

const BOXES: readonly { id: keyof FracTQuarterMask; label: string; frac: number }[] = [
  { id: "q0", label: "0–.25", frac: 0.125 },
  { id: "q25", label: ".25–.50", frac: 0.375 },
  { id: "q50", label: ".50–.75", frac: 0.625 },
  { id: "q75", label: ".75–1", frac: 0.875 },
];

/**
 * Label color of the quarter checkbox holding `frac`. Stark: that quarter's
 * primary color on the current backdrop, with the feather ignored so the
 * label stays the main color of the quarter, not the mark color at its
 * edges. Fade: the pure color on the quarter's lower mark (blue, red,
 * yellow, or green), readable on the backdrop. A fading quarter has no main
 * color, and the middle of the first one is too dark to read on black.
 */
export function fracTQuarterLabelColor(
  frac: number,
  style: SpectrumStyle,
  theme: ZerosColorTheme,
): string {
  if (style === "fade") {
    return readableCss(theme, spectrumHex(Math.floor(frac * 4) / 4, "fade", 0, theme));
  }
  return quarterSpectrumCss(frac, 0, theme);
}

interface FracTQuarterChecksProps {
  enabled: boolean;
  quarters: FracTQuarterMask;
  spectrumStyle: SpectrumStyle;
  colorTheme: ZerosColorTheme;
  onEnabledChange(enabled: boolean): void;
  onQuartersChange(quarters: FracTQuarterMask): void;
}

/**
 * "only this band" plus one row of quarter checkboxes. Several boxes can
 * be on at once; the row remembers the checks while the master box is off.
 */
export function FracTQuarterChecks({
  enabled,
  quarters,
  spectrumStyle,
  colorTheme,
  onEnabledChange,
  onQuartersChange,
}: FracTQuarterChecksProps): ReactElement {
  return (
    <div className="zest-control">
      <label className="zest-frac-quarter-enable">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => {
            onEnabledChange(event.target.checked);
          }}
        />
        <span className="zest-label">only this band</span>
      </label>
      <div className="zest-frac-quarter-checks">
        {BOXES.map((box) => (
          <label key={box.id} className="zest-frac-quarter-check">
            <input
              type="checkbox"
              checked={quarters[box.id]}
              onChange={(event) => {
                onQuartersChange(withBox(quarters, box.id, event.target.checked));
              }}
            />
            <span style={{ color: fracTQuarterLabelColor(box.frac, spectrumStyle, colorTheme) }}>{box.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function withBox(
  quarters: FracTQuarterMask,
  id: keyof FracTQuarterMask,
  checked: boolean,
): FracTQuarterMask {
  return {
    q0: id === "q0" ? checked : quarters.q0,
    q25: id === "q25" ? checked : quarters.q25,
    q50: id === "q50" ? checked : quarters.q50,
    q75: id === "q75" ? checked : quarters.q75,
  };
}
