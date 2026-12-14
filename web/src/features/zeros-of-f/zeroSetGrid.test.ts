import { DEFAULT_STATE, type DisplayControlsState } from "@/features/zeros-of-f/types";
import { AK_FS_ZERO_ROWS, OVERLAY_ROW_IDS, overlayRowPatch } from "@/features/zeros-of-f/overlaySets";
import { ZERO_SET_REGIONS, zeroSetShown, type ZeroSetQuad, type ZeroSetRegion } from "@/features/zeros-of-f/zeroSetRegions";
import {
  ZERO_SET_GRID_SLOTS,
  zeroSetClearPatch,
  zeroSetGridRows,
  zeroSetKeyId,
  zeroSetName,
  zeroSetPatch,
  zeroSetSigmaExtent,
  zeroSetSigmaLabel,
  zeroSetTLabel,
  type ZeroSetGridRow,
} from "@/features/zeros-of-f/zeroSetGrid";

const ROWS: ZeroSetGridRow[] = zeroSetGridRows(ZERO_SET_REGIONS);

const ALL_OFF: DisplayControlsState = ZERO_SET_REGIONS.reduce<DisplayControlsState>(
  (display, region) => ({ ...display, ...zeroSetPatch(region.key, false) }),
  DEFAULT_STATE.display,
);

const ALL_ON: DisplayControlsState = ZERO_SET_REGIONS.reduce<DisplayControlsState>(
  (display, region) => ({ ...display, ...zeroSetPatch(region.key, true) }),
  DEFAULT_STATE.display,
);

const ALL_IDS: string[] = ZERO_SET_REGIONS.map((region) => zeroSetKeyId(region.key));

const SLANTED: ZeroSetQuad = {
  tBottom: 100,
  tTop: 300,
  sigmaBottomLeft: -20,
  sigmaBottomRight: -10,
  sigmaTopLeft: -60,
  sigmaTopRight: -15,
};

function regionNamed(id: string): ZeroSetRegion {
  const region = ZERO_SET_REGIONS.find((item) => zeroSetKeyId(item.key) === id);
  if (region === undefined) throw new Error(`no region for ${id}`);
  return region;
}

function rowLabeled(tLabel: string): ZeroSetGridRow {
  const row = ROWS.find((item) => item.tLabel === tLabel);
  if (row === undefined) throw new Error(`no row ${tLabel}`);
  return row;
}

function sigmaLabels(row: ZeroSetGridRow): string[] {
  return row.cells.map((cell) => cell.sigmaLabel);
}

/** `count` sets in one T range, listed most positive σ first. */
function oneTRange(count: number): ZeroSetRegion[] {
  return AK_FS_ZERO_ROWS.slice(0, count)
    .map((row, index): ZeroSetRegion => ({
      key: { kind: "akFs", flag: row.flag },
      label: row.label,
      quad: {
        tBottom: 10,
        tTop: 20,
        sigmaBottomLeft: index - count,
        sigmaBottomRight: index - count + 1,
        sigmaTopLeft: index - count,
        sigmaTopRight: index - count + 1,
      },
    }))
    .reverse();
}

function placements(regions: ZeroSetRegion[]): number[][] {
  return zeroSetGridRows(regions).flatMap((row) => row.cells.map((cell) => [cell.gridRow, cell.gridColumn]));
}

function shownIds(display: DisplayControlsState): string[] {
  return ZERO_SET_REGIONS.filter((region) => zeroSetShown(display, region.key)).map((region) => zeroSetKeyId(region.key));
}

describe("zeroSetSigmaExtent", () => {
  it("takes the outer corner on each side, so every zero of the set is inside", () => {
    expect(zeroSetSigmaExtent(SLANTED)).toEqual({ left: -60, right: -10 });
  });
});

