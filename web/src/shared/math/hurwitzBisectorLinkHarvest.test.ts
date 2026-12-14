import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  applyUniqueGuideTrack,
  CHI_NEG_I,
  formulaChiOmegaOne,
  harvestHurwitzBisectorLinks,
  keptHuntRows,
  q2OmegaOneHostK,
  summarizeHarvest,
  uniqueGuideAllowedK,
  uniqueGuidePoints,
} from "@/shared/math/hurwitzBisectorLinkHarvest";
import type { BisectorLinkSample } from "@/shared/math/hurwitzBisectorLinkHarvest";
import { hurwitzBisectorLinkIndex } from "@/shared/math/hurwitzBisectorLink";
import { HURWITZ_NEAR_ORIGIN } from "@/shared/math/hurwitzLinkFold";

describe("harvestHurwitzBisectorLinks q=2 χ=(-i,1)", () => {
  it("never skips, only steps +1, and stays within one of floor(ν)", () => {
    const rows = harvestHurwitzBisectorLinks(3, 12, 0.05, CHI_NEG_I);
    const samples = keptHuntRows(rows);
    expect(rows.length).toBeGreaterThanOrEqual(samples.length);
    expect(samples.length).toBeGreaterThan(100);
    expect(samples.filter(s => Math.abs(s.skip) > 1)).toEqual([]);
    expect(samples.every(s => s.skip >= 0)).toBe(true);
    expect(samples.filter(s => s.skip !== 0).every(s => s.skip === 1)).toBe(true);

    for (const s of samples) {
      expect(s.absH).toBeGreaterThanOrEqual(HURWITZ_NEAR_ORIGIN);
      const nu = hurwitzBisectorLinkIndex(s.T, 2);
      expect(Math.abs(s.k - Math.floor(nu))).toBeLessThanOrEqual(1);
      if (s.k !== Math.floor(nu)) expect(s.frac).toBeGreaterThan(0.7);
    }

    const handoffs = samples.filter(s => s.skip === 1);
    expect(handoffs.length).toBeGreaterThan(8);
    for (let i = 1; i < handoffs.length; i++) {
      const prev = handoffs[i - 1];
      const cur = handoffs[i];
      if (prev === undefined || cur === undefined) continue;
      expect(Math.abs((cur.T - prev.T) - 1 / Math.sqrt(2))).toBeLessThan(0.08);
    }
  });
});

describe("harvestHurwitzBisectorLinks formula ω=1 hunt", () => {
  it("keeps reject rows for near-origin H on q=3", () => {
    const stats = { discardedNearOrigin: 0, refusedSkip: 0, refusedDecrease: 0 };
    const rows = harvestHurwitzBisectorLinks(3, 14, 0.02, formulaChiOmegaOne(3), { stats });
    const samples = keptHuntRows(rows);
    expect(rows.some(s => s.reject === "near-origin")).toBe(true);
    expect(samples.every(s => s.absH >= HURWITZ_NEAR_ORIGIN)).toBe(true);
    expect(samples.every(s => s.skip >= 0)).toBe(true);
    expect(samples.filter(s => s.skip > 1)).toEqual([]);
    expect(stats.discardedNearOrigin + stats.refusedSkip).toBeGreaterThan(0);
    const summary = summarizeHarvest(rows, 3, stats);
    expect(summary.skipCount).toBe(0);
  });

  it("keeps reject rows and unique-triple flags on q=4", () => {
    const stats = { discardedNearOrigin: 0, refusedSkip: 0, refusedDecrease: 0 };
    const rows = harvestHurwitzBisectorLinks(3, 14, 0.02, formulaChiOmegaOne(4), { stats });
    const samples = keptHuntRows(rows);
    expect(samples.every(s => s.absH >= HURWITZ_NEAR_ORIGIN)).toBe(true);
    expect(samples.every(s => s.skip >= 0)).toBe(true);
    expect(samples.filter(s => s.skip > 1)).toEqual([]);
    const summary = summarizeHarvest(rows, 4, stats);
    expect(summary.skipCount).toBe(0);
    expect(summary.singleTriple).toBe(samples.filter(s => s.uniqueTriple).length);
  });
});

