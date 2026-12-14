import { closeSync, existsSync, openSync, readSync } from "node:fs";
import { resolve } from "node:path";
import { parseCriticalStripCsv } from "@/features/critical-strip/criticalStripCsvLoader";
import {
  CRITICAL_STRIP_GROUPS,
  CRITICAL_STRIP_MANIFEST,
  labelParts,
  type LabelPart,
  type PointSetGroup,
} from "@/features/critical-strip/criticalStripPointSetManifest";

function labelsOutsideGroup(pattern: RegExp, group: PointSetGroup): string[] {
  const groupIds: Set<string> = new Set(CRITICAL_STRIP_GROUPS[group].map((m) => m.id));
  return CRITICAL_STRIP_MANIFEST
    .filter((m) => pattern.test(m.label) && !groupIds.has(m.id))
    .map((m) => m.label);
}

/**
 * The color the strip draws a CSV's dots with. Only the first 4 KB is read: the
 * `#@` headers sit at the top, and the CSVs add up to tens of megabytes.
 */
function csvDotColor(filename: string): string {
  const fd: number = openSync(resolve(import.meta.dirname, "../../../public/critical-strip-points", filename), "r");
  const head: Buffer = Buffer.alloc(4096);
  const bytesRead: number = readSync(fd, head, 0, head.length, 0);
  closeSync(fd);
  return parseCriticalStripCsv(filename, head.toString("utf8", 0, bytesRead)).color;
}

describe("critical strip point set manifest", () => {
  it("lists every point set in exactly one dropdown", () => {
    const ids: string[] = CRITICAL_STRIP_MANIFEST.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts every champions set under champs and every Diophantine grid under misc", () => {
    expect(labelsOutsideGroup(/champions/i, "champs")).toEqual([]);
    expect(labelsOutsideGroup(/diophantine/i, "misc")).toEqual([]);
  });

  it("points every checkbox at a CSV in public/critical-strip-points", () => {
    const missing: string[] = CRITICAL_STRIP_MANIFEST
      .map((m) => m.filename)
      .filter((filename) => !existsSync(resolve(import.meta.dirname, "../../../public/critical-strip-points", filename)));
    expect(missing).toEqual([]);
  });

  it("colors every checkbox like the dots of its CSV", () => {
    const csvColors: string[] = CRITICAL_STRIP_MANIFEST.map((m) => `${m.id} ${csvDotColor(m.filename)}`);
    expect(csvColors).toEqual(CRITICAL_STRIP_MANIFEST.map((m) => `${m.id} ${m.color}`));
  });

  it("splits _{...} out of a label as subscript runs", () => {
    const expected: LabelPart[] = [
      { text: "Σ", subscript: false },
      { text: "1", subscript: true },
      { text: "+R", subscript: false },
      { text: "1ps", subscript: true },
      { text: " equal legs", subscript: false },
    ];
    expect(labelParts("Σ_{1}+R_{1ps} equal legs")).toEqual(expected);
  });

  it("leaves a bare underscore in a label as text", () => {
    const expected: LabelPart[] = [{ text: "f_L(s)", subscript: false }];
    expect(labelParts("f_L(s)")).toEqual(expected);
  });
});
