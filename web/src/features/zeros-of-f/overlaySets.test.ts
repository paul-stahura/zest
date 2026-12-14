import fs from "node:fs";
import path from "node:path";

import { DEFAULT_STATE } from "@/features/zeros-of-f/types";
import { parseAkZerosBin, type AkZerosPoints } from "@/shared/io/akZerosBin";
import { parseCommittedScanBin } from "@/shared/io/committedScanBin";
import { imagToIndex, indexToImag } from "@/shared/math/zetaEms";
import {
  ABOVE_CURVE_COUNT,
  AK_FS_ZERO_ROWS,
  MAIN_ZEROS_COUNT,
  PACKED_OVERLAY_ROW_COUNTS,
  akFsZeroPatch,
  mainZerosLayerVisible,
  overlayRowChecked,
  overlayRowPatch,
  parseOverlayRowCounts,
  type AkFsZeroFlag,
} from "@/features/zeros-of-f/overlaySets";

describe("overlayRowPatch", () => {
  it("turns on one T×σ cell without enabling the others", () => {
    const next = { ...DEFAULT_STATE.display, ...overlayRowPatch("t3900To3925_sigmaLt0", true) };
    expect(overlayRowChecked(next, "t3900To3925_sigmaLt0")).toBe(true);
    expect(overlayRowChecked(next, "t3900To3925_sigma0To1")).toBe(false);
    expect(overlayRowChecked(next, "t3975To4000_sigmaLt0")).toBe(false);
    expect(overlayRowChecked(next, "akSigmaGtNeg50")).toBe(false);
    expect(overlayRowChecked(next, "t398To3900_sigmaNeg50ToNeg10")).toBe(false);
  });
});

describe("PACKED_OVERLAY_ROW_COUNTS", () => {
  it("has the last harvest counts, not zeros", () => {
    expect(PACKED_OVERLAY_ROW_COUNTS.t3975To4000_sigmaLt0).toBeGreaterThan(0);
    expect(PACKED_OVERLAY_ROW_COUNTS.akSigmaGtNeg50).toBeGreaterThan(0);
    expect(PACKED_OVERLAY_ROW_COUNTS.t398To3900_sigmaNeg50ToNeg10).toBe(501251);
    expect(PACKED_OVERLAY_ROW_COUNTS.t398To3900_sigmaNeg20To0).toBe(1131952);
  });
});

function binHeaderCount(name: string): number {
  const file = path.resolve(process.cwd(), "public/zeros-of-f", name);
  return fs.readFileSync(file).readUInt32LE(4);
}

