import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
} from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPoint, CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";
import { calcB1Star } from "@/shared/math/b1Star";
import { complexAbs, complexSub } from "@/shared/math/complex";
import { indexToImag } from "@/shared/math/zetaEms";

function loadB1StarLoci(): CriticalPointSet {
  const entry = CRITICAL_STRIP_MANIFEST.find(m => m.id === "01b-b1-star-loci");
  const csvPath: string = resolve(
    import.meta.dirname,
    "../../../public/critical-strip-points",
    entry?.filename ?? "",
  );
  return parseCriticalStripCsv("01b-b1-star-loci", readFileSync(csvPath, "utf8"));
}

describe("B1* aka Levinson's G point set", () => {
  it("is listed first in the loci dropdown", () => {
    expect(CRITICAL_STRIP_GROUPS.loci[0]).toEqual({
      id: "01b-b1-star-loci",
      filename: "01b B1star (G) Loci [T0-20].csv",
      label: "B1* aka Levinson's G",
      color: "#0aa6a6",
    });
  });

  it("loads teal points in [0, 1] x [0, 20] covering the whole critical line", () => {
    const set: CriticalPointSet = loadB1StarLoci();

    expect(set.name).toBe("B1* aka Levinson's G");
    expect(set.color).toBe("#0aa6a6");
    expect(set.skipCriticalLine).toBe(false);
    const outside: CriticalPoint[] = set.points.filter(
      pt => pt.real < 0 || pt.real > 1 || pt.index < 0 || pt.index > 20,
    );
    expect(outside).toEqual([]);

    const lineT: number[] = set.points
      .filter(pt => pt.real === 0.5)
      .map(pt => pt.index)
      .sort((a, b) => a - b);
    expect(lineT[0]).toBe(0);
    expect(lineT[lineT.length - 1]).toBe(20);
    const widestGap: number = lineT.reduce(
      (widest, T, i) => Math.max(widest, T - (lineT[i - 1] ?? T)),
      0,
    );
    expect(widestGap).toBeLessThan(2.0001e-4);
  });

  it("has equal legs |B1*| = |zeta - B1*| at every off-line point, all on the arcs below T = 0.016", () => {
    const offLine: CriticalPoint[] = loadB1StarLoci().points.filter(pt => pt.real !== 0.5);

    expect(offLine.length).toBe(1916);
    expect(offLine.filter(pt => pt.real < 0.5).length).toBe(958);
    for (const pt of offLine) {
      expect(pt.index).toBeGreaterThan(0.0083);
      expect(pt.index).toBeLessThan(0.016);

      const { zeta, b1Star } = calcB1Star(pt.real, indexToImag(pt.index, false));
      const leg1: number = complexAbs(b1Star);
      const leg2: number = complexAbs(complexSub(zeta, b1Star));
      expect(Math.abs(leg1 - leg2) / leg2).toBeLessThan(1e-6);
    }
  });
});
