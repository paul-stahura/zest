import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
} from "@/features/critical-strip/criticalStripPointSetManifest";
import type { CriticalPointSet } from "@/features/critical-strip/criticalStripTypes";
import { THIN_CHAMPIONS } from "@/features/main-workspace/thinChampions";

describe("Thin Zeta Champions point set", () => {
  it("is listed immediately below Thick Zeta Champions in the champs dropdown", () => {
    const thickIdx: number = CRITICAL_STRIP_GROUPS.champs.findIndex(m => m.id === "01a-champions");
    expect(CRITICAL_STRIP_GROUPS.champs[thickIdx]?.label).toBe("Thick Zeta Champions");
    expect(CRITICAL_STRIP_GROUPS.champs[thickIdx + 1]).toEqual({
      id: "01a-thin-champions",
      filename: "thin_champions_38_with_precise_T.csv",
      label: "Thin Zeta Champions",
      color: "#00ff66",
    });
  });

  it("puts a point on the critical line at each thin champion slider T", () => {
    const entry = CRITICAL_STRIP_MANIFEST.find(m => m.id === "01a-thin-champions");
    const csvPath: string = resolve(
      import.meta.dirname,
      "../../../public/critical-strip-points",
      entry?.filename ?? "",
    );
    const set: CriticalPointSet = parseCriticalStripCsv("01a-thin-champions", readFileSync(csvPath, "utf8"));

    expect(set.color).toBe("#00ff66");
    expect(set.hLine).toBe(true);
    expect(set.points.map(pt => pt.real)).toEqual(THIN_CHAMPIONS.map(() => 0.5));
    expect(set.points.map(pt => pt.index)).toEqual(THIN_CHAMPIONS.map(c => c.T));
  });

  it("draws a horizontal line across the strip at each thick champion too", () => {
    const entry = CRITICAL_STRIP_MANIFEST.find(m => m.id === "01a-champions");
    const csvPath: string = resolve(
      import.meta.dirname,
      "../../../public/critical-strip-points",
      entry?.filename ?? "",
    );
    const set: CriticalPointSet = parseCriticalStripCsv("01a-champions", readFileSync(csvPath, "utf8"));

    expect(set.hLine).toBe(true);
    expect(set.color).toBe("#ff5252");
  });
});
