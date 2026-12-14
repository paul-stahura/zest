import { act } from "react";
import { createRoot } from "react-dom/client";

import {
  BIG_SIGMA_DISPLAY_ACCORDION_OPTIONS,
  buildDisplayAccordionControls,
  buildToolboxSections,
  type ToolboxBuildArgs,
} from "@/features/zeros-of-f/controls/toolboxSections";
import {
  DEFAULT_SPECTRUM_FEATHER,
  quarterSpectrumCss,
} from "@/features/zeros-of-f/fracToHue";
import { inkCss, readableCss } from "@/features/zeros-of-f/colorTheme";
import { DEFAULT_STATE, type DisplayControlsState, type ZerosTabViewMode } from "@/features/zeros-of-f/types";
import { fracTFourierBoundaryLabel } from "@/shared/math/zerosOfF/fracTFourierBoundary";
import { fracTSmoothApBoundaryLabel } from "@/shared/math/zerosOfF/fracTSmoothApBoundary";
import { fracTClosedBoundaryLabel, fracTSliceBoundaryLabel } from "@/shared/math/zerosOfF/fracTSliceBoundary";
import { zeroSetClearPatch } from "@/features/zeros-of-f/zeroSetGrid";
import { ZERO_SET_REGIONS } from "@/features/zeros-of-f/zeroSetRegions";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  configurable: true,
  value: true,
});

function noop(): void {
}

function args(overrides: Partial<ToolboxBuildArgs> = {}): ToolboxBuildArgs {
  return {
    backendDisplayName: "Local",
    backendId: "local",
    harvestFamily: "siegel",
    onHarvestFamilyChange: noop,
    display: DEFAULT_STATE.display,
    isPaused: false,
    isRefining: false,
    isRunning: false,
    lastError: null,
    onBackendChange: noop,
    onCancelRefine: noop,
    onComputeSegmentPostProc: noop,
    onComputeTAverages: noop,
    onForceRunZeroCount: noop,
    onStopZeroCount: noop,
    onExportZeroCountCsv: noop,
    isZeroCountRunning: false,
    onComputeTRowHighlight: noop,
    onClearDisplay: noop,
    onDisplayChange: noop,
    onPause: noop,
    onResume: noop,
    onScanChange: noop,
    onStartRefine: noop,
    onStop: noop,
    onWorkersHintChange: noop,
    progress: { linesDone: 0, linesTotal: 0, pointsRecorded: 0 },
    progressRowsPerMinute: null,
    refineProgress: { done: 0, total: 0 },
    scan: DEFAULT_STATE.scan,
    scanActivity: null,
    scanStartedAt: null,
    workersActive: 4,
    workersCap: 8,
    workersHint: 0,
    ...overrides,
  };
}