describe("q=2 ω=1 hunt archive", () => {
  it("stores every grid T from 2 to 20 including rejects", () => {
    const path = join(process.cwd(), "src/shared/math/data/hurwitz-hunt-q2-omega1-T2-20-step005.json");
    const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (typeof raw !== "object" || raw === null || !("rows" in raw)) throw new Error("missing rows");
    const rows = raw.rows;
    if (!Array.isArray(rows)) throw new Error("rows not an array");
    expect(rows.length).toBe(3601);
    const rejects = rows.filter(r => typeof r === "object" && r !== null && "reject" in r && r.reject !== null);
    expect(rejects.length).toBe(329);
  });

  it("stores every grid T from 2 to 50 and matches k2 on almost every kept row", () => {
    const path = join(process.cwd(), "src/shared/math/data/hurwitz-hunt-q2-omega1-T2-50-step0005-h005.json");
    const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (typeof raw !== "object" || raw === null || !("rows" in raw)) throw new Error("missing rows");
    const rows = raw.rows;
    if (!Array.isArray(rows)) throw new Error("rows not an array");
    expect(rows.length).toBe(9601);
    let kept = 0;
    let miss = 0;
    for (const row of rows) {
      if (typeof row !== "object" || row === null) throw new Error("bad row");
      if (!("reject" in row) || row.reject !== null) continue;
      if (!("k" in row) || typeof row.k !== "number" || !("T" in row) || typeof row.T !== "number") {
        throw new Error("kept row missing T or k");
      }
      kept += 1;
      if (q2OmegaOneHostK(row.T) !== row.k) miss += 1;
    }
    expect(kept).toBe(8741);
    expect(miss).toBeLessThanOrEqual(3);
  });

  it("has a denser T=1 to 4 head spliced onto the T>4 ω=1 archive", () => {
    const path = join(process.cwd(), "src/shared/math/data/hurwitz-hunt-q2-omega1-T1-50-fine14.json");
    const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (typeof raw !== "object" || raw === null || !("rows" in raw)) throw new Error("missing rows");
    const rows = raw.rows;
    if (!Array.isArray(rows)) throw new Error("rows not an array");
    expect(rows.length).toBe(10401);
    let kept = 0;
    let miss = 0;
    for (const row of rows) {
      if (typeof row !== "object" || row === null) throw new Error("bad row");
      if (!("reject" in row) || row.reject !== null) continue;
      if (!("k" in row) || typeof row.k !== "number" || !("T" in row) || typeof row.T !== "number") {
        throw new Error("kept row missing T or k");
      }
      kept += 1;
      if (q2OmegaOneHostK(row.T) !== row.k) miss += 1;
    }
    expect(kept).toBe(9486);
    expect(miss).toBe(0);
  });
});

function guideRow(
  T: number,
  links: number[],
  extra?: Partial<BisectorLinkSample>,
): BisectorLinkSample {
  return {
    T,
    t: extra?.t ?? T,
    absH: extra?.absH ?? 1,
    nTriples: links.length,
    uniqueTriple: links.length === 1,
    tripleLinks: links,
    heldK: extra?.heldK ?? null,
    k: extra?.k ?? null,
    frac: extra?.frac ?? null,
    skip: extra?.skip ?? null,
    handoff: extra?.handoff ?? null,
    reject: extra?.reject ?? null,
  };
}

describe("uniqueGuideAllowedK", () => {
  it("keeps only the even between consecutive odd uniques", () => {
    const guides = [
      { T: 18.225, k: 25 },
      { T: 18.87, k: 27 },
    ];
    expect(uniqueGuideAllowedK(guides, 18.44, null)).toEqual({ lo: 25, hi: 26 });
    expect(uniqueGuideAllowedK(guides, 18.87, 27)).toEqual({ lo: 25, hi: 27 });
  });
});

