import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import { CRITICAL_STRIP_MANIFEST } from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";

describe("Gram Points", () => {
  it("draws every Gram point on the critical line up to T = 40", () => {
    const entry = CRITICAL_STRIP_MANIFEST.find(m => m.id === "01-gram-points");
    const csvPath: string = resolve(
      import.meta.dirname,
      "../../../public/critical-strip-points",
      entry?.filename ?? "",
    );
    const set: CriticalPointSet = parseCriticalStripCsv("01-gram-points", readFileSync(csvPath, "utf8"));
    const index: number[] = set.points.map(pt => pt.index);

    expect(set.color).toBe("#ff78b7");
    expect(set.points.every(pt => pt.real === 0.5)).toBe(true);
    // g_{-1} through g_10501. The increasing branch of theta(g_n) = n*pi first clears T = 40 at g_10502.
    expect(index.length).toBe(10503);
    expect(index[0]).toBeCloseTo(0.7749875742, 8);
    expect(index[index.length - 1]).toBeCloseTo(39.99978449, 8);
    expect(index.every((T, i) => T > 0 && T <= 40 && (i === 0 || T > (index[i - 1] ?? 0)))).toBe(true);
  });
});
