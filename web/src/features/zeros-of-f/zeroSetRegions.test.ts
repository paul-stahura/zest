import fs from "node:fs";
import path from "node:path";

import { DEFAULT_STATE, type DisplayControlsState } from "@/features/zeros-of-f/types";
import { parseAkZerosBin, type AkZerosPoints } from "@/shared/io/akZerosBin";
import { parseCommittedScanBin } from "@/shared/io/committedScanBin";
import { OVERLAY_HARVEST_SLICES } from "@/shared/math/zerosOfF/harvestTBands";
import {
  AK_FS_ZERO_ROWS,
  EMPTY_OVERLAY_ROW_COUNTS,
  OVERLAY_ROW_IDS,
  PACKED_OVERLAY_ROW_COUNTS,
  type OverlayRowCounts,
} from "@/features/zeros-of-f/overlaySets";
import {
  ZERO_SET_REGIONS,
  hiddenZeroSetRegionAt,
  zeroSetCount,
  zeroSetQuadArea,
  zeroSetQuadContains,
  zeroSetQuadSidesAt,
  zeroSetRegionsLargestFirst,
  zeroSetShowPatch,
  zeroSetShown,
  zeroSetTotalCount,
  type ZeroSetKey,
  type ZeroSetQuad,
  type ZeroSetRegion,
} from "@/features/zeros-of-f/zeroSetRegions";

const ALL_SETS_OFF: DisplayControlsState = {
  ...DEFAULT_STATE.display,
  showMainZeros: false,
  showAboveCurveZeros: false,
};

const SLANTED: ZeroSetQuad = {
  tBottom: 100,
  tTop: 300,
  sigmaBottomLeft: -20,
  sigmaBottomRight: -10,
  sigmaTopLeft: -60,
  sigmaTopRight: -10,
};

function keyName(key: ZeroSetKey): string {
  if (key.kind === "overlayRow") return key.id;
  if (key.kind === "akFs") return key.flag;
  return key.kind;
}

function regionNamed(name: string): ZeroSetRegion {
  const region = ZERO_SET_REGIONS.find((item) => keyName(item.key) === name);
  if (region === undefined) throw new Error(`no region for ${name}`);
  return region;
}

