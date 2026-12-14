import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
} from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";
import { THIN_CHAMPIONS } from "@/features/main-workspace/thinChampions";

const BUMP_TOPS_ID = "00-z-prime-bump-tops";
const BUMP_TOPS_LABEL = "Z′(I(T))=0, Z(I(T))Z″(I(T))<0";

describe("Z′ bump-top candidates", () => {
  it("is the first checkbox in the misc dropdown", () => {
    expect(CRITICAL_STRIP_GROUPS.misc[0]).toEqual({
      id: BUMP_TOPS_ID,
      filename: "03 Z prime bump tops [T0-100].csv",
      label: BUMP_TOPS_LABEL,
      color: "#5ce1ff",
    });
  });

  it("marks the critical line at every |Z| top with T <= 100, including the thin champions", () => {
    const entry = CRITICAL_STRIP_MANIFEST.find(m => m.id === BUMP_TOPS_ID);
    const csvPath: string = resolve(
      import.meta.dirname,
      "../../../public/critical-strip-points",
      entry?.filename ?? "",
    );
    const set: CriticalPointSet = parseCriticalStripCsv(BUMP_TOPS_ID, readFileSync(csvPath, "utf8"));
    const index: number[] = set.points.map(pt => pt.index);

    expect(set.color).toBe("#5ce1ff");
    expect(set.points.length).toBeGreaterThan(80_000);
    expect(set.points.every(pt => pt.real === 0.5)).toBe(true);
    expect(index.every((T, i) => T > 0 && T <= 100 && (i === 0 || T > (index[i - 1] ?? 0)))).toBe(true);

    const covered: boolean[] = THIN_CHAMPIONS.filter(c => c.T <= 100).map(champion =>
      index.some(T => Math.abs(T - champion.T) < 1e-4),
    );
    expect(covered.every(Boolean)).toBe(true);
  });
});
