import { linkDirectionDeg } from "@/shared/math/linkDirection";
import { computeEmsSpiralGeometry, indexToImag } from "@/shared/math/zetaEms";

describe("linkDirectionDeg", () => {
  it("is 0 for link 1 at any height", () => {
    expect(linkDirectionDeg(14.134725, 1)).toBe(0);
    expect(linkDirectionDeg(1e6, 1)).toBe(0);
  });

  it("wraps −t ln n into (−180°, 180°]", () => {
    expect(linkDirectionDeg(Math.PI / (2 * Math.LN2), 2)).toBeCloseTo(-90, 9);
    expect(linkDirectionDeg((3 * Math.PI) / (2 * Math.LN2), 2)).toBeCloseTo(90, 9);
    for (let n = 1; n <= 20; n += 1) {
      const deg = linkDirectionDeg(indexToImag(123.45, false), n);
      expect(deg).toBeGreaterThan(-180);
      expect(deg).toBeLessThanOrEqual(180);
    }
  });

  it("matches the direction of each drawn forward-spiral link", () => {
    const index = 10.35;
    const geometry = computeEmsSpiralGeometry({ sigma: 0.5, index, usePolyImag: false, extendSpiralCount: 0 });
    const t = indexToImag(index, false);
    for (let n = 1; n <= 20; n += 1) {
      const start = geometry.joints[n - 1]!;
      const end = geometry.joints[n]!;
      const drawn = (Math.atan2(end.y - start.y, end.x - start.x) * 180) / Math.PI;
      expect(linkDirectionDeg(t, n)).toBeCloseTo(drawn, 6);
    }
  });
});
