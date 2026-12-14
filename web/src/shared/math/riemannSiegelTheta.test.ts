import { complex, complexArg, complexMul } from "@/shared/math/complex";
import {
  chiPhasePsi,
  riemannSiegelTheta,
  shouldShowSymmetricForwardSpiral,
  symmetryAxisDirection,
} from "@/shared/math/riemannSiegelTheta";
import { chiBrian } from "@/shared/math/zakCalculator";
import { eulerMaclaurenZeta } from "@/shared/math/zetaEms";

describe("riemannSiegelTheta", () => {
  it("is zero at t = 0 and odd", () => {
    expect(riemannSiegelTheta(0)).toBe(0);
    expect(riemannSiegelTheta(-14)).toBeCloseTo(-riemannSiegelTheta(14), 12);
  });

  it("matches log-gamma reference values", () => {
    const cases: { t: number; theta: number }[] = [
      { t: 1, theta: -1.76754795281229039 },
      { t: 14.134725141734694, theta: -1.72867024667583783 },
      { t: 100, theta: 87.97216523178722 },
      { t: 1000, theta: 2034.5464280380316 },
    ];
    for (const { t, theta } of cases) {
      expect(riemannSiegelTheta(t)).toBeCloseTo(theta, 8);
    }
  });

  it("rotates critical-line zeta onto the real axis", () => {
    const t = 20;
    const zeta = eulerMaclaurenZeta(complex(0.5, t));
    const turned = complexArg(zeta) + riemannSiegelTheta(t);
    const imagAfter = Math.sin(turned) * Math.hypot(zeta.re, zeta.im);
    expect(Math.abs(imagAfter)).toBeLessThan(1e-8);
  });
});

describe("chiPhasePsi", () => {
  it("equals -2*theta(t) mod 2*pi on the critical line sigma = 1/2", () => {
    const heights: number[] = [1, 6.2898, 14.134725141734693, 50, 280];
    for (const t of heights) {
      const psi = chiPhasePsi(0.5, t);
      const expected = -2 * riemannSiegelTheta(t);
      const diff = Math.atan2(Math.sin(psi - expected), Math.cos(psi - expected));
      expect(Math.abs(diff)).toBeLessThan(1e-12);
    }
  });

  it("is symmetric across sigma <-> 1 - sigma and matches chiBrian phase", () => {
    const samples: Array<{ sigma: number; t: number }> = [
      { sigma: 0.2, t: 25 },
      { sigma: 0.8, t: 25 },
      { sigma: -1.3, t: 80 },
      { sigma: 2.3, t: 80 },
      { sigma: -150, t: 400 },
    ];
    for (const { sigma, t } of samples) {
      const a = chiPhasePsi(sigma, t);
      const b = chiPhasePsi(1 - sigma, t);
      expect(a).toBeCloseTo(b, 12);
      if (Math.abs(sigma) < 5) {
        const chi = chiBrian(complex(sigma, t));
        const brianArg = Math.atan2(chi.im, chi.re);
        const diff = Math.atan2(Math.sin(a - brianArg), Math.cos(a - brianArg));
        expect(Math.abs(diff)).toBeLessThan(1e-5);
      }
    }
  });

  it("remains finite on real-axis integer values when t = 0", () => {
    const sigmas: number[] = [-4, -2, -1, 0, 0.5, 1, 2, 3];
    for (const sigma of sigmas) {
      const psi = chiPhasePsi(sigma, 0);
      expect(Number.isFinite(psi)).toBe(true);
    }
  });
});

describe("symmetryAxisDirection", () => {
  it("is unit-length and fixed in direction by w -> -chi(s)*conj(w)", () => {
    const sigma = 0.28;
    const t = 45;
    const dir = symmetryAxisDirection(sigma, t);
    expect(Math.hypot(dir.x, dir.y)).toBeCloseTo(1, 14);

    const chi = chiBrian(complex(sigma, t));
    const mapped = complexMul(complex(-chi.re, -chi.im), complex(dir.x, -dir.y));
    const chiMag = Math.hypot(chi.re, chi.im);
    expect(mapped.re / chiMag).toBeCloseTo(dir.x, 5);
    expect(mapped.im / chiMag).toBeCloseTo(dir.y, 5);

    const partnerDir = symmetryAxisDirection(1 - sigma, t);
    expect(dir.x).toBeCloseTo(partnerDir.x, 12);
    expect(dir.y).toBeCloseTo(partnerDir.y, 12);
  });

  it("is perpendicular to zeta(1/2 + i t) on the critical line", () => {
    const t = 25;
    const dir = symmetryAxisDirection(0.5, t);
    const zeta = eulerMaclaurenZeta(complex(0.5, t));
    const dot = dir.x * zeta.re + dir.y * zeta.im;
    expect(Math.abs(dot)).toBeLessThan(1e-7);
  });
});

describe("shouldShowSymmetricForwardSpiral", () => {
  it("requires both showSymmetryAxis = true and sigma != 1/2", () => {
    expect(shouldShowSymmetricForwardSpiral(0.25, false)).toBe(false);
    expect(shouldShowSymmetricForwardSpiral(0.499, false)).toBe(false);
    expect(shouldShowSymmetricForwardSpiral(0.5, true)).toBe(false);
    expect(shouldShowSymmetricForwardSpiral(0.5 + 1e-12, true)).toBe(false);
    expect(shouldShowSymmetricForwardSpiral(0.499, true)).toBe(true);
    expect(shouldShowSymmetricForwardSpiral(0.501, true)).toBe(true);
    expect(shouldShowSymmetricForwardSpiral(0.25, true)).toBe(true);
  });
});
