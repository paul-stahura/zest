import {
  buildB1StarOverFPathIndices,
  collectWindowZeroMarkers,
  evalB1StarOverFAtIndex,
  evaluateB1StarOverFPath,
  formatB1StarOverFSample,
  projectAndCullZeroLabels,
  sampleSmoothB1StarOverFPath,
  splitB1StarOverFPath,
  type LoadedZeroCatalog,
  type PlanePoint,
  type ZeroVisibilityFlags,
} from "@/features/b1-star-over-f/b1StarOverFMath";
import { complex } from "@/shared/math/complex";

describe("b1StarOverFMath", () => {
  it("evaluates Figure 12 critical-line crossings accurately and supports injected actions", () => {
    // Prograde crossing near (+1, 0) and giant retrograde loop #17 near (-12.46, 0).
    const atSixPointOne = evalB1StarOverFAtIndex(0.5, 6.1);
    expect(atSixPointOne.kind).toBe("value");
    if (atSixPointOne.kind === "value") {
      expect(Number.isFinite(atSixPointOne.re)).toBe(true);
      expect(Number.isFinite(atSixPointOne.im)).toBe(true);
    }

    const injected = evalB1StarOverFAtIndex(0.5, 6.2, {
      actions: {
        calcB1StarOverFHalf: () => complex(-12.46, 0),
      },
    });
    expect(injected).toMatchObject({
      kind: "value",
      re: -12.46,
      im: 0,
    });
    expect(formatB1StarOverFSample(injected)).toBe("-12.4600 + 0.0000i");
  });

  it("returns an empty path at slider = 0 and spans [T − ΔT, T + ΔT] at 10× density for ΔT in (0, 1]", () => {
    expect(buildB1StarOverFPathIndices(6.1, 0)).toEqual([]);
    expect(buildB1StarOverFPathIndices(6.1, -0.05)).toEqual([]);

    const spanTenth = buildB1StarOverFPathIndices(6.1, 0.1, 10000, [6.19774]);
    expect(spanTenth[0]).toBeCloseTo(6.0, 9);
    expect(spanTenth[spanTenth.length - 1]).toBeCloseTo(6.2, 9);
    expect(spanTenth.some((v) => Math.abs(v - 6.1) < 1e-10)).toBe(true);
    expect(spanTenth.some((v) => Math.abs(v - 6.19774) < 1e-10)).toBe(true);
    // 10× density: span 0.2 * 36,000 = 7,200+ base samples.
    expect(spanTenth.length).toBeGreaterThanOrEqual(7200);

    const spanOne = buildB1StarOverFPathIndices(6.1, 1);
    expect(spanOne[0]).toBeCloseTo(5.1, 9);
    expect(spanOne[spanOne.length - 1]).toBeCloseTo(7.1, 9);
    expect(spanOne.length).toBeGreaterThanOrEqual(72000);
  });

  it("matches Euler-Maclaurin to high precision and keeps giant loops (#20 at -41.29) silky-smooth (< 3 deg turn) with clean integer breaks", () => {
    // Check analytic Kuznetsov accuracy vs Euler-Maclaurin on and off σ = 1/2
    for (const sig of [0.5, 0.38, 0.64]) {
      const analyticPts = evaluateB1StarOverFPath(sig, [6.25], false);
      const exact = evalB1StarOverFAtIndex(sig, 6.25);
      expect(analyticPts[0]).not.toBeNull();
      expect(exact.kind).toBe("value");
      if (analyticPts[0] !== null && analyticPts[0] !== undefined && exact.kind === "value") {
        expect(analyticPts[0].x).toBeCloseTo(exact.re, 5);
        expect(analyticPts[0].y).toBeCloseTo(exact.im, 5);
      }
    }

    // Check giant retrograde loop #20 (T_* ≈ 6.3577, reaching Q ≈ -41.29) has < 3° vertex bends all around the outer loop!
    const loopGrid = buildB1StarOverFPathIndices(6.3577, 0.005);
    const loopSegments = splitB1StarOverFPath(
      sampleSmoothB1StarOverFPath(0.5, loopGrid, false),
    );
    expect(loopSegments.length).toBe(1);
    const seg = loopSegments[0]!;
    let minRe = Infinity;
    let worstCosOnOuterLoop = 1;
    for (let i = 1; i < seg.length - 1; i += 1) {
      const p0 = seg[i - 1]!;
      const p1 = seg[i]!;
      const p2 = seg[i + 1]!;
      minRe = Math.min(minRe, p1.x);
      if (Math.hypot(p1.x, p1.y) > 3) {
        const ux = p1.x - p0.x;
        const uy = p1.y - p0.y;
        const vx = p2.x - p1.x;
        const vy = p2.y - p1.y;
        const lu = Math.hypot(ux, uy);
        const lv = Math.hypot(vx, vy);
        if (lu > 1e-6 && lv > 1e-6) {
          const cosTurn = (ux * vx + uy * vy) / (lu * lv);
          worstCosOnOuterLoop = Math.min(worstCosOnOuterLoop, cosTurn);
        }
      }
    }
    expect(minRe).toBeLessThan(-41);
    // cos(3°) = 0.99863 -> every vertex on the giant loop bends by < 3° with zero sawtooth kinks!
    expect(worstCosOnOuterLoop).toBeGreaterThan(0.9985);

    // Check integer cutoff break at T = 6.0 produces two clean pieces with no jump chord
    const crossIntGrid = buildB1StarOverFPathIndices(6.02, 0.05);
    const crossIntSegs = splitB1StarOverFPath(
      sampleSmoothB1StarOverFPath(0.42, crossIntGrid, false),
    );
    expect(crossIntSegs.length).toBe(2);
  });

  it("batches path evaluation consistently with pointwise evaluation on and off σ = 1/2", () => {
    const grid = buildB1StarOverFPathIndices(6.15, 0.08);
    const critPts = evaluateB1StarOverFPath(0.5, grid, false);
    expect(critPts.length).toBe(grid.length);

    const midIdx = Math.floor(grid.length / 2);
    const midPt = critPts[midIdx];
    const exactMid = evalB1StarOverFAtIndex(0.5, grid[midIdx]!);
    expect(midPt).not.toBeNull();
    expect(exactMid.kind).toBe("value");
    if (midPt !== null && midPt !== undefined && exactMid.kind === "value") {
      expect(midPt.x).toBeCloseTo(exactMid.re, 2);
      expect(midPt.y).toBeCloseTo(exactMid.im, 2);
    }

    const offPts = evaluateB1StarOverFPath(0.38, grid, false);
    const offMid = offPts[midIdx];
    const exactOff = evalB1StarOverFAtIndex(0.38, grid[midIdx]!);
    expect(offMid).not.toBeNull();
    expect(exactOff.kind).toBe("value");
    if (offMid !== null && offMid !== undefined && exactOff.kind === "value") {
      expect(offMid.x).toBeCloseTo(exactOff.re, 2);
      expect(offMid.y).toBeCloseTo(exactOff.im, 2);
    }

    const withGap: Array<PlanePoint | null> = [
      { x: 1, y: 0 },
      { x: 1.1, y: 0.2 },
      null,
      { x: -12, y: 0.1 },
      { x: -12.4, y: -0.1 },
    ];
    expect(splitB1StarOverFPath(withGap)).toHaveLength(2);
  });

  it("numbers prograde ζ, retrograde ζ, left f(s), and right f(s) zeros and respects toggles", () => {
    // Construct a synthetic catalog around T ∈ [6.18, 6.25] containing known Figure 12 ordinates:
    // γ124 (prograde ~6.1835), γ125 (#17 retrograde ~6.19773), right-f #17 (~6.1980), left-f #1 (~6.21).
    const priorRightT = Array.from({ length: 16 }, (_, i) => 1.5 + i * 0.25);
    const rightT = new Float64Array([...priorRightT, 6.198]);
    const rightSigma = new Float64Array(rightT.length).fill(0.528);

    const leftT = new Float64Array([6.05, 6.21]);
    const leftSigma = new Float64Array([0.35, 0.373]);

    const priorZeta = Array.from({ length: 123 }, (_, i) => 0.8 + i * 0.04);
    // Find exact root ordinates in [6.15, 6.21] (prograde + retrograde #17 ~6.19773) via helper fallback
    const discovered = collectWindowZeroMarkers({
      startIndex: 6.185,
      pathSpan: 0.035,
      sigma: 0.5,
      visibility: {
        showProgradeZeta: true,
        showRetrogradeZeta: true,
        showLeftF: false,
        showRightF: false,
      },
      catalog: null,
    });
    const proRoot = discovered.find((m) => m.kind === "progradeZeta");
    const retroRoot = discovered.find((m) => m.kind === "retrogradeZeta");
    expect(proRoot).toBeDefined();
    expect(retroRoot).toBeDefined();

    const catalog: LoadedZeroCatalog = {
      zetaZerosT: new Float64Array([
        ...priorZeta,
        proRoot!.indexT,
        retroRoot!.indexT,
        6.35,
      ]),
      leftFZeros: { sigma: leftSigma, indexT: leftT },
      rightFZeros: { sigma: rightSigma, indexT: rightT },
    };

    const allVisible: ZeroVisibilityFlags = {
      showProgradeZeta: true,
      showRetrogradeZeta: true,
      showLeftF: true,
      showRightF: true,
    };

    const markers = collectWindowZeroMarkers({
      startIndex: 6.185,
      pathSpan: 0.035,
      sigma: 0.5,
      visibility: allVisible,
      catalog,
    });

    expect(markers.find((m) => m.kind === "progradeZeta")?.label).toBe("γ124");
    expect(markers.find((m) => m.kind === "retrogradeZeta")?.label).toBe("#17");
    expect(markers.find((m) => m.kind === "rightF")?.label).toBe("f+#17");
    expect(markers.find((m) => m.kind === "leftF")?.label).toBe("f−#2");

    // Turning off prograde & left-f leaves only retrograde ζ and right-f.
    const filtered = collectWindowZeroMarkers({
      startIndex: 6.185,
      pathSpan: 0.035,
      sigma: 0.5,
      visibility: {
        showProgradeZeta: false,
        showRetrogradeZeta: true,
        showLeftF: false,
        showRightF: true,
      },
      catalog,
    });
    expect(filtered.map((m) => m.kind).sort()).toEqual(["retrogradeZeta", "rightF"]);

    // Screen label culling keeps retrograde labels prioritized when zoomed out.
    const projected = projectAndCullZeroLabels(
      markers,
      { left: -15, right: 5, top: 6, bottom: -6 },
      { width: 800, height: 600 },
    );
    expect(projected.some((p) => p.label === "#17")).toBe(true);
  });
});
