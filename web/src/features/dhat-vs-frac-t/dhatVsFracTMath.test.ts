import {
  computeDhatCurveDataset,
  DHAT_PINCH_POINTS,
  evalAsymptoticDhatPair,
  evalExactDhatPair,
  findExactPoleNear,
  limitProfileD,
  limitProfileDeriv,
  splitSafeDhatSegments,
} from "@/features/dhat-vs-frac-t/dhatVsFracTMath";

describe("dhatVsFracTMath", () => {
  it("resolves removable singularities of d(x) smoothly at x = 1/4 and x = 3/4 and vanishes in d' at pinch points", () => {
    expect(limitProfileD(0.25)).toBeCloseTo(0.25, 11);
    expect(limitProfileD(0.75)).toBeCloseTo(0.75, 11);
    expect(limitProfileD(0.5)).toBeCloseTo(0.5, 12);
    expect(limitProfileDeriv(0.25)).toBeCloseTo(0.5, 6);
    expect(limitProfileDeriv(0.75)).toBeCloseTo(0.5, 6);

    for (const xStar of DHAT_PINCH_POINTS) {
      expect(Math.abs(limitProfileDeriv(xStar))).toBeLessThan(2e-5);
      // At a pinch point where d'(x*) ≈ 0, the first-order off-line split vanishes across all σ.
      const lowSig = evalAsymptoticDhatPair(20, xStar, -8);
      const highSig = evalAsymptoticDhatPair(20, xStar, 0.95);
      expect(Math.abs(lowSig.a1 - lowSig.lim)).toBeLessThan(1e-4);
      expect(Math.abs(highSig.a1 - highSig.lim)).toBeLessThan(1e-4);
    }
  });

  it("matches 50-digit mpmath reference weights across m = 6..200 and σ ∈ [-10, 1]", () => {
    // Verified against 160-digit mpmath:
    // m=6, σ=-10, x=0.15  -> (+0.182300, +0.174804)
    // m=6, σ=-10, x=0.24  -> (-0.578453, +1.988683)
    // m=20, σ=-10, x=0.35 -> (+0.186501, +0.475377)
    // m=200, σ=-10, x=0.24 -> (+0.302069, +0.186848)
    // m=200, σ=0.75, x=0.251 -> (+0.269392, +0.231674)
    const c1 = evalExactDhatPair(6, 0.15, -10);
    expect(c1.d1).toBeCloseTo(0.1823, 5);
    expect(c1.d2).toBeCloseTo(0.174804, 5);

    const c2 = evalExactDhatPair(6, 0.24, -10);
    expect(c2.d1).toBeCloseTo(-0.578453, 5);
    expect(c2.d2).toBeCloseTo(1.988683, 5);

    const c3 = evalExactDhatPair(20, 0.35, -10);
    expect(c3.d1).toBeCloseTo(0.186501, 5);
    expect(c3.d2).toBeCloseTo(0.475377, 5);

    const c4 = evalExactDhatPair(200, 0.24, -10);
    expect(c4.d1).toBeCloseTo(0.302069, 5);
    expect(c4.d2).toBeCloseTo(0.186848, 5);

    const c5 = evalExactDhatPair(200, 0.251, 0.75);
    expect(c5.d1).toBeCloseTo(0.269392, 5);
    expect(c5.d2).toBeCloseTo(0.231674, 5);
  });

  it("satisfies functional-equation reflection symmetry d̂₁(T; 1 - σ) = d̂₂(T; σ) across low and high T", () => {
    const cases: readonly { m: number; x: number; sigma: number }[] = [
      { m: 1, x: 0.37, sigma: -2.5 },
      { m: 5, x: 0.62, sigma: -6.0 },
      { m: 6, x: 0.41, sigma: -9.5 },
      { m: 200, x: 0.18, sigma: -4.0 },
    ];
    for (const tc of cases) {
      const left = evalExactDhatPair(tc.m, tc.x, tc.sigma);
      const right = evalExactDhatPair(tc.m, tc.x, 1 - tc.sigma);
      expect(left.d1).toBeCloseTo(right.d2, 7);
      expect(left.d2).toBeCloseTo(right.d1, 7);
    }
  });

  it("cancels poles on the critical line σ = 1/2 even directly on sin(u) = 0 and stays inside (3/14, 11/14)", () => {
    for (const m of [1, 5, 6, 50, 200]) {
      const p1 = findExactPoleNear(m, 0.5, 0.25);
      const atPole = evalExactDhatPair(m, p1, 0.5);
      const besidePole = evalExactDhatPair(m, p1 + 2e-4, 0.5);
      expect(Number.isFinite(atPole.d1)).toBe(true);
      expect(atPole.d1).toBe(atPole.d2);
      expect(Math.abs(atPole.d1 - besidePole.d1)).toBeLessThan(3e-4);
      expect(atPole.d1).toBeGreaterThan(3 / 14);
      expect(atPole.d1).toBeLessThan(11 / 14);
    }
  });

  it("converges at O(1/T²) to the closed-form first-order pole approximation at T = 200", () => {
    const ex = evalExactDhatPair(200, 0.34, -4);
    const asy = evalAsymptoticDhatPair(200, 0.34, -4);
    expect(Math.abs(ex.d1 - asy.a1)).toBeLessThan(5e-4);
    expect(Math.abs(ex.d2 - asy.a2)).toBeLessThan(5e-4);
  });

  it("keeps yDom fixed to [0, 1] on Full [0, 1] while preserving wider pole y-scales on q1 and q3", () => {
    for (const sigma of [-10, -2, 0.5, 0.95]) {
      const dsFull = computeDhatCurveDataset({ m: 6, sigma, windowMode: "full" });
      expect(dsFull.yDom).toEqual([0, 1]);
    }
    const dsQ1 = computeDhatCurveDataset({ m: 6, sigma: -2, windowMode: "q1" });
    expect(dsQ1.yDom[0]).toBeLessThan(0);
    expect(dsQ1.yDom[1]).toBeGreaterThan(1);

    const dsQ3 = computeDhatCurveDataset({ m: 6, sigma: -2, windowMode: "q3" });
    expect(dsQ3.yDom[0]).toBeLessThan(0);
    expect(dsQ3.yDom[1]).toBeGreaterThan(1);

    const dataset = computeDhatCurveDataset({ m: 6, sigma: -2, windowMode: "full" });
    const segs = splitSafeDhatSegments(dataset.rows, dataset.poles, dataset.yDom, (r) => r.d1);
    expect(segs.length).toBeGreaterThanOrEqual(3);
    for (const seg of segs) {
      for (let i = 1; i < seg.length; i += 1) {
        const xPrev = seg[i - 1]?.[0] ?? 0;
        const xCur = seg[i]?.[0] ?? 0;
        for (const pole of dataset.poles) {
          expect(xPrev < pole && xCur > pole).toBe(false);
        }
      }
    }
  });
});
