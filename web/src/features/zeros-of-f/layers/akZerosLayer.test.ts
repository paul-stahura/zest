import * as THREE from "three";

import { inkRgb } from "@/features/zeros-of-f/colorTheme";
import { fadeSpectrumRgb } from "@/features/zeros-of-f/fracToHue";
import { AkZerosLayer } from "@/features/zeros-of-f/layers/akZerosLayer";
import type { ZerosColorTheme } from "@/features/zeros-of-f/types";
import type { AkZerosPoints } from "@/shared/io/akZerosBin";

function sampleZeros(): AkZerosPoints {
  return {
    sigma: Float64Array.from([-600.5, -1200.25, -2000]),
    t: Float64Array.from([45000.1, 45000.4, 45000.8]),
  };
}

function visitedColors(layer: AkZerosLayer): number[][] {
  const colors: number[][] = [];
  layer.visitHoverPoints((_sigma, _T, _x, _y, _z, r, g, b) => {
    colors.push([r, g, b]);
  }, null);
  return colors;
}

/** The ink as the layer's Float32 color buffer stores it. */
function storedInk(theme: ZerosColorTheme): number[] {
  return inkRgb(theme).map((channel) => Math.fround(channel));
}

describe("AkZerosLayer", () => {
  it("draws every zero in the backdrop's ink under grayscale, white on black and near-black on white", async () => {
    const fetchZeros = vi.fn((_url: string) => Promise.resolve(sampleZeros()));
    const layer = new AkZerosLayer(new THREE.Group(), "all", "/zeros-of-f/sample.bin", { fetchZeros });
    layer.setColorMode("grayscale");
    layer.setVisible(true);
    await vi.waitFor(() => {
      expect(layer.acceptsHover()).toBe(true);
    });
    expect(fetchZeros).toHaveBeenCalledWith("/zeros-of-f/sample.bin");
    expect(visitedColors(layer)).toEqual([storedInk("black"), storedInk("black"), storedInk("black")]);

    layer.setColorTheme("white");

    expect(visitedColors(layer)).toEqual([storedInk("white"), storedInk("white"), storedInk("white")]);
    layer.dispose();
  });

  it("recolors every zero with the fade spectrum when the style switches to fade", async () => {
    const fetchZeros = vi.fn((_url: string) => Promise.resolve(sampleZeros()));
    const layer = new AkZerosLayer(new THREE.Group(), "all", "/zeros-of-f/sample.bin", { fetchZeros });
    layer.setVisible(true);
    await vi.waitFor(() => {
      expect(layer.acceptsHover()).toBe(true);
    });
    const fade: number[][] = Array.from(sampleZeros().t, (T) =>
      fadeSpectrumRgb(T - Math.floor(T)).map((channel) => Math.fround(channel)));
    expect(visitedColors(layer)).not.toEqual(fade);

    layer.setSpectrumStyle("fade");

    expect(visitedColors(layer)).toEqual(fade);
    layer.dispose();
  });
});