describe("applyUniqueGuideTrack", () => {
  it("refuses a +2 unique and does not step a multi-triple past the next guide", () => {
    const rows = [
      guideRow(1, [5]),
      guideRow(2, [6, 7]),
      guideRow(3, [7]),
      guideRow(4, [6, 7]),
    ];
    const tracked = applyUniqueGuideTrack(rows);
    expect(tracked[0]?.k).toBe(5);
    expect(tracked[1]?.k).toBe(6);
    expect(tracked[2]?.k).toBe(7);
    expect(tracked[3]?.k).toBe(7);
  });

  it("approaches a unique +2 by one step instead of snapping", () => {
    const rows = [guideRow(1, [5]), guideRow(2, [7])];
    const tracked = applyUniqueGuideTrack(rows);
    expect(tracked[1]?.k).toBe(6);
    expect(tracked[1]?.skip).toBe(1);
  });

  it("does not +1 through a thin |H| cloud", () => {
    const rows = [
      guideRow(1, [25]),
      guideRow(2, [26, 40], { absH: 0.02 }),
      guideRow(3, [26]),
    ];
    const tracked = applyUniqueGuideTrack(rows);
    expect(tracked[1]?.reject).toBe("near-origin");
    expect(tracked[1]?.heldK).toBe(25);
    expect(tracked[2]?.k).toBe(26);
  });
});

describe("q=2 ω=86° unique-guide archive", () => {
  it("stays within one of floor(ν) through T=50", () => {
    const path = join(process.cwd(), "src/shared/math/data/hurwitz-hunt-q2-omega86-T1-50-fine14.json");
    const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (typeof raw !== "object" || raw === null || !("rows" in raw)) throw new Error("missing rows");
    const rows = raw.rows;
    if (!Array.isArray(rows)) throw new Error("rows not an array");
    const samples: BisectorLinkSample[] = [];
    for (const row of rows) {
      if (typeof row !== "object" || row === null) throw new Error("bad row");
      if (!("T" in row) || typeof row.T !== "number") throw new Error("bad T");
      if (!("tripleLinks" in row) || !Array.isArray(row.tripleLinks)) throw new Error("bad links");
      const links = row.tripleLinks.filter((x: unknown): x is number => typeof x === "number");
      const absH = "absH" in row && typeof row.absH === "number" ? row.absH : 0;
      const t = "t" in row && typeof row.t === "number" ? row.t : row.T;
      samples.push(guideRow(row.T, links, { absH, t }));
    }
    const tracked = applyUniqueGuideTrack(samples);
    expect(uniqueGuidePoints(samples).length).toBeGreaterThan(30);
    const summary = summarizeHarvest(tracked, 2);
    expect(summary.nuOffByMoreThanOne).toBe(0);
    expect(summary.skipMax).toBeLessThanOrEqual(1);
    const kept = keptHuntRows(tracked);
    expect(kept[kept.length - 1]?.k).toBeGreaterThanOrEqual(69);
    const guided = JSON.parse(
      readFileSync(join(process.cwd(), "src/shared/math/data/hurwitz-hunt-q2-omega86-T1-50-guide.json"), "utf8"),
    ) as { rows: unknown[] };
    expect(guided.rows.length).toBe(10401);
  });
});

describe("q=2 unique-guide archives at 15°, 120°, and 180°", () => {
  it("stay within one of floor(ν) through T=30", () => {
    const files = [
      "src/shared/math/data/hurwitz-hunt-q2-omega15-T1-30-guide.json",
      "src/shared/math/data/hurwitz-hunt-q2-omega120-T1-30-guide.json",
      "src/shared/math/data/hurwitz-hunt-q2-omega180-T1-30-guide.json",
    ];
    for (const rel of files) {
      const raw: unknown = JSON.parse(readFileSync(join(process.cwd(), rel), "utf8"));
      if (typeof raw !== "object" || raw === null || !("rows" in raw)) throw new Error("missing rows");
      const rows = raw.rows;
      if (!Array.isArray(rows)) throw new Error("rows not an array");
      expect(rows.length).toBe(6401);
      const summary = summarizeHarvest(rows as BisectorLinkSample[], 2);
      expect(summary.nuOffByMoreThanOne).toBe(0);
      expect(summary.n).toBeGreaterThan(5000);
    }
  });
});

describe("harvestHurwitzBisectorLinks startK", () => {
  it("continues from the seeded host instead of a ν cold start", () => {
    const chi = formulaChiOmegaOne(2);
    const seeded = harvestHurwitzBisectorLinks(6.46, 6.5, 0.005, chi, { startK: 9 });
    const kept = keptHuntRows(seeded);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept[0]?.k).toBe(9);
  });
});

