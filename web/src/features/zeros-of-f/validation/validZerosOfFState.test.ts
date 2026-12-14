import { DEFAULT_STATE } from "@/features/zeros-of-f/types";
import { validZerosOfFState } from "@/features/zeros-of-f/validation/validZerosOfFState";
import { validate } from "@/shared/validation/types";

describe("validZerosOfFState display view", () => {
  it("backfills exact {T} from a saved just-one filter", () => {
    const display = { ...DEFAULT_STATE.display, fracTFilterKind: "justOne" as const };
    Reflect.deleteProperty(display, "displayView");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.displayView).toBe("exactFracT");
    expect(parsed.display.fracTFilterKind).toBe("justOne");
  });

  it("defaults the main-zeros checkbox on when the field is missing", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "showMainZeros");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showMainZeros).toBe(true);
  });

  it("defaults the above-curve checkbox off when the field is missing", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "showAboveCurveZeros");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showAboveCurveZeros).toBe(false);
  });

  it("defaults the hover-info toggle off when the field is missing", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "showHoverInfo");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showHoverInfo).toBe(false);
  });

  it("leaves the hover-info toggle off when an older save had it on", () => {
    const display = { ...DEFAULT_STATE.display, showZeroHoverInfo: true };
    Reflect.deleteProperty(display, "showHoverInfo");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showHoverInfo).toBe(false);
  });

  it("keeps an explicit main-zeros checkbox off", () => {
    const display = { ...DEFAULT_STATE.display, showMainZeros: false };
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showMainZeros).toBe(false);
  });

  it("defaults the T-band overlays off when the fields are missing", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "showT3900To3925SigmaLt0");
    Reflect.deleteProperty(display, "showT3975To4000Sigma0To1");
    Reflect.deleteProperty(display, "showT398To3900SigmaNeg50ToNeg10");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showT3900To3925SigmaLt0).toBe(false);
    expect(parsed.display.showT3975To4000Sigma0To1).toBe(false);
    expect(parsed.display.showT398To3900SigmaNeg50ToNeg10).toBe(false);
  });

  it("reads an older quarter radio as the matching checkboxes", () => {
    const display = { ...DEFAULT_STATE.display, fracTQuarterPreset: "q25" };
    Reflect.deleteProperty(display, "fracTQuarters");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.fracTQuarters).toEqual({
      q0: false,
      q25: true,
      q50: false,
      q75: false,
    });
  });

  it("keeps a saved row of quarter checkboxes", () => {
    const fracTQuarters = { q0: true, q25: false, q50: true, q75: false };
    const display = { ...DEFAULT_STATE.display, fracTQuarters };
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.fracTQuarters).toEqual(fracTQuarters);
  });

  it("defaults exact-{T} digits to 3 and spectrum feather to 0.015 when missing", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "fracTJustOneDigits");
    Reflect.deleteProperty(display, "spectrumFeather");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.fracTJustOneDigits).toBe(3);
    expect(parsed.display.spectrumFeather).toBe(0.015);
  });

  it("keeps a saved fade spectrum and falls back to stark when it is missing or unknown", () => {
    const fade = { ...DEFAULT_STATE.display, spectrumStyle: "fade" };
    const missing = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(missing, "spectrumStyle");
    const unknown = { ...DEFAULT_STATE.display, spectrumStyle: "rainbow" };
    expect(validate({ ...DEFAULT_STATE, display: fade }, validZerosOfFState).display.spectrumStyle).toBe("fade");
    expect(validate({ ...DEFAULT_STATE, display: missing }, validZerosOfFState).display.spectrumStyle).toBe("stark");
    expect(validate({ ...DEFAULT_STATE, display: unknown }, validZerosOfFState).display.spectrumStyle).toBe("stark");
  });

  it("keeps a saved white backdrop", () => {
    const display = { ...DEFAULT_STATE.display, colorTheme: "white" as const };
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.colorTheme).toBe("white");
  });

  it("falls back to the black backdrop when the theme is missing or unknown", () => {
    const missing = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(missing, "colorTheme");
    const unknown = { ...DEFAULT_STATE.display, colorTheme: "sepia" };
    expect(validate({ ...DEFAULT_STATE, display: missing }, validZerosOfFState).display.colorTheme).toBe("black");
    expect(validate({ ...DEFAULT_STATE, display: unknown }, validZerosOfFState).display.colorTheme).toBe("black");
  });

  it("keeps saved t units on the Y axis", () => {
    const display = { ...DEFAULT_STATE.display, imaginaryUnits: "t" as const };
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.imaginaryUnits).toBe("t");
  });

  it("falls back to T units when an older save has none or an unknown value", () => {
    const missing = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(missing, "imaginaryUnits");
    const unknown = { ...DEFAULT_STATE.display, imaginaryUnits: "Im s" };
    expect(validate({ ...DEFAULT_STATE, display: missing }, validZerosOfFState).display.imaginaryUnits).toBe("T");
    expect(validate({ ...DEFAULT_STATE, display: unknown }, validZerosOfFState).display.imaginaryUnits).toBe("T");
  });

  it("defaults missing overlay checkboxes off", () => {
    const display = { ...DEFAULT_STATE.display };
    Reflect.deleteProperty(display, "showAkZerosSigmaGtNeg50");
    Reflect.deleteProperty(display, "showAkFsZerosT20k");
    Reflect.deleteProperty(display, "showAkFsZerosT100k");
    Reflect.deleteProperty(display, "showAkFsZerosT300k");
    Reflect.deleteProperty(display, "showAkFsZerosT12k");
    Reflect.deleteProperty(display, "showAkFsZerosT25k");
    Reflect.deleteProperty(display, "showAkFsZerosT30k");
    Reflect.deleteProperty(display, "showAkFsZerosT35k");
    Reflect.deleteProperty(display, "showAkFsZerosT40k");
    Reflect.deleteProperty(display, "showAkFsZerosT45k");
    Reflect.deleteProperty(display, "showAkFsZerosT150k");
    Reflect.deleteProperty(display, "showAkFsZerosT160k");
    Reflect.deleteProperty(display, "showAkFsZerosT170k");
    Reflect.deleteProperty(display, "showAkFsZerosT180k");
    Reflect.deleteProperty(display, "showAkFsZerosT190k");
    Reflect.deleteProperty(display, "showAkFsZerosT150kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT155kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT160kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT165kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT170kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT175kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT180kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT185kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT190kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT195kS1000");
    Reflect.deleteProperty(display, "showAkFsZerosT420kS3250");
    Reflect.deleteProperty(display, "showAkFsZerosT425kS3250");
    Reflect.deleteProperty(display, "showAkFsZerosT430kS3250");
    Reflect.deleteProperty(display, "showAkFsZerosT435kS3250");
    Reflect.deleteProperty(display, "showAkFsZerosT420kS5500");
    Reflect.deleteProperty(display, "showAkFsZerosT425kS5500");
    Reflect.deleteProperty(display, "showAkFsZerosT430kS5500");
    Reflect.deleteProperty(display, "showAkFsZerosT435kS5500");
    Reflect.deleteProperty(display, "showAkFsZerosT420kS7750");
    Reflect.deleteProperty(display, "showAkFsZerosT425kS7750");
    Reflect.deleteProperty(display, "showAkFsZerosT430kS7750");
    Reflect.deleteProperty(display, "showAkFsZerosT435kS7750");
    Reflect.deleteProperty(display, "showAkFsZerosT420kS10000");
    Reflect.deleteProperty(display, "showAkFsZerosT425kS10000");
    Reflect.deleteProperty(display, "showAkFsZerosT430kS10000");
    Reflect.deleteProperty(display, "showAkFsZerosT435kS10000");
    Reflect.deleteProperty(display, "showAkFsZerosT320kS9000");
    Reflect.deleteProperty(display, "showAkFsZerosT300kS5000");
    Reflect.deleteProperty(display, "showAkFsZerosT300kS3400");
    Reflect.deleteProperty(display, "showAkFsZerosT319kS1800");
    Reflect.deleteProperty(display, "showAkFsZerosMain5T3950");
    Reflect.deleteProperty(display, "showAkFsZerosMain5Redo0");
    Reflect.deleteProperty(display, "showAkFsZerosMain5Redo1");
    Reflect.deleteProperty(display, "showAkFsZerosMain5Redo2");
    Reflect.deleteProperty(display, "showAkFsZerosMain5Redo3");
    Reflect.deleteProperty(display, "showAkFsZerosMain5T45000");
    Reflect.deleteProperty(display, "showAkFsZerosT105kS2700");
    Reflect.deleteProperty(display, "showAkFsZerosT340kS9000");
    Reflect.deleteProperty(display, "showAkFsZerosT360kS9000");
    Reflect.deleteProperty(display, "showAkFsZerosT400kS9000");
    Reflect.deleteProperty(display, "showAkFsZerosT380kS9000");
    Reflect.deleteProperty(display, "showImagCubeRootBoundary");
    Reflect.deleteProperty(display, "showScorerWindow");
    Reflect.deleteProperty(display, "showBraidCenter");
    Reflect.deleteProperty(display, "showLeftStrand");
    Reflect.deleteProperty(display, "showStrandThreeQuarter");
    Reflect.deleteProperty(display, "showImagCubeRootSeriesBoundary");
    Reflect.deleteProperty(display, "showTheorem5Boundary");
    Reflect.deleteProperty(display, "showTheorem5Points");
    Reflect.deleteProperty(display, "showScorerExpansionPoints");
    Reflect.deleteProperty(display, "showScorerZeros");
    Reflect.deleteProperty(display, "showAverageRealPart");
    Reflect.deleteProperty(display, "showZeroSetCounts");
    const parsed = validate({ ...DEFAULT_STATE, display }, validZerosOfFState);
    expect(parsed.display.showAkZerosSigmaGtNeg50).toBe(false);
    expect(parsed.display.showAkFsZerosT12k).toBe(false);
    expect(parsed.display.showAkFsZerosT25k).toBe(false);
    expect(parsed.display.showAkFsZerosT30k).toBe(false);
    expect(parsed.display.showAkFsZerosT35k).toBe(false);
    expect(parsed.display.showAkFsZerosT40k).toBe(false);
    expect(parsed.display.showAkFsZerosT45k).toBe(false);
    expect(parsed.display.showAkFsZerosT150k).toBe(false);
    expect(parsed.display.showAkFsZerosT160k).toBe(false);
    expect(parsed.display.showAkFsZerosT170k).toBe(false);
    expect(parsed.display.showAkFsZerosT180k).toBe(false);
    expect(parsed.display.showAkFsZerosT190k).toBe(false);
    expect(parsed.display.showAkFsZerosT150kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT155kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT160kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT165kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT170kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT175kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT180kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT185kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT190kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT195kS1000).toBe(false);
    expect(parsed.display.showAkFsZerosT420kS3250).toBe(false);
    expect(parsed.display.showAkFsZerosT425kS3250).toBe(false);
    expect(parsed.display.showAkFsZerosT430kS3250).toBe(false);
    expect(parsed.display.showAkFsZerosT435kS3250).toBe(false);
    expect(parsed.display.showAkFsZerosT420kS5500).toBe(false);
    expect(parsed.display.showAkFsZerosT425kS5500).toBe(false);
    expect(parsed.display.showAkFsZerosT430kS5500).toBe(false);
    expect(parsed.display.showAkFsZerosT435kS5500).toBe(false);
    expect(parsed.display.showAkFsZerosT420kS7750).toBe(false);
    expect(parsed.display.showAkFsZerosT425kS7750).toBe(false);
    expect(parsed.display.showAkFsZerosT430kS7750).toBe(false);
    expect(parsed.display.showAkFsZerosT435kS7750).toBe(false);
    expect(parsed.display.showAkFsZerosT420kS10000).toBe(false);
    expect(parsed.display.showAkFsZerosT425kS10000).toBe(false);
    expect(parsed.display.showAkFsZerosT430kS10000).toBe(false);
    expect(parsed.display.showAkFsZerosT435kS10000).toBe(false);
    expect(parsed.display.showAkFsZerosT320kS9000).toBe(false);
    expect(parsed.display.showAkFsZerosT300kS5000).toBe(false);
    expect(parsed.display.showAkFsZerosT300kS3400).toBe(false);
    expect(parsed.display.showAkFsZerosT319kS1800).toBe(false);
    expect(parsed.display.showAkFsZerosMain5T3950).toBe(false);
    expect(parsed.display.showAkFsZerosMain5Redo0).toBe(false);
    expect(parsed.display.showAkFsZerosMain5Redo1).toBe(false);
    expect(parsed.display.showAkFsZerosMain5Redo2).toBe(false);
    expect(parsed.display.showAkFsZerosMain5Redo3).toBe(false);
    expect(parsed.display.showAkFsZerosMain5T45000).toBe(false);
    expect(parsed.display.showAkFsZerosT105kS2700).toBe(false);
    expect(parsed.display.showAkFsZerosT340kS9000).toBe(false);
    expect(parsed.display.showAkFsZerosT360kS9000).toBe(false);
    expect(parsed.display.showAkFsZerosT400kS9000).toBe(false);
    expect(parsed.display.showAkFsZerosT380kS9000).toBe(false);
    expect(parsed.display.showImagCubeRootBoundary).toBe(false);
    expect(parsed.display.showScorerWindow).toBe(false);
    expect(parsed.display.showBraidCenter).toBe(false);
    expect(parsed.display.showLeftStrand).toBe(false);
    expect(parsed.display.showStrandThreeQuarter).toBe(false);
    expect(parsed.display.showImagCubeRootSeriesBoundary).toBe(false);
    expect(parsed.display.showTheorem5Boundary).toBe(false);
    expect(parsed.display.showTheorem5Points).toBe(false);
    expect(parsed.display.showScorerExpansionPoints).toBe(false);
    expect(parsed.display.showScorerZeros).toBe(false);
    expect(parsed.display.showAverageRealPart).toBe(false);
    expect(parsed.display.showZeroSetCounts).toBe(false);
  });

  it("keeps an explicit 3D view and forces the range filter", () => {
    const parsed = validate({
      ...DEFAULT_STATE,
      display: {
        ...DEFAULT_STATE.display,
        displayView: "fracT3d",
        fracTFilterKind: "justOne",
      },
    }, validZerosOfFState);
    expect(parsed.display.displayView).toBe("fracT3d");
    expect(parsed.display.fracTFilterKind).toBe("range");
  });

  it("defaults harvestFamily to Siegel when the field is missing", () => {
    const raw = { ...DEFAULT_STATE };
    Reflect.deleteProperty(raw, "harvestFamily");
    const parsed = validate(raw, validZerosOfFState);
    expect(parsed.harvestFamily).toBe("siegel");
  });
});
