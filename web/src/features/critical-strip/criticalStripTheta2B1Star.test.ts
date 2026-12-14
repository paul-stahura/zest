import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
  type ManifestEntry,
} from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPoint, CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";
import { calcB1Star } from "@/shared/math/b1Star";
import { complexSub, type Complex } from "@/shared/math/complex";
import { indexToImag } from "@/shared/math/zetaEms";

function loadPointSet(id: string): CriticalPointSet {
  const entry: ManifestEntry | undefined = CRITICAL_STRIP_MANIFEST.find(m => m.id === id);
  const csvPath: string = resolve(
    import.meta.dirname,
    "../../../public/critical-strip-points",
    entry?.filename ?? "",
  );
  return parseCriticalStripCsv(id, readFileSync(csvPath, "utf8"));
}

describe("θ2 B1* σ = 1/2 point set", () => {
  it("follows the θ2 σ = 0.5 sets in the angles dropdown", () => {
    const minMaxIdx: number = CRITICAL_STRIP_GROUPS.angles.findIndex(m => m.id === "51-theta2-05-minmax");
    expect(minMaxIdx).toBeGreaterThanOrEqual(0);
    const nextEntry: ManifestEntry | undefined = CRITICAL_STRIP_GROUPS.angles[minMaxIdx + 1];
    expect(nextEntry).toEqual({
      id: "58-theta2-b1star-05",
      filename: "58 Theta2 B1star σ = 0.5.csv",
      label: "θ_{2} B_{1}* σ = 1/2",
      color: "#a6e22e",
    });
  });

  it("is a connected trace on the same T samples as θ2 σ = 0.5", () => {
    const b1StarTrace: CriticalPointSet = loadPointSet("58-theta2-b1star-05");
    const rpsTrace: CriticalPointSet = loadPointSet("50-theta2-05");

    expect(b1StarTrace.connectLines).toBe(true);
    expect(b1StarTrace.points.length).toBe(91520);
    expect(b1StarTrace.points.map(pt => pt.index)).toEqual(rpsTrace.points.map(pt => pt.index));
  });

  it("puts each point at θ2/(2π) = (arg B1* − arg(ζ − B1*))/(2π) mod 1", () => {
    const sample: CriticalPoint[] = loadPointSet("58-theta2-b1star-05").points
      .filter((pt, i) => i % 1000 === 0 && pt.index <= 50);

    expect(sample.length).toBeGreaterThan(50);
    for (const pt of sample) {
      const { zeta, b1Star } = calcB1Star(0.5, indexToImag(pt.index, false));
      const b2Star: Complex = complexSub(zeta, b1Star);
      const turns: number = (Math.atan2(b1Star.im, b1Star.re) - Math.atan2(b2Star.im, b2Star.re)) / (2 * Math.PI);
      const offset: number = Math.abs(pt.real - (turns - Math.floor(turns)));
      expect(Math.min(offset, 1 - offset)).toBeLessThan(1e-9);
    }
  });
});