describe("zeroSetTLabel", () => {
  it("writes the region's T range as bare numbers", () => {
    expect(zeroSetTLabel(regionNamed("showAkFsZerosT190k").quad)).toBe("189999.5-200000.5");
    expect(zeroSetTLabel(regionNamed("mainZeros").quad)).toBe("108-4000");
    expect(zeroSetTLabel(regionNamed("akSigmaGtNeg50").quad)).toBe("0-398.45");
  });

  it("rounds exact strip edges to two decimals, still telling the main5 redo strips apart", () => {
    const redo: string[] = ["showAkFsZerosMain5Redo0", "showAkFsZerosMain5Redo1", "showAkFsZerosMain5Redo2", "showAkFsZerosMain5Redo3"]
      .map((id) => zeroSetTLabel(regionNamed(id).quad));
    expect(redo).toEqual(["44998.5-44998.81", "44998.81-44999.13", "44999.13-44999.44", "44999.44-44999.75"]);
    expect(zeroSetTLabel(regionNamed("showAkFsZerosMain5T45000").quad)).toBe("44999.75-45003.5");
  });
});

describe("zeroSetSigmaLabel", () => {
  it("writes the region's widest σ range, with minus signs", () => {
    expect(zeroSetSigmaLabel(SLANTED)).toBe("−60 to −10");
    expect(zeroSetSigmaLabel(regionNamed("showAkFsZerosT190k").quad)).toBe("−5278 to −3000");
    expect(zeroSetSigmaLabel(regionNamed("showAkFsZerosT100k").quad)).toBe("−3687 to −2487");
    expect(zeroSetSigmaLabel(regionNamed("t3975To4000_sigmaLt0").quad)).toBe("−50 to 0");
    expect(zeroSetSigmaLabel(regionNamed("akSigmaGtNeg50").quad)).toBe("−50 to 1");
  });
});

describe("zeroSetName", () => {
  it("is the T range and then the σ range", () => {
    expect(zeroSetName(regionNamed("showAkFsZerosT190k"))).toBe("189999.5-200000.5, σ −5278 to −3000");
  });

  it("leaves the run and the search formula out of every set's name", () => {
    const named = /^[\d.]+-[\d.]+, σ −?[\d.]+ to −?[\d.]+$/;
    const unnamed: string[] = ZERO_SET_REGIONS.map(zeroSetName).filter((name) => !named.test(name));
    expect(unnamed).toEqual([]);
  });
});

describe("zeroSetKeyId", () => {
  it("gives every set its own id", () => {
    expect(zeroSetKeyId({ kind: "mainZeros" })).toBe("mainZeros");
    expect(zeroSetKeyId({ kind: "overlayRow", id: "akSigmaGtNeg50" })).toBe("akSigmaGtNeg50");
    expect(zeroSetKeyId({ kind: "akFs", flag: "showAkFsZerosT12k" })).toBe("showAkFsZerosT12k");
    expect(new Set(ZERO_SET_REGIONS.map((region) => zeroSetKeyId(region.key))).size).toBe(ZERO_SET_REGIONS.length);
  });
});