function readPublicBin(name: string): ArrayBuffer {
  const bytes = fs.readFileSync(path.resolve(process.cwd(), "public/zeros-of-f", name));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function loadAkFsRow(flag: AkFsZeroFlag): { row: (typeof AK_FS_ZERO_ROWS)[number]; points: AkZerosPoints } {
  const row = AK_FS_ZERO_ROWS.find((item) => item.flag === flag);
  if (row === undefined) throw new Error(`missing ${flag} row`);
  const name = row.url.split("/").at(-1)!;
  const bytes = fs.readFileSync(path.resolve(process.cwd(), "public/zeros-of-f", name));
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return { row, points: parseAkZerosBin(copy) };
}

function pointsSpan(points: AkZerosPoints): { sigmaMin: number; sigmaMax: number; tMin: number; tMax: number } {
  let sigmaMin = Infinity;
  let sigmaMax = -Infinity;
  let tMin = Infinity;
  let tMax = -Infinity;
  for (let i = 0; i < points.t.length; i += 1) {
    sigmaMin = Math.min(sigmaMin, points.sigma[i]!);
    sigmaMax = Math.max(sigmaMax, points.sigma[i]!);
    tMin = Math.min(tMin, points.t[i]!);
    tMax = Math.max(tMax, points.t[i]!);
  }
  return { sigmaMin, sigmaMax, tMin, tMax };
}

describe("mainZerosLayerVisible", () => {
  it("hides the catalog only while the checkbox is off", () => {
    expect(mainZerosLayerVisible(true, true, true)).toBe(true);
    expect(mainZerosLayerVisible(true, true, false)).toBe(false);
    expect(mainZerosLayerVisible(false, true, false)).toBe(true);
    expect(mainZerosLayerVisible(true, false, false)).toBe(true);
  });
});

describe("committed catalog", () => {
  it("keeps the certified zeros and drops T below 8.2", () => {
    const file = path.resolve(process.cwd(), "public/zeros-of-f/committed-scan.bin");
    const bytes = fs.readFileSync(file);
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const points = parseCommittedScanBin(copy);
    expect(points.t.length).toBe(MAIN_ZEROS_COUNT);
    let below = 0;
    let leftOf500 = 0;
    for (let i = 0; i < points.t.length; i += 1) {
      if (points.t[i]! < 8) below += 1;
      if (points.sigma[i]! < -500) leftOf500 += 1;
    }
    expect(below).toBe(0);
    expect(leftOf500).toBe(128);
    const leftFile = path.resolve(process.cwd(), "public/zeros-of-f/sigma-neg500-to-neg400.bin");
    expect(fs.readFileSync(leftFile).readUInt32LE(4)).toBe(0);
  });

  it("holds every AK zero with σ ≤ −50", () => {
    const main = parseCommittedScanBin(readPublicBin("committed-scan.bin"));
    const ak = parseAkZerosBin(readPublicBin("ak-zeros.bin"));
    const akLeft: { sigma: number; t: number }[] = [];
    for (let i = 0; i < ak.t.length; i += 1) {
      if (ak.sigma[i]! <= -50) akLeft.push({ sigma: ak.sigma[i]!, t: ak.t[i]! });
    }
    const tMax = Math.max(...akLeft.map((zero) => zero.t));
    const nearby: { sigma: number; t: number }[] = [];
    for (let i = 0; i < main.t.length; i += 1) {
      if (main.t[i]! <= tMax + 1) nearby.push({ sigma: main.sigma[i]!, t: main.t[i]! });
    }
    const missing = akLeft.filter((zero) => !nearby.some((twin) => (
      Math.abs(twin.t - zero.t) < 1e-9 && Math.abs(twin.sigma - zero.sigma) < 1e-5
    )));
    expect(akLeft).toHaveLength(1999);
    expect(missing).toEqual([]);
  });
});

describe("AK f(s) catalogs", () => {
  it("flips one T-window checkbox", () => {
    const next = { ...DEFAULT_STATE.display, ...akFsZeroPatch("showAkFsZerosT20k", true) };
    expect(next.showAkFsZerosT20k).toBe(true);
    expect(next.showAkFsZerosT100k).toBe(false);
    expect(next.showAkFsZerosT300k).toBe(false);
    expect(next.showAkFsZerosT12k).toBe(false);
    expect(next.showAkFsZerosT25k).toBe(false);
    expect(next.showAkFsZerosT30k).toBe(false);
    expect(next.showAkFsZerosT35k).toBe(false);
    expect(next.showAkFsZerosT40k).toBe(false);
    expect(next.showAkFsZerosT45k).toBe(false);
    expect(next.showAkFsZerosT150k).toBe(false);
    expect(next.showAkFsZerosT160k).toBe(false);
    expect(next.showAkFsZerosT170k).toBe(false);
    expect(next.showAkFsZerosT180k).toBe(false);
    expect(next.showAkFsZerosT190k).toBe(false);
    expect(next.showAkFsZerosT150kS1000).toBe(false);
    expect(next.showAkFsZerosT155kS1000).toBe(false);
    expect(next.showAkFsZerosT160kS1000).toBe(false);
    expect(next.showAkFsZerosT165kS1000).toBe(false);
    expect(next.showAkFsZerosT170kS1000).toBe(false);
    expect(next.showAkFsZerosT175kS1000).toBe(false);
    expect(next.showAkFsZerosT180kS1000).toBe(false);
    expect(next.showAkFsZerosT185kS1000).toBe(false);
    expect(next.showAkFsZerosT190kS1000).toBe(false);
    expect(next.showAkFsZerosT195kS1000).toBe(false);
    expect(next.showAkFsZerosT420kS3250).toBe(false);
    expect(next.showAkFsZerosT425kS3250).toBe(false);
    expect(next.showAkFsZerosT430kS3250).toBe(false);
    expect(next.showAkFsZerosT435kS3250).toBe(false);
    expect(next.showAkFsZerosT420kS5500).toBe(false);
    expect(next.showAkFsZerosT425kS5500).toBe(false);
    expect(next.showAkFsZerosT430kS5500).toBe(false);
    expect(next.showAkFsZerosT435kS5500).toBe(false);
    expect(next.showAkFsZerosT420kS7750).toBe(false);
    expect(next.showAkFsZerosT425kS7750).toBe(false);
    expect(next.showAkFsZerosT430kS7750).toBe(false);
    expect(next.showAkFsZerosT435kS7750).toBe(false);
    expect(next.showAkFsZerosT420kS10000).toBe(false);
    expect(next.showAkFsZerosT425kS10000).toBe(false);
    expect(next.showAkFsZerosT430kS10000).toBe(false);
    expect(next.showAkFsZerosT435kS10000).toBe(false);
    expect(next.showAkFsZerosT320kS9000).toBe(false);
    expect(next.showAkFsZerosT300kS5000).toBe(false);
    expect(next.showAkFsZerosT300kS3400).toBe(false);
    expect(next.showAkFsZerosT319kS1800).toBe(false);
    expect(next.showAkFsZerosMain5T3950).toBe(false);
    expect(next.showAkFsZerosMain5Redo0).toBe(false);
    expect(next.showAkFsZerosMain5Redo1).toBe(false);
    expect(next.showAkFsZerosMain5Redo2).toBe(false);
    expect(next.showAkFsZerosMain5Redo3).toBe(false);
    expect(next.showAkFsZerosMain5T45000).toBe(false);
    expect(next.showAkFsZerosT105kS2700).toBe(false);
    expect(next.showAkFsZerosT340kS9000).toBe(false);
    expect(next.showAkFsZerosT360kS9000).toBe(false);
    expect(next.showAkFsZerosT400kS9000).toBe(false);
    expect(next.showAkFsZerosT380kS9000).toBe(false);
    expect(next.showAkZerosSigmaGtNeg50).toBe(false);
  });

  it("packs the first zero of the bombus main3 T=25000 run at index T = I⁻¹(t)", () => {
    const sourceSigma = -1520.7290336762992;
    const sourceT = 3926991606.9073973;
    const { row, points } = loadAkFsRow("showAkFsZerosT25k");
    expect(points.sigma.length).toBe(row.count);
    expect(points.sigma[0]).toBe(sourceSigma);
    expect(Math.abs(indexToImag(points.t[0]!, false) - sourceT) / sourceT).toBeLessThan(1e-15);
  });

  it("splits the bombus main3 T=25000 to 50000 run into five rows left of σ = -500", () => {
    const flags: readonly AkFsZeroFlag[] = [
      "showAkFsZerosT25k",
      "showAkFsZerosT30k",
      "showAkFsZerosT35k",
      "showAkFsZerosT40k",
      "showAkFsZerosT45k",
    ];
    let total = 0;
    for (const flag of flags) {
      const { row, points } = loadAkFsRow(flag);
      const span = pointsSpan(points);
      expect(points.sigma.length).toBe(row.count);
      total += points.sigma.length;
      // The run's left edge, −1.1·t^(1/3), reaches −2755 at its top strip, T = 50000.
      expect(span.sigmaMin).toBeGreaterThan(-2755);
      expect(span.sigmaMax).toBeLessThan(-500);
      expect(span.tMin).toBeGreaterThanOrEqual(row.tMin);
      expect(span.tMax).toBeLessThan(row.tMax);
    }
    expect(total).toBe(4827031);
  });

  it("packs the first zero of the bombus main3 T=150000 run at index T = I⁻¹(t)", () => {
    const sourceSigma = -4378.7297320920097;
    const sourceT = 141371671443.80264;
    const { row, points } = loadAkFsRow("showAkFsZerosT150k");
    expect(points.sigma.length).toBe(row.count);
    expect(points.sigma[0]).toBe(sourceSigma);
    expect(Math.abs(indexToImag(points.t[0]!, false) - sourceT) / sourceT).toBeLessThan(1e-15);
  });

  it("splits the bombus main3 T=150000 to 200000 run into five rows left of σ = -3000", () => {
    const flags: readonly AkFsZeroFlag[] = [
      "showAkFsZerosT150k",
      "showAkFsZerosT160k",
      "showAkFsZerosT170k",
      "showAkFsZerosT180k",
      "showAkFsZerosT190k",
    ];
    let total = 0;
    for (const flag of flags) {
      const { row, points } = loadAkFsRow(flag);
      const span = pointsSpan(points);
      expect(points.sigma.length).toBe(row.count);
      total += points.sigma.length;
      // The run's left edge, −1.1·t^(1/3), reaches −6942 at its top strip, T = 200000.
      expect(span.sigmaMin).toBeGreaterThan(-6942);
      expect(span.sigmaMax).toBeLessThan(-3000);
      expect(span.tMin).toBeGreaterThanOrEqual(row.tMin);
      expect(span.tMax).toBeLessThan(row.tMax);
    }
    expect(total).toBe(6879974);
  });

  it("packs the first zero right of σ = -3000 of the bombus main3 σ=-3000 to -1000 run at index T = I⁻¹(t)", () => {
    const sourceSigma = -2998.0868744501477;
    const sourceT = 141371805015.02631;
    const { row, points } = loadAkFsRow("showAkFsZerosT150kS1000");
    expect(points.sigma.length).toBe(row.count);
    expect(points.sigma[0]).toBe(sourceSigma);
    expect(Math.abs(indexToImag(points.t[0]!, false) - sourceT) / sourceT).toBeLessThan(1e-15);
  });

  it("splits the bombus main3 σ=-3000 to -1000 run into ten rows that start at σ = -3000", () => {
    const flags: readonly AkFsZeroFlag[] = [
      "showAkFsZerosT150kS1000",
      "showAkFsZerosT155kS1000",
      "showAkFsZerosT160kS1000",
      "showAkFsZerosT165kS1000",
      "showAkFsZerosT170kS1000",
      "showAkFsZerosT175kS1000",
      "showAkFsZerosT180kS1000",
      "showAkFsZerosT185kS1000",
      "showAkFsZerosT190kS1000",
      "showAkFsZerosT195kS1000",
    ];
    let total = 0;
    for (const flag of flags) {
      const { row, points } = loadAkFsRow(flag);
      const span = pointsSpan(points);
      expect(points.sigma.length).toBe(row.count);
      total += points.sigma.length;
      // Its zeros left of −3000 are in the five σ = −1.1t^(1/3) to −3000 rows.
      expect(span.sigmaMin).toBeGreaterThanOrEqual(-3000);
      expect(span.sigmaMax).toBeLessThan(-1000);
      expect(span.tMin).toBeGreaterThanOrEqual(row.tMin);
      expect(span.tMax).toBeLessThan(row.tMax);
    }
    expect(total).toBe(16722743);
  });

  it("packs the bombus main3 run from T = 12999 at index T = I⁻¹(t), inside its σ window", () => {
    const sourceSigma = -1006.7388612405825;
    const sourceT = 1061857645.2651681;
    const row = AK_FS_ZERO_ROWS.find((item) => item.flag === "showAkFsZerosT12k");
    if (row === undefined) throw new Error("missing bombus main3 row");
    const name = row.url.split("/").at(-1)!;
    const bytes = fs.readFileSync(path.resolve(process.cwd(), "public/zeros-of-f", name));
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const points = parseAkZerosBin(copy);
    expect(points.sigma.length).toBe(row.count);
    expect(points.sigma[0]).toBe(sourceSigma);
    expect(Math.abs(indexToImag(points.t[0]!, false) - sourceT) / sourceT).toBeLessThan(1e-15);
    let sigmaMin = Infinity;
    let sigmaMax = -Infinity;
    let tMin = Infinity;
    let tMax = -Infinity;
    for (let i = 0; i < points.t.length; i += 1) {
      sigmaMin = Math.min(sigmaMin, points.sigma[i]!);
      sigmaMax = Math.max(sigmaMax, points.sigma[i]!);
      tMin = Math.min(tMin, points.t[i]!);
      tMax = Math.max(tMax, points.t[i]!);
    }
    expect(sigmaMin).toBeGreaterThan(-1400);
    expect(sigmaMax).toBeLessThan(-450);
    expect(tMin).toBeGreaterThanOrEqual(row.tMin);
    expect(tMax).toBeLessThan(row.tMax);
  });

  it("packs σ with index T = imagToIndex(t), inside the labeled window", () => {
    const sourceT = 2513274901.041123;
    const row = AK_FS_ZERO_ROWS.find((item) => item.flag === "showAkFsZerosT20k");
    if (row === undefined) throw new Error("missing T=20000 row");
    const name = row.url.split("/").at(-1)!;
    const bytes = fs.readFileSync(path.resolve(process.cwd(), "public/zeros-of-f", name));
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const points = parseAkZerosBin(copy);
    expect(points.sigma.length).toBe(row.count);
    expect(points.sigma[0]).toBeCloseTo(-1329.2396, 4);
    const storedT = points.t[0]!;
    // imagToIndex subtracts two large logs, so it misses the log1p inverse by ~1e-7.
    expect(storedT).toBeCloseTo(imagToIndex(sourceT, false), 5);
    expect(Math.abs(indexToImag(storedT, false) - sourceT) / sourceT).toBeLessThan(1e-15);
    let tMin = Infinity;
    let tMax = -Infinity;
    for (let i = 0; i < points.t.length; i += 1) {
      const t = points.t[i]!;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    expect(tMin).toBeGreaterThan(row.tMin - 0.01);
    expect(tMin).toBeLessThan(row.tMin + 0.01);
    expect(tMax).toBeGreaterThan(row.tMax - 0.01);
    expect(tMax).toBeLessThan(row.tMax + 0.01);
  });

  it("packs the recomputed main5 quarter as four abutting T blocks inside σ = -1 to 1", () => {
    const flags: readonly AkFsZeroFlag[] = [
      "showAkFsZerosMain5Redo0",
      "showAkFsZerosMain5Redo1",
      "showAkFsZerosMain5Redo2",
      "showAkFsZerosMain5Redo3",
    ];
    let total = 0;
    let previousMax = 44998.5000009259456419;
    for (const flag of flags) {
      const { row, points } = loadAkFsRow(flag);
      const span = pointsSpan(points);
      expect(points.sigma.length).toBe(row.count);
      total += points.sigma.length;
      expect(span.sigmaMin).toBeGreaterThan(-1);
      expect(span.sigmaMax).toBeLessThan(1);
      expect(row.tMin).toBe(previousMax);
      expect(span.tMin).toBeGreaterThanOrEqual(row.tMin);
      expect(span.tMax).toBeLessThan(row.tMax);
      previousMax = row.tMax;
    }
    expect(total).toBe(1178105);
    expect(previousMax).toBeLessThan(44999.75013596288);
  });

  it("matches each packed bin header", () => {
    for (const row of AK_FS_ZERO_ROWS) {
      const name = row.url.split("/").at(-1)!;
      expect(binHeaderCount(name)).toBe(row.count);
    }
  });
});

describe("above-curve locator", () => {
  it("matches the packed bin header", () => {
    expect(ABOVE_CURVE_COUNT).toBe(binHeaderCount("ak-above-curve-t4000-13000.bin"));
  });
});

describe("parseOverlayRowCounts", () => {
  it("keeps finite counts and zeros the rest", () => {
    expect(parseOverlayRowCounts({
      akSigmaGtNeg50: 12.7,
      t3900To3925_sigmaLt0: -3,
      extra: 9,
    })).toEqual({
      akSigmaGtNeg50: 12,
      t3975To4000_sigmaLt0: 0,
      t3975To4000_sigma0To1: 0,
      t3950To3975_sigmaLt0: 0,
      t3950To3975_sigma0To1: 0,
      t3925To3950_sigmaLt0: 0,
      t3925To3950_sigma0To1: 0,
      t3900To3925_sigmaLt0: 0,
      t3900To3925_sigma0To1: 0,
      t398To3900_sigmaNeg50ToNeg10: 0,
      t398To3900_sigmaNeg20To0: 0,
    });
  });
});
