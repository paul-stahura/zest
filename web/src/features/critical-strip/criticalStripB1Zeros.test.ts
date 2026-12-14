import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
  type ManifestEntry,
} from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPoint, CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";
import { calcWorldBisectorPoint } from "@/shared/math/sumRemainders";

describe("B1 = 0 point set", () => {
  it("appears immediately after Zeta Zeros in the zeros dropdown", () => {
    const zetaZerosIdx: number = CRITICAL_STRIP_GROUPS.zeros.findIndex(
      m => m.id === "00-zeta-zeros",
    );
    expect(zetaZerosIdx).toBeGreaterThanOrEqual(0);
    const nextEntry: ManifestEntry | undefined = CRITICAL_STRIP_GROUPS.zeros[zetaZerosIdx + 1];
    expect(nextEntry).toEqual({
      id: "02-rps1-zeros-full",
      filename: "02 Rps1 Zeros [T0-40 σ-9to10].csv",
      label: "B_{1}=Σ_{1}+R_{1ps} = 0",
      color: "#00e5ff",
    });
  });

  it("puts its points in [0, 1] x [0, 10] where B1(s) vanishes", () => {
    const entry: ManifestEntry | undefined = CRITICAL_STRIP_MANIFEST.find(m => m.id === "02-rps1-zeros-full");
    expect(entry).toBeDefined();
    const csvPath: string = resolve(
      import.meta.dirname,
      "../../../public/critical-strip-points",
      entry?.filename ?? "",
    );
    const text: string = readFileSync(csvPath, "utf8");
    const set: CriticalPointSet = parseCriticalStripCsv("02-rps1-zeros-full", text);
    const inStrip: CriticalPoint[] = set.points.filter(
      pt => pt.real >= 0 && pt.real <= 1 && pt.index <= 10,
    );

    expect(inStrip.length).toBe(131);
    for (const pt of inStrip) {
      const b1 = calcWorldBisectorPoint(pt.real, pt.index, false);
      expect(b1).not.toBeNull();
      if (b1 !== null) {
        expect(Math.hypot(b1.x, b1.y)).toBeLessThan(1e-4);
      }
    }
  });
});