describe("zeroSetGridRows", () => {
  it("puts every zero set in exactly one checkbox", () => {
    const ids: string[] = ROWS.flatMap((row) => row.cells.map((cell) => zeroSetKeyId(cell.region.key)));
    const expected: string[] = [
      "mainZeros",
      "aboveCurve",
      ...OVERLAY_ROW_IDS,
      ...AK_FS_ZERO_ROWS.map((row) => row.flag),
    ];
    expect([...ids].sort()).toEqual([...expected].sort());
  });

  it("orders rows by the bottom of their T range, highest first, and a tie by the top", () => {
    const misordered: string[] = ROWS.slice(1)
      .filter((row, index) => {
        const above = ROWS[index];
        if (above === undefined) return true;
        return !(above.tBottom > row.tBottom || (above.tBottom === row.tBottom && above.tTop > row.tTop));
      })
      .map((row) => row.tLabel);
    expect(misordered).toEqual([]);
    expect(ROWS[0]?.tLabel).toBe("434999.5-440000.5");
    expect(ROWS.filter((row) => row.tBottom === 189999.5).map((row) => row.tLabel)).toEqual([
      "189999.5-200000.5",
      "189999.5-194999.5",
    ]);
    expect(ROWS.slice(-4).map((row) => row.tLabel)).toEqual(["398.44-3900", "398.44-2537.2", "108-4000", "0-398.45"]);
  });

  it("keeps every row's T label unique and no longer than 434999.5-440000.5, which the dock leaves room for", () => {
    const labels: string[] = ROWS.map((row) => row.tLabel);
    expect(labels.filter((label) => label.length > "434999.5-440000.5".length)).toEqual([]);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("gives sets with the same T range one row, most positive σ on the right", () => {
    expect(sigmaLabels(rowLabeled("3975-4000"))).toEqual(["−50 to 0", "0 to 1"]);
    expect(sigmaLabels(rowLabeled("424999.5-429999.5")).slice(-3)).toEqual([
      "−7750 to −5500",
      "−5500 to −3250",
      "−3250 to −1000",
    ]);
    const unsorted: string[] = ROWS.filter((row) =>
      row.cells.some((cell, index) => {
        const left = row.cells[index - 1];
        return left !== undefined
          && zeroSetSigmaExtent(left.region.quad).right > zeroSetSigmaExtent(cell.region.quad).right;
      }),
    ).map((row) => row.tLabel);
    expect(unsorted).toEqual([]);
  });

  it("wraps a row after two checkboxes and pushes its last line right", () => {
    expect(ZERO_SET_GRID_SLOTS).toBe(2);
    expect(placements(oneTRange(1))).toEqual([[1, 3]]);
    expect(placements(oneTRange(2))).toEqual([[1, 2], [1, 3]]);
    expect(placements(oneTRange(3))).toEqual([[1, 2], [1, 3], [2, 3]]);
    expect(placements(oneTRange(4))).toEqual([[1, 2], [1, 3], [2, 2], [2, 3]]);
    expect(zeroSetGridRows(oneTRange(3)).map((row) => row.lineCount)).toEqual([2]);
  });

  it("starts each row on the line after the previous row's last", () => {
    expect(ROWS[0]?.gridRow).toBe(1);
    const gaps: string[] = ROWS.slice(1)
      .filter((row, index) => {
        const above = ROWS[index];
        return above === undefined || row.gridRow !== above.gridRow + above.lineCount;
      })
      .map((row) => row.tLabel);
    expect(gaps).toEqual([]);
  });
});

describe("zeroSetPatch", () => {
  it("turns one set on, or off, and no other", () => {
    expect(shownIds(ALL_OFF)).toEqual([]);
    expect(shownIds(ALL_ON)).toEqual(ALL_IDS);
    for (const region of ZERO_SET_REGIONS) {
      const id = zeroSetKeyId(region.key);
      expect(shownIds({ ...ALL_OFF, ...zeroSetPatch(region.key, true) })).toEqual([id]);
      expect(shownIds({ ...ALL_ON, ...zeroSetPatch(region.key, false) })).toEqual(ALL_IDS.filter((other) => other !== id));
    }
  });
});

describe("zeroSetClearPatch", () => {
  it("turns every set off in one patch, and turns nothing on", () => {
    const patch: Partial<DisplayControlsState> = zeroSetClearPatch(ZERO_SET_REGIONS);
    const flags: string[] = [
      "showMainZeros",
      "showAboveCurveZeros",
      ...OVERLAY_ROW_IDS.flatMap((id) => Object.keys(overlayRowPatch(id, false))),
      ...AK_FS_ZERO_ROWS.map((row) => row.flag),
    ];
    expect(Object.keys(patch).sort()).toEqual([...flags].sort());
    expect(Object.values(patch).filter((value) => value !== false)).toEqual([]);
    expect(shownIds({ ...ALL_ON, ...patch })).toEqual([]);
    expect(shownIds({ ...ALL_OFF, ...patch })).toEqual([]);
  });
});