function readBin(name: string): ArrayBuffer {
  const bytes = fs.readFileSync(path.resolve(process.cwd(), "public/zeros-of-f", name));
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

function zerosOutside(quad: ZeroSetQuad, points: AkZerosPoints, keep: (sigma: number) => boolean): number {
  let outside = 0;
  for (let i = 0; i < points.t.length; i += 1) {
    const sigma = points.sigma[i]!;
    if (keep(sigma) && !zeroSetQuadContains(quad, sigma, points.t[i]!)) outside += 1;
  }
  return outside;
}

describe("ZERO_SET_REGIONS", () => {
  it("has exactly one region per Zero-sets checkbox", () => {
    const names: string[] = ZERO_SET_REGIONS.map((region) => keyName(region.key));
    const expected: string[] = [
      "mainZeros",
      "aboveCurve",
      ...OVERLAY_ROW_IDS,
      ...AK_FS_ZERO_ROWS.map((row) => row.flag),
    ];
    expect([...names].sort()).toEqual([...expected].sort());
  });

  it("keeps each set's full description, shown when hovering its checkbox", () => {
    expect(regionNamed("t3975To4000_sigmaLt0").label).toBe("T=3975 to 4000, σ < 0");
    expect(regionNamed("t3900To3925_sigma0To1").label).toBe("T=3900 to 3925, σ 0 to 1");
    expect(regionNamed("akSigmaGtNeg50").label).toBe("AK's zeros to t=1M, sigma>-50");
    expect(regionNamed("showAkFsZerosT190k").label).toBe(
      "AK main3 on bombus T=189999.5 to 200000.5, σ=-1.1t^(1/3) to -3000",
    );
  });

  it("spans each later-AK row's own T range", () => {
    for (const row of AK_FS_ZERO_ROWS) {
      const quad = regionNamed(row.flag).quad;
      expect({ flag: row.flag, tBottom: quad.tBottom, tTop: quad.tTop }).toEqual({
        flag: row.flag,
        tBottom: row.tMin,
        tTop: row.tMax,
      });
    }
  });

  it("puts every packed zero of each set inside its region", () => {
    const committedScanSets: { name: string; files: string[] }[] = [
      { name: "mainZeros", files: ["committed-scan.bin"] },
      { name: "aboveCurve", files: ["ak-above-curve-t4000-13000.bin"] },
      ...OVERLAY_HARVEST_SLICES.map((slice) => ({
        name: slice.id,
        files: [slice.url.split("/").at(-1)!],
      })),
    ];
    const outside: Record<string, number> = {};
    for (const set of committedScanSets) {
      const quad = regionNamed(set.name).quad;
      outside[set.name] = set.files
        .map((file) => zerosOutside(quad, parseCommittedScanBin(readBin(file)), () => true))
        .reduce((sum, count) => sum + count, 0);
    }
    const akZeros = parseAkZerosBin(readBin("ak-zeros.bin"));
    outside.akSigmaGtNeg50 = zerosOutside(regionNamed("akSigmaGtNeg50").quad, akZeros, (sigma) => sigma > -50);
    for (const row of AK_FS_ZERO_ROWS) {
      const points = parseAkZerosBin(readBin(row.url.split("/").at(-1)!));
      outside[row.flag] = zerosOutside(regionNamed(row.flag).quad, points, () => true);
    }

    const expected: Record<string, number> = {};
    for (const name of Object.keys(outside)) expected[name] = 0;
    expect(Object.keys(outside)).toHaveLength(ZERO_SET_REGIONS.length);
    expect(outside).toEqual(expected);
  }, 60_000);
});

describe("zeroSetShowPatch", () => {
  it("ticks the region's own checkbox and no other", () => {
    for (const region of ZERO_SET_REGIONS) {
      const next: DisplayControlsState = { ...ALL_SETS_OFF, ...zeroSetShowPatch(region.key) };
      const shown: string[] = ZERO_SET_REGIONS
        .filter((item) => zeroSetShown(next, item.key))
        .map((item) => keyName(item.key));
      expect(shown).toEqual([keyName(region.key)]);
    }
  });
});

describe("zeroSetShown", () => {
  it("reads the main zeros box, which starts on, and the above-curve box, which starts off", () => {
    expect(zeroSetShown(DEFAULT_STATE.display, { kind: "mainZeros" })).toBe(true);
    expect(zeroSetShown(DEFAULT_STATE.display, { kind: "aboveCurve" })).toBe(false);
    expect(zeroSetShown(DEFAULT_STATE.display, { kind: "akFs", flag: "showAkFsZerosT12k" })).toBe(false);
  });
});

describe("zeroSetCount", () => {
  it("reads overlay rows from the counts the accordion shows", () => {
    const counts: OverlayRowCounts = { ...EMPTY_OVERLAY_ROW_COUNTS, t398To3900_sigmaNeg20To0: 42 };
    expect(zeroSetCount({ kind: "overlayRow", id: "t398To3900_sigmaNeg20To0" }, counts)).toBe(42);
    expect(zeroSetCount({ kind: "overlayRow", id: "akSigmaGtNeg50" }, PACKED_OVERLAY_ROW_COUNTS)).toBe(871374);
  });

  it("uses the fixed counts for the other sets", () => {
    expect(zeroSetCount({ kind: "mainZeros" }, EMPTY_OVERLAY_ROW_COUNTS)).toBe(204243);
    expect(zeroSetCount({ kind: "aboveCurve" }, EMPTY_OVERLAY_ROW_COUNTS)).toBe(814989);
    expect(zeroSetCount({ kind: "akFs", flag: "showAkFsZerosT190k" }, EMPTY_OVERLAY_ROW_COUNTS)).toBe(1568268);
  });
});

describe("zeroSetTotalCount", () => {
  it("adds up every region's count, reading overlay rows from the given counts", () => {
    const regions: ZeroSetRegion[] = [
      regionNamed("mainZeros"),
      regionNamed("akSigmaGtNeg50"),
      regionNamed("showAkFsZerosT190k"),
    ];
    const counts: OverlayRowCounts = { ...EMPTY_OVERLAY_ROW_COUNTS, akSigmaGtNeg50: 1000 };
    expect(zeroSetTotalCount(regions, counts)).toBe(204243 + 1000 + 1568268);
    expect(zeroSetTotalCount([], counts)).toBe(0);
  });

  it("totals the whole list as the sum of the accordion's counts", () => {
    const expected: number = 204243 + 814989
      + OVERLAY_ROW_IDS.reduce((sum, id) => sum + PACKED_OVERLAY_ROW_COUNTS[id], 0)
      + AK_FS_ZERO_ROWS.reduce((sum, row) => sum + row.count, 0);
    expect(zeroSetTotalCount(ZERO_SET_REGIONS, PACKED_OVERLAY_ROW_COUNTS)).toBe(expected);
  });
});

describe("zeroSetQuadSidesAt", () => {
  it("interpolates both sides linearly in T", () => {
    expect(zeroSetQuadSidesAt(SLANTED, 200)).toEqual({ left: -40, right: -10 });
    expect(zeroSetQuadSidesAt(SLANTED, 100)).toEqual({ left: -20, right: -10 });
  });

  it("returns null below the bottom edge and above the top edge", () => {
    expect(zeroSetQuadSidesAt(SLANTED, 99.9)).toBeNull();
    expect(zeroSetQuadSidesAt(SLANTED, 300.1)).toBeNull();
  });
});

describe("zeroSetQuadContains", () => {
  it("follows the slanted side and counts the edges as inside", () => {
    expect(zeroSetQuadContains(SLANTED, -50, 290)).toBe(true);
    expect(zeroSetQuadContains(SLANTED, -50, 120)).toBe(false);
    expect(zeroSetQuadContains(SLANTED, -40, 200)).toBe(true);
    expect(zeroSetQuadContains(SLANTED, -10, 300)).toBe(true);
    expect(zeroSetQuadContains(SLANTED, -9, 200)).toBe(false);
  });
});

describe("zeroSetQuadArea", () => {
  it("is the trapezoid area", () => {
    expect(zeroSetQuadArea(SLANTED)).toBe(((10 + 50) / 2) * 200);
  });
});

describe("zeroSetRegionsLargestFirst", () => {
  it("draws the bigger of two nested regions first", () => {
    const order: string[] = zeroSetRegionsLargestFirst([
      regionNamed("akSigmaGtNeg50"),
      regionNamed("t398To3900_sigmaNeg20To0"),
    ]).map((region) => keyName(region.key));
    expect(order).toEqual(["t398To3900_sigmaNeg20To0", "akSigmaGtNeg50"]);
  });
});

describe("hiddenZeroSetRegionAt", () => {
  it("ignores a region whose set is already shown", () => {
    expect(hiddenZeroSetRegionAt(DEFAULT_STATE.display, -300, 2000)).toBeNull();
    expect(hiddenZeroSetRegionAt(ALL_SETS_OFF, -300, 2000)?.label).toBe("main zeros: T up to 4000 sigma<-50");
  });

  it("picks the smaller of two overlapping regions, and the larger once the smaller is shown", () => {
    expect(hiddenZeroSetRegionAt(ALL_SETS_OFF, -5, 398.445)?.label).toBe("AK's zeros to t=1M, sigma>-50");
    const akShown: DisplayControlsState = { ...ALL_SETS_OFF, showAkZerosSigmaGtNeg50: true };
    expect(hiddenZeroSetRegionAt(akShown, -5, 398.445)?.label).toBe("T=398.44 to 2537, σ=-10 to 0");
  });

  it("returns null away from every region", () => {
    expect(hiddenZeroSetRegionAt(ALL_SETS_OFF, -300, 100000)).toBeNull();
  });
});
