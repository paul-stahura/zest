import {
  DEFAULT_SPECTRUM_FEATHER,
  fadeSpectrumRgb,
  quarterSpectrumCss,
  quarterSpectrumHex,
  quarterSpectrumRgb,
  quarterSpectrumThemeHex,
  spectrumCss,
  spectrumHex,
  spectrumRgb,
  spectrumThemeHex,
} from "@/features/zeros-of-f/fracToHue";
import type { ZerosColorTheme } from "@/features/zeros-of-f/types";

function hsvSaturation(rgb: [number, number, number]): number {
  const max = Math.max(...rgb);
  return max === 0 ? 0 : (max - Math.min(...rgb)) / max;
}

describe("quarter-band spectrum on the white backdrop", () => {
  it("fills the quarters with scarlet, gold, royal blue, and emerald", () => {
    expect(quarterSpectrumHex(0.125, DEFAULT_SPECTRUM_FEATHER, "white")).toBe(0xf0141e);
    expect(quarterSpectrumHex(0.375, DEFAULT_SPECTRUM_FEATHER, "white")).toBe(0xf7a600);
    expect(quarterSpectrumHex(0.625, DEFAULT_SPECTRUM_FEATHER, "white")).toBe(0x0066ff);
    expect(quarterSpectrumHex(0.875, DEFAULT_SPECTRUM_FEATHER, "white")).toBe(0x00b140);
  });

  it("marks 0/1, ¼, ½, and ¾ with charcoal, orange, hot pink, and cyan", () => {
    expect(quarterSpectrumCss(0, DEFAULT_SPECTRUM_FEATHER, "white")).toBe("#3b3f4a");
    expect(quarterSpectrumCss(1, DEFAULT_SPECTRUM_FEATHER, "white")).toBe("#3b3f4a");
    expect(quarterSpectrumCss(0.25, DEFAULT_SPECTRUM_FEATHER, "white")).toBe("#ff6d00");
    expect(quarterSpectrumCss(0.5, DEFAULT_SPECTRUM_FEATHER, "white")).toBe("#ff2e93");
    expect(quarterSpectrumCss(0.75, DEFAULT_SPECTRUM_FEATHER, "white")).toBe("#00aed0");
  });

  it("keeps every blend into the ¼, ½, and ¾ marks vivid rather than grey", () => {
    for (const mark of [0.25, 0.5, 0.75]) {
      for (let k = -40; k <= 40; k++) {
        const rgb: [number, number, number] = quarterSpectrumRgb(
          mark + (k / 40) * 0.016,
          DEFAULT_SPECTRUM_FEATHER,
          "white",
        );
        expect(hsvSaturation(rgb)).toBeGreaterThan(0.55);
      }
    }
  });

  it("gives curves both palettes so they can switch with the theme", () => {
    const colors: Record<ZerosColorTheme, number> = quarterSpectrumThemeHex(0.375, DEFAULT_SPECTRUM_FEATHER);
    expect(colors).toEqual({ black: 0xffff00, white: 0xf7a600 });
  });
});

describe("fade spectrum", () => {
  it("puts pure blue, red, yellow, and green on the quarter marks, navy at 0.08, and sky blue at 0.89", () => {
    expect(spectrumCss(0, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#0040ff");
    expect(spectrumCss(0.08, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#0f0981");
    expect(spectrumCss(0.25, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#ff0000");
    expect(spectrumCss(0.5, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#ffff00");
    expect(spectrumCss(0.75, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#00ff00");
    expect(spectrumCss(0.89, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe("#5cd2ff");
  });

  it("passes through orange halfway from red to yellow and lime halfway from yellow to green", () => {
    expect(spectrumHex(0.375, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe(0xff8000);
    expect(spectrumHex(0.625, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe(0x80ff00);
  });

  it("repeats every unit of {T}", () => {
    for (const frac of [0, 0.04, 0.3, 0.81, 0.97]) {
      const color: number = spectrumHex(frac, "fade", DEFAULT_SPECTRUM_FEATHER, "black");
      expect(spectrumHex(frac + 1, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe(color);
      expect(spectrumHex(frac - 3, "fade", DEFAULT_SPECTRUM_FEATHER, "black")).toBe(color);
    }
  });

  it("ignores the feather and draws the same colors on both backdrops", () => {
    for (const frac of [0.04, 0.125, 0.3, 0.6, 0.81, 0.95]) {
      const colors: Record<ZerosColorTheme, number> = spectrumThemeHex(frac, "fade", 0.2);
      expect(colors.white).toBe(colors.black);
      expect(colors.black).toBe(spectrumHex(frac, "fade", 0, "black"));
    }
  });

  it("keeps every channel in [0, 1] and moves smoothly, across the wrap at 1 too", () => {
    const steps = 4000;
    let lowest = Infinity;
    let highest = -Infinity;
    let biggestStep = 0;
    let previous: [number, number, number] = fadeSpectrumRgb(0);
    for (let i = 1; i <= steps; i++) {
      const color: [number, number, number] = fadeSpectrumRgb(i / steps);
      for (let channel = 0; channel < 3; channel++) {
        lowest = Math.min(lowest, color[channel]!);
        highest = Math.max(highest, color[channel]!);
        biggestStep = Math.max(biggestStep, Math.abs(color[channel]! - previous[channel]!));
      }
      previous = color;
    }
    expect(lowest).toBeGreaterThanOrEqual(0);
    expect(highest).toBeLessThanOrEqual(1 + 1e-12);
    expect(biggestStep).toBeLessThan(0.005);
  });

  it("leaves stark as the quarter-band spectrum with its feather and backdrop palette", () => {
    const themes: ZerosColorTheme[] = ["black", "white"];
    for (const theme of themes) {
      expect(spectrumRgb(0.26, "stark", 0.05, theme)).toEqual(quarterSpectrumRgb(0.26, 0.05, theme));
      expect(spectrumHex(0.125, "stark", DEFAULT_SPECTRUM_FEATHER, theme))
        .toBe(quarterSpectrumHex(0.125, DEFAULT_SPECTRUM_FEATHER, theme));
    }
  });
});
