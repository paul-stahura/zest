import { complex, complexAdd, complexMul } from "@/shared/math/complex";
import { calcForwardSum, calcWorldBisectorPoint } from "@/shared/math/sumRemainders";
import { chiBrian, computeZakSpiralGeometry } from "@/shared/math/zakCalculator";
import { indexToImag } from "@/shared/math/zetaEms";

describe("calcWorldBisectorPoint", () => {
  it("lies strictly on the line through Σ₁(m; s) along the forward bisector link M^{-s}", () => {
    const indices: number[] = [6.0, 6.8, 12.37];
    const sigmas: number[] = [0.22, 0.5, 0.78];
    for (const index of indices) {
      const t = indexToImag(index, false);
      const M = Math.floor(index) + 1;
      const linkDirX = Math.cos(-t * Math.log(M));
      const linkDirY = Math.sin(-t * Math.log(M));
      for (const sigma of sigmas) {
        const sum1 = calcForwardSum(sigma, index);
        const b1 = calcWorldBisectorPoint(sigma, index, false);
        expect(b1).not.toBeNull();
        if (b1 !== null) {
          const dx = b1.x - sum1.re;
          const dy = b1.y - sum1.im;
          const cross = dx * linkDirY - dy * linkDirX;
          expect(Math.abs(cross)).toBeLessThan(1e-11);
        }
      }
    }
  });

  it("satisfies B₁(s) + χ(s)·conj(B₁(1 − s̄)) = ζ(s) for off-line symmetric pairs", () => {
    const index = 6.8;
    const sigma = 0.22;
    const t = indexToImag(index, false);
    const b0 = calcWorldBisectorPoint(sigma, index, false);
    const bStar = calcWorldBisectorPoint(1 - sigma, index, false);
    expect(b0).not.toBeNull();
    expect(bStar).not.toBeNull();
    if (b0 !== null && bStar !== null) {
      const chi = chiBrian(complex(sigma, t));
      const reflectedPartner = complexMul(chi, complex(bStar.x, -bStar.y));
      const reconstructed = complexAdd(complex(b0.x, b0.y), reflectedPartner);
      const zeta = computeZakSpiralGeometry(sigma, index).zeta;
      expect(reconstructed.re).toBeCloseTo(zeta.x, 5);
      expect(reconstructed.im).toBeCloseTo(zeta.y, 5);
    }
  });

  it("returns null for invalid inputs", () => {
    expect(calcWorldBisectorPoint(0.3, -1, false)).toBeNull();
    expect(calcWorldBisectorPoint(Number.NaN, 6.8, false)).toBeNull();
  });
});