describe("buildToolboxSections", () => {
  it("exposes the f(s) dropdown at the very top, then Display, Display Misc, Boundaries, {T} fit a, p, the frac(T) histogram, Toggles, and Zero sets", () => {
    const sections = buildToolboxSections(args());
    expect(sections.map((section) => section.id)).toEqual([
      "harvest-family",
      "display",
      "display-misc",
      "boundaries",
      "frac-t-slice-coeff",
      "frac-t-histogram",
      "toggles",
      "overlay-sets",
    ]);

    const sumSections = buildToolboxSections(args({ tabViewMode: "sum" }));
    expect(sumSections.map((section) => section.id)).toEqual([
      "harvest-family",
      "sum-controls",
      "display",
      "display-misc",
      "boundaries",
      "frac-t-slice-coeff",
      "frac-t-histogram",
      "toggles",
      "overlay-sets",
    ]);
  });

  it("orders Zero sets after every other accordion, since the dock sorts by order", () => {
    const sections = buildToolboxSections(args({ tabViewMode: "sum" }));
    const zeroSets = sections.find((section) => section.id === "overlay-sets");
    const otherOrders: number[] = sections
      .filter((section) => section.bare !== true && section.id !== "overlay-sets")
      .map((section) => section.order ?? 0);
    expect(zeroSets?.title).toBe("Zero sets");
    expect(zeroSets?.order).toBeGreaterThan(Math.max(...otherOrders));
  });

  it("puts Display Misc right under Display in every layout, with Clear all, then the view toggle, the Y-axis dropdown, imaginary units, Background color, and the zero-count toggle where Zero-sets regions are drawn", () => {
    const axisAndBackdrop: string[] = [
      "display-misc-clear-all",
      "zeros-sum-view-toggle",
      "y-axis-mode",
      "imaginary-units-toggle",
      "color-theme-toggle",
    ];
    const layouts: { layout: ToolboxBuildArgs; miscControls: string[] }[] = [
      { layout: args(), miscControls: [...axisAndBackdrop, "show-zero-set-counts"] },
      { layout: args({ tabViewMode: "sum" }), miscControls: axisAndBackdrop },
      { layout: args({ harvestFamily: "r1ps" }), miscControls: axisAndBackdrop },
    ];
    for (const { layout, miscControls } of layouts) {
      const sections = buildToolboxSections(layout);
      const ids: string[] = sections.map((section) => section.id);
      const display = sections.find((section) => section.id === "display");
      const misc = sections.find((section) => section.id === "display-misc");
      const laterOrders: number[] = sections
        .slice(ids.indexOf("display-misc") + 1)
        .map((section) => section.order ?? 0);
      expect(ids.indexOf("display-misc")).toBe(ids.indexOf("display") + 1);
      expect(misc?.title).toBe("Display Misc");
      expect(misc?.order).toBeGreaterThan(display?.order ?? Infinity);
      expect(misc?.order).toBeLessThan(Math.min(...laterOrders));
      expect(misc?.controls?.map((control) => control.id)).toEqual(miscControls);
      expect(display?.controls?.some((control) => control.id === "y-axis-mode")).toBe(false);
      expect(ids).not.toContain("color-theme");
    }
  });

  it("starts the view toggle on zeros view and reports sum view through onTabViewModeChange", () => {
    const onTabViewModeChange = vi.fn<(mode: ZerosTabViewMode) => void>();
    const control = buildToolboxSections(args({ onTabViewModeChange }))
      .find((section) => section.id === "display-misc")
      ?.controls?.find((row) => row.id === "zeros-sum-view-toggle");
    if (control?.kind !== "custom") throw new Error("view toggle was not found");
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => {
        root.render(control.render());
      });
      expect(host.textContent).toBe("zeros viewsum view");
      const checkbox = host.querySelector("input");
      if (checkbox === null) throw new Error("toggle checkbox was not rendered");
      expect(checkbox.checked).toBe(false);
      act(() => {
        checkbox.click();
      });
      expect(onTabViewModeChange).toHaveBeenCalledWith("sum");
    } finally {
      act(() => {
        root.unmount();
      });
    }
  });

  it("starts Background color on black and reports white through onDisplayChange", () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const sections = buildToolboxSections(args({ onDisplayChange }));
    const control = sections
      .find((section) => section.id === "display-misc")
      ?.controls?.find((row) => row.id === "color-theme-toggle");
    if (control?.kind !== "custom") throw new Error("Background color toggle was not found");
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => {
        root.render(control.render());
      });
      expect(host.textContent).toBe("Background colorblackwhite");
      const checkbox = host.querySelector("input");
      if (checkbox === null) throw new Error("toggle checkbox was not rendered");
      expect(checkbox.checked).toBe(false);
      act(() => {
        checkbox.click();
      });
      expect(onDisplayChange).toHaveBeenCalledWith({ colorTheme: "white" });
    } finally {
      act(() => {
        root.unmount();
      });
    }
  });

  it("starts imaginary units on T and reports t through onDisplayChange", () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const sections = buildToolboxSections(args({ onDisplayChange }));
    const control = sections
      .find((section) => section.id === "display-misc")
      ?.controls?.find((row) => row.id === "imaginary-units-toggle");
    if (control?.kind !== "custom") throw new Error("imaginary units toggle was not found");
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => {
        root.render(control.render());
      });
      expect(host.textContent).toBe("imaginary unitsTt");
      const checkbox = host.querySelector("input");
      if (checkbox === null) throw new Error("toggle checkbox was not rendered");
      expect(checkbox.checked).toBe(false);
      act(() => {
        checkbox.click();
      });
      expect(onDisplayChange).toHaveBeenCalledWith({ imaginaryUnits: "t" });
    } finally {
      act(() => {
        root.unmount();
      });
    }
  });

  it("clears every zero set from the Display Misc button", () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const control = buildToolboxSections(args({ onDisplayChange }))
      .find((section) => section.id === "display-misc")
      ?.controls?.find((row) => row.id === "display-misc-clear-all");
    if (control?.kind !== "action") throw new Error("Clear all was not found");
    expect(control.label).toBe("Clear all");
    control.run();
    expect(onDisplayChange).toHaveBeenCalledWith(zeroSetClearPatch(ZERO_SET_REGIONS));
  });

  it("starts display zero counts for each region off and reports it through onDisplayChange", () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const control = buildToolboxSections(args({ onDisplayChange }))
      .find((section) => section.id === "display-misc")
      ?.controls?.find((row) => row.id === "show-zero-set-counts");
    if (control?.kind !== "toggle") throw new Error("zero-count toggle was not found");
    expect(control.label).toBe("display zero counts for each region");
    expect(control.value).toBe(false);
    control.onChange(true);
    expect(onDisplayChange).toHaveBeenCalledWith({ showZeroSetCounts: true });
  });

  it("offers imaginary units and the zero-count toggle only for the raw T axis, and only the view toggle and Background color in 3D", () => {
    const miscIds = (display: DisplayControlsState): string[] | undefined =>
      buildToolboxSections(args({ display }))
        .find((section) => section.id === "display-misc")
        ?.controls?.map((control) => control.id);
    expect(miscIds({ ...DEFAULT_STATE.display, yAxisMode: "fracT" })).toEqual([
      "display-misc-clear-all",
      "zeros-sum-view-toggle",
      "y-axis-mode",
      "color-theme-toggle",
    ]);
    expect(miscIds({ ...DEFAULT_STATE.display, displayView: "fracT3d" })).toEqual([
      "display-misc-clear-all",
      "zeros-sum-view-toggle",
      "color-theme-toggle",
    ]);
  });

  it("starts Display open and every other titled accordion closed", () => {
    const layouts: ToolboxBuildArgs[] = [
      args(),
      args({ tabViewMode: "sum" }),
      args({ harvestFamily: "r1ps" }),
    ];
    for (const layout of layouts) {
      const accordions = buildToolboxSections(layout).filter((section) => section.bare !== true);
      expect(accordions.map((section) => section.id)).toContain("display");
      for (const section of accordions) {
        expect({ id: section.id, collapsed: section.defaultCollapsed === true }).toEqual({
          id: section.id,
          collapsed: section.id !== "display",
        });
      }
    }
  });

  it("puts the Display dropdown first, then just-one above the range slider", () => {
    const sections = buildToolboxSections(args());
    const display = sections.find((section) => section.id === "display");
    if (display?.controls === undefined) throw new Error("display section was not found");
    const ids = display.controls.map((control) => control.id);
    expect(ids[0]).toBe("display-view");
    expect(ids.indexOf("spectrum-feather")).toBeGreaterThan(ids.indexOf("color-mode"));
    expect(ids.indexOf("spectrum-feather") + 1).toBe(ids.indexOf("spectrum-bar-inline"));
    expect(ids.indexOf("frac-t-just-one-digits")).toBeLessThan(ids.indexOf("frac-t-just-one"));
    expect(ids.indexOf("frac-t-just-one")).toBeLessThan(ids.indexOf("frac-t-range"));
    const feather = display.controls.find((control) => control.id === "spectrum-feather");
    expect(feather).toMatchObject({
      kind: "number",
      label: "Feather the spectrum colors",
      value: DEFAULT_SPECTRUM_FEATHER,
    });
    const view = display.controls.find((control) => control.id === "display-view");
    expect(view).toMatchObject({ kind: "select", label: "Display" });
    if (view?.kind !== "select") throw new Error("display-view is not a select");
    expect(view.options).toEqual([
      { label: "all zeros with an exact {T}", value: "exactFracT" },
      { label: "all zeros within a range of {T}", value: "rangeFracT" },
      { label: "3D representation", value: "fracT3d" },
    ]);
  });

  it("shows the digits radios only for exact {T}", () => {
    const range = buildToolboxSections(args());
    const rangeDisplay = range.find((section) => section.id === "display");
    if (rangeDisplay?.controls === undefined) throw new Error("display section was not found");
    const hidden = rangeDisplay.controls.find((control) => control.id === "frac-t-just-one-digits");
    if (hidden?.kind !== "custom") throw new Error("digits control is not custom");
    expect(hidden.render()).toBeNull();

    const exact = buildToolboxSections(args({
      display: { ...DEFAULT_STATE.display, displayView: "exactFracT" },
    }));
    const exactDisplay = exact.find((section) => section.id === "display");
    if (exactDisplay?.controls === undefined) throw new Error("display section was not found");
    const shown = exactDisplay.controls.find((control) => control.id === "frac-t-just-one-digits");
    if (shown?.kind !== "custom") throw new Error("digits control is not custom");
    expect(shown.render()).not.toBeNull();
  });

  it("shows the depth slider only in the 3D display mode", () => {
    const range = buildToolboxSections(args());
    const rangeDisplay = range.find((section) => section.id === "display");
    if (rangeDisplay?.controls === undefined) throw new Error("display section was not found");
    expect(rangeDisplay.controls.some((control) => control.id === "frac-t-3d-depth")).toBe(false);

    const threeD = buildToolboxSections(args({
      display: { ...DEFAULT_STATE.display, displayView: "fracT3d" },
    }));
    const threeDDisplay = threeD.find((section) => section.id === "display");
    if (threeDDisplay?.controls === undefined) throw new Error("display section was not found");
    expect(threeDDisplay.controls.some((control) => control.id === "frac-t-3d-depth")).toBe(true);
  });

  it("keeps the Color by dropdown on Display", () => {
    const sections = buildToolboxSections(args());
    const display = sections.find((section) => section.id === "display");
    if (display?.controls === undefined) throw new Error("display section was not found");
    const color = display.controls.find((control) => control.id === "color-mode");
    expect(color).toMatchObject({ kind: "select", label: "Color by" });
    if (color?.kind !== "select") throw new Error("color-mode is not a select");
    expect(color.options).toEqual([
      { label: "Spectrum (frac T)", value: "spectrum" },
      { label: "Grayscale", value: "grayscale" },
    ]);
    expect(display.controls.some((control) => control.id === "mag-thresh")).toBe(false);
    expect(display.controls.some((control) => control.id === "mag-thresh-max")).toBe(false);
  });

  it("puts the spectrum switch right under Color by, with the feather slider only under stark", () => {
    const stark = buildToolboxSections(args()).find((section) => section.id === "display");
    const fade = buildToolboxSections(args({
      display: { ...DEFAULT_STATE.display, spectrumStyle: "fade" },
    })).find((section) => section.id === "display");
    if (stark?.controls === undefined || fade?.controls === undefined) {
      throw new Error("display section was not found");
    }
    const starkIds: string[] = stark.controls.map((control) => control.id);
    const fadeIds: string[] = fade.controls.map((control) => control.id);
    const starkColorBy = starkIds.indexOf("color-mode");
    const fadeColorBy = fadeIds.indexOf("color-mode");
    expect(starkIds.slice(starkColorBy, starkColorBy + 4)).toEqual([
      "color-mode",
      "spectrum-style-toggle",
      "spectrum-feather",
      "spectrum-bar-inline",
    ]);
    expect(fadeIds.slice(fadeColorBy, fadeColorBy + 3)).toEqual([
      "color-mode",
      "spectrum-style-toggle",
      "spectrum-bar-inline",
    ]);
    expect(fadeIds).not.toContain("spectrum-feather");
  });

  it("starts the spectrum switch on stark and reports fade through onDisplayChange", () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const control = buildToolboxSections(args({ onDisplayChange }))
      .find((section) => section.id === "display")
      ?.controls?.find((row) => row.id === "spectrum-style-toggle");
    if (control?.kind !== "custom") throw new Error("spectrum switch was not found");
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => {
        root.render(control.render());
      });
      expect(host.textContent).toBe("spectrumstarkfade");
      const checkbox = host.querySelector("input");
      if (checkbox === null) throw new Error("toggle checkbox was not rendered");
      expect(checkbox.checked).toBe(false);
      act(() => {
        checkbox.click();
      });
      expect(onDisplayChange).toHaveBeenCalledWith({ spectrumStyle: "fade" });
    } finally {
      act(() => {
        root.unmount();
      });
    }
  });

  it("hides the spectrum switch and the feather under grayscale", () => {
    const display = buildToolboxSections(args({
      display: { ...DEFAULT_STATE.display, colorMode: "grayscale" },
    })).find((section) => section.id === "display");
    if (display?.controls === undefined) throw new Error("display section was not found");
    const ids: string[] = display.controls.map((control) => control.id);
    expect(ids).not.toContain("spectrum-style-toggle");
    expect(ids).not.toContain("spectrum-feather");
  });

  it("colors the {T} boundary labels with the fade spectrum under fade", () => {
    const boundaries = buildToolboxSections(args({
      display: { ...DEFAULT_STATE.display, spectrumStyle: "fade" },
    })).find((section) => section.id === "boundaries");
    if (boundaries?.controls === undefined) throw new Error("boundaries section was not found");
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-slice-boundary")).toMatchObject({
      kind: "toggle",
      activeLabelColor: "#0040ff",
    });
  });

  it("puts the boundary-curve toggles in the Boundaries accordion", () => {
    const sections = buildToolboxSections(args());
    const display = sections.find((section) => section.id === "display");
    if (display?.controls === undefined) throw new Error("display section was not found");
    expect(display.controls.some((control) => control.id === "show-arias-boundary")).toBe(false);
    const boundaries = sections.find((section) => section.id === "boundaries");
    if (boundaries?.controls === undefined) throw new Error("boundaries section was not found");
    expect(boundaries.title).toBe("Boundaries");
    const ids = boundaries.controls.map((control) => control.id);
    expect(ids).toEqual([
      "show-braid-center",
      "show-left-strand",
      "show-strand-three-quarter",
      "show-pauls-boundary",
      "show-frac-t-slice-boundary",
      "show-frac-t-closed-boundary",
      "show-frac-t-fourier-boundary",
      "show-frac-t-smooth-ap-boundary",
      "show-boundary",
      "show-arias-boundary",
      "show-imag-cube-root-boundary",
      "show-scorer-window",
      "show-imag-cube-root-series-boundary",
      "show-theorem5-boundary",
      "show-theorem5-points",
      "show-scorer-expansion-points",
      "show-scorer-zeros",
      "show-average-real-part",
    ]);
    expect(boundaries.controls[0]).toMatchObject({
      kind: "toggle",
      id: "show-braid-center",
      activeLabelColor: "#39ff14",
      alignedLines: {
        lead: "braid σ(T) = ",
        lines: [
          "−1.36032 T^0.498 (ln T)^0.710",
          "+ 0.2905 T^0.245 sin(4.837 √T + 0.592) − 3.389",
        ],
      },
    });
    expect(boundaries.controls[0]).not.toHaveProperty("labelColor");
    expect(boundaries.controls[1]).toMatchObject({
      kind: "toggle",
      id: "show-left-strand",
      activeLabelColor: "#19fcb1",
      alignedLines: {
        lead: "left strand ",
        lines: [
          "σ(T) = −0.81971 t^1/3 + 1.2986 t^1/6",
          "− 0.277 + 17400/(T+6000)",
          "× sin(4.2 √T + 10 T^0.14 − 2.78), t = I(T)",
        ],
      },
    });
    expect(boundaries.controls[2]).toMatchObject({
      kind: "toggle",
      id: "show-strand-three-quarter",
      activeLabelColor: "#fcb819",
      alignedLines: {
        lead: "strand 3/4 ",
        lines: [
          "σ(T) = −0.81979 t^1/3 − 1.2952 t^1/6",
          "− 1.037 + 12300/(T+11000)",
          "× sin(4.2 √T + 10 T^0.14 + 0.30), t = I(T)",
        ],
      },
    });
    expect(boundaries.controls.find((control) => control.id === "show-pauls-boundary")).toMatchObject({
      kind: "toggle",
      label: "T = 0.173 · |σ|^{1.61}",
      activeLabelColor: "#ffb347",
    });
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-slice-boundary")).toMatchObject({
      kind: "toggle",
      label: "{T} boundary",
      activeLabelColor: quarterSpectrumCss(0, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-slice-boundary")).not.toHaveProperty("labelColor");
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-closed-boundary")).toMatchObject({
      kind: "toggle",
      label: "{T} formula",
      activeLabelColor: quarterSpectrumCss(0, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-closed-boundary")).not.toHaveProperty("labelColor");
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-fourier-boundary")).toMatchObject({
      kind: "toggle",
      label: "{T} Fourier",
      activeLabelColor: quarterSpectrumCss(0, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-fourier-boundary")).not.toHaveProperty("labelColor");
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-smooth-ap-boundary")).toMatchObject({
      kind: "toggle",
      label: "T = a(ϑ) · |σ|^{p(ϑ)}",
      activeLabelColor: quarterSpectrumCss(0, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(boundaries.controls.find((control) => control.id === "show-frac-t-smooth-ap-boundary")).not.toHaveProperty("labelColor");
    expect(boundaries.controls.find((control) => control.id === "show-boundary")).toMatchObject({
      kind: "toggle",
      label: "π-boundary: T = ((|σ| + 2π)/π)^(1/0.62)",
      activeLabelColor: "#ff5577",
    });
    expect(boundaries.controls.find((control) => control.id === "show-arias-boundary")).toMatchObject({
      kind: "toggle",
      label: "Arias: −σ = 2.2 · T^(2/3)",
      activeLabelColor: "#33d6ff",
    });
    expect(boundaries.controls.find((control) => control.id === "show-imag-cube-root-boundary")).toMatchObject({
      kind: "toggle",
      label: "σ = −0.81975 · t^(1/3)",
      activeLabelColor: "#ccff66",
    });
    expect(boundaries.controls.find((control) => control.id === "show-scorer-window")).toMatchObject({
      kind: "toggle",
      label: "Scorer line −0.9 t^(1/3) < σ < −0.5 t^(1/3)",
      activeLabelColor: "#66aaff",
    });
    expect(boundaries.controls.find((control) => control.id === "show-imag-cube-root-series-boundary")).toMatchObject({
      kind: "toggle",
      label: "σ = −0.81975 · t^(1/3) − 1.3 · t^(1/6) − 0.57",
      activeLabelColor: inkCss(1),
    });
    expect(boundaries.controls.find((control) => control.id === "show-theorem5-boundary")).toMatchObject({
      kind: "toggle",
      label: "Thm 5: −σ = 0.81974·t^(1/3) + 1.30445·t^(1/6) + 0.57973",
      activeLabelColor: "#ff44dd",
    });
    expect(boundaries.controls.find((control) => control.id === "show-theorem5-points")).toMatchObject({
      kind: "toggle",
      label: "ρ_N^(ν), both resonances, N = 1…4000",
      activeLabelColor: "#ffd24a",
    });
    expect(boundaries.controls.find((control) => control.id === "show-scorer-expansion-points")).toMatchObject({
      kind: "toggle",
      label: "s_N,± (eq. 37), n = 1, 2, 3, N = 1…4000",
      activeLabelColor: "#ffd24a",
    });
    expect(boundaries.controls.find((control) => control.id === "show-scorer-zeros")).toMatchObject({
      kind: "toggle",
      label: "Left-most Scorer zeros (computed), both resonances, T up to 13000",
      activeLabelColor: "#ffd24a",
    });
    expect(boundaries.controls.find((control) => control.id === "show-average-real-part")).toMatchObject({
      kind: "toggle",
      label: "average real part σ = −log 2 / log(t/2πe)",
      activeLabelColor: "#b388ff",
      value: false,
    });
    const moved = buildToolboxSections(args({
      display: {
        ...DEFAULT_STATE.display,
        fracTJustOne: 0.047,
        showFracTSliceBoundary: true,
        showFracTClosedBoundary: true,
        showFracTFourierBoundary: true,
        showFracTSmoothApBoundary: true,
      },
    }));
    const movedBoundaries = moved.find((section) => section.id === "boundaries");
    if (movedBoundaries?.controls === undefined) throw new Error("boundaries section was not found");
    expect(movedBoundaries.controls.find((control) => control.id === "show-frac-t-slice-boundary")).toMatchObject({
      kind: "toggle",
      label: fracTSliceBoundaryLabel(0.047),
      activeLabelColor: quarterSpectrumCss(0.047, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(movedBoundaries?.controls.find((control) => control.id === "show-frac-t-closed-boundary")).toMatchObject({
      kind: "toggle",
      label: fracTClosedBoundaryLabel(0.047),
      activeLabelColor: quarterSpectrumCss(0.047, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(movedBoundaries?.controls.find((control) => control.id === "show-frac-t-fourier-boundary")).toMatchObject({
      kind: "toggle",
      label: fracTFourierBoundaryLabel(0.047),
      activeLabelColor: quarterSpectrumCss(0.047, DEFAULT_SPECTRUM_FEATHER),
    });
    expect(movedBoundaries?.controls.find((control) => control.id === "show-frac-t-smooth-ap-boundary")).toMatchObject({
      kind: "toggle",
      label: fracTSmoothApBoundaryLabel(0.047),
      activeLabelColor: quarterSpectrumCss(0.047, DEFAULT_SPECTRUM_FEATHER),
    });
  });

  it("adds the loaded per-resonance counts to the Scorer zeros toggle", () => {
    const sections = buildToolboxSections(args({ scorerZeroCounts: { nu0: 399, nu1: 361 } }));
    const boundaries = sections.find((section) => section.id === "boundaries");
    if (boundaries?.controls === undefined) throw new Error("boundaries section was not found");

    expect(boundaries.controls.find((control) => control.id === "show-scorer-zeros")).toMatchObject({
      kind: "toggle",
      label: "Left-most Scorer zeros (computed), both resonances, T up to 13000: 399 gold, 361 blue",
    });
  });

  it("puts reflected R2ps, zeta zeros, and zeta champions in the Toggles accordion", () => {
    const r1ps = buildToolboxSections(args({ harvestFamily: "r1ps" }));
    const family = r1ps.find((section) => section.id === "harvest-family");
    expect(family?.controls?.map((control) => control.id)).toEqual(["harvest-family"]);
    const toggles = r1ps.find((section) => section.id === "toggles");
    expect(toggles).toMatchObject({ title: "Toggles", order: 3 });
    expect(toggles?.controls?.map((control) => control.id)).toEqual([
      "show-reflected-r2ps",
      "show-zeta-zeros",
      "show-zeta-champions",
    ]);
    expect(toggles?.controls?.[0]).toMatchObject({
      kind: "toggle",
      label: "reflected R2ps",
      labelColor: "#5aa0ff",
    });
    expect(toggles?.controls?.[1]).toMatchObject({
      label: "zeros of zeta",
      labelColor: "#FF00FF",
    });
    expect(toggles?.controls?.[2]).toMatchObject({
      label: "champions of zeta",
      labelColor: "#ff5252",
    });
    for (const familyId of ["siegel", "r2ps"] as const) {
      const sections = buildToolboxSections(args({ harvestFamily: familyId }));
      const section = sections.find((row) => row.id === "toggles");
      expect(section?.controls?.map((control) => control.id)).toEqual([
        "show-zeta-zeros",
        "show-zeta-champions",
      ]);
    }
    const siegel = buildToolboxSections(args({ harvestFamily: "siegel" }));
    expect(siegel.slice(-2).map((section) => section.id)).toEqual(["toggles", "overlay-sets"]);
    const r2ps = buildToolboxSections(args({ harvestFamily: "r2ps" }));
    expect(r2ps.slice(-1).map((section) => section.id)).toEqual(["toggles"]);
  });

  it("matches label colors to their marks on the white backdrop", () => {
    const white: DisplayControlsState = {
      ...DEFAULT_STATE.display,
      colorTheme: "white",
      fracTJustOne: 0.375,
      showFracTSliceBoundary: true,
    };
    const siegel = buildToolboxSections(args({ display: white }));
    const boundaries = siegel.find((section) => section.id === "boundaries");
    expect(boundaries?.controls?.find((control) => control.id === "show-frac-t-slice-boundary")).toMatchObject({
      activeLabelColor: "#f7a600",
    });
    expect(boundaries?.controls?.find((control) => control.id === "show-braid-center")).toMatchObject({
      activeLabelColor: readableCss("white", 0x39ff14),
    });
    expect(boundaries?.controls?.find((control) => control.id === "show-imag-cube-root-boundary")).toMatchObject({
      activeLabelColor: readableCss("white", 0xccff66),
    });
    const r1ps = buildToolboxSections(args({ harvestFamily: "r1ps", display: white }));
    const toggles = r1ps.find((section) => section.id === "toggles");
    expect(toggles?.controls?.find((control) => control.id === "show-reflected-r2ps")).toMatchObject({
      labelColor: "#4c87d7",
    });
  });

  it("puts the hover-info toggle in the Display section, off by default", () => {
    const sections = buildToolboxSections(args());
    const display = sections.find((section) => section.id === "display");
    const toggle = display?.controls?.find((control) => control.id === "show-zero-hover-info");
    expect(toggle).toMatchObject({
      label: "hover info (σ, T, twin)",
      value: false,
    });
    expect(display?.controls?.some((control) => control.id === "show-sigma-neg500-to-neg400")).toBe(false);
  });

  it("hides Siegel-only accordions when a hunt f(s) is selected", () => {
    const sections = buildToolboxSections(args({ harvestFamily: "r2ps" }));
    expect(sections.map((section) => section.id)).toEqual([
      "harvest-family",
      "display",
      "display-misc",
      "frac-t-histogram",
      "toggles",
    ]);
    const display = sections.find((section) => section.id === "display");
    if (display?.controls === undefined) throw new Error("display section was not found");
    expect(display.controls.some((control) => control.id === "show-sigma-neg500-to-neg400")).toBe(false);
  });

  it("does not offer drag .75–1, including while only .25–.50 is checked", () => {
    const options = { include3d: true };
    const q25 = buildDisplayAccordionControls({
      ...DEFAULT_STATE.display,
      fracTQuarterEnabled: true,
      fracTQuarters: { q0: false, q25: true, q50: false, q75: false },
    }, noop, options);
    expect(q25.some((control) => control.id === "frac-t-twin-drag")).toBe(false);
    const bigSigma = buildDisplayAccordionControls({
      ...DEFAULT_STATE.display,
      fracTQuarterEnabled: true,
      fracTQuarters: { q0: false, q25: true, q50: false, q75: false },
    }, noop, BIG_SIGMA_DISPLAY_ACCORDION_OPTIONS);
    expect(bigSigma.some((control) => control.id === "show-zero-hover-info")).toBe(false);
  });

  it("omits Y-axis, 3D, and the left-500 toggle for Big Sigma", () => {
    const controls = buildDisplayAccordionControls(
      DEFAULT_STATE.display,
      noop,
      BIG_SIGMA_DISPLAY_ACCORDION_OPTIONS,
    );
    const ids = controls.map((control) => control.id);
    expect(ids).toEqual([
      "display-view",
      "color-mode",
      "spectrum-bar-inline",
      "frac-t-just-one-digits",
      "frac-t-just-one",
      "frac-t-range",
      "frac-t-range-mode",
      "frac-t-quarter",
    ]);
    const view = controls.find((control) => control.id === "display-view");
    if (view?.kind !== "select") throw new Error("display-view is not a select");
    expect(view.options).toEqual([
      { label: "all zeros with an exact {T}", value: "exactFracT" },
      { label: "all zeros within a range of {T}", value: "rangeFracT" },
    ]);
  });

  it("defaults every Zero-sets accordion checkbox off", () => {
    expect(DEFAULT_STATE.display.showAkZerosSigmaGtNeg50).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT20k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT100k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT300k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT12k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT25k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT30k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT35k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT40k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT45k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT150k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT160k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT170k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT180k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT190k).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT150kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT155kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT160kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT165kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT170kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT175kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT180kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT185kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT190kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT195kS1000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT420kS3250).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT425kS3250).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT430kS3250).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT435kS3250).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT420kS5500).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT425kS5500).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT430kS5500).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT435kS5500).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT420kS7750).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT425kS7750).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT430kS7750).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT435kS7750).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT420kS10000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT425kS10000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT430kS10000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT435kS10000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT320kS9000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT300kS5000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT300kS3400).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT319kS1800).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5T3950).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5Redo0).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5Redo1).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5Redo2).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5Redo3).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosMain5T45000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT105kS2700).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT340kS9000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT360kS9000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT400kS9000).toBe(false);
    expect(DEFAULT_STATE.display.showAkFsZerosT380kS9000).toBe(false);
    expect(DEFAULT_STATE.display.showT3975To4000SigmaLt0).toBe(false);
    expect(DEFAULT_STATE.display.showT3975To4000Sigma0To1).toBe(false);
    expect(DEFAULT_STATE.display.showT3950To3975SigmaLt0).toBe(false);
    expect(DEFAULT_STATE.display.showT3950To3975Sigma0To1).toBe(false);
    expect(DEFAULT_STATE.display.showT3925To3950SigmaLt0).toBe(false);
    expect(DEFAULT_STATE.display.showT3925To3950Sigma0To1).toBe(false);
    expect(DEFAULT_STATE.display.showT3900To3925SigmaLt0).toBe(false);
    expect(DEFAULT_STATE.display.showT3900To3925Sigma0To1).toBe(false);
    expect(DEFAULT_STATE.display.showT398To3900SigmaNeg50ToNeg10).toBe(false);
    expect(DEFAULT_STATE.display.showT398To3900SigmaNeg20To0).toBe(false);
  });
});
