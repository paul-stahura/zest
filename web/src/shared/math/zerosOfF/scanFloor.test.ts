import { iOfT } from "@/shared/math/zerosOfF/iOfT";
import { ariasBoundaryT, averageRealPartSigma, braidCenterSigma, imagCubeRootBoundaryT, imagCubeRootSeriesBoundaryT, leftStrandSigma, paulsBoundaryT, piBoundaryT, scorerWindowLeftT, scorerWindowRightT, strandThreeQuarterSigma, theorem5LeftmostBoundaryT } from "@/shared/math/zerosOfF/scanFloor";

describe("boundary T(σ) formulas", () => {
  it("returns NaN for Paul's and Arias curves when σ > 0", () => {
    expect(Number.isNaN(paulsBoundaryT(1))).toBe(true);
    expect(Number.isNaN(ariasBoundaryT(1))).toBe(true);
    expect(Number.isNaN(imagCubeRootBoundaryT(1))).toBe(true);
    expect(Number.isNaN(imagCubeRootSeriesBoundaryT(0))).toBe(true);
    expect(Number.isNaN(imagCubeRootSeriesBoundaryT(-0.57))).toBe(true);
    expect(Number.isNaN(theorem5LeftmostBoundaryT(-0.57973))).toBe(true);
  });

  it("draws the main3 window edges σ = −0.9 t^(1/3) and σ = −0.5 t^(1/3)", () => {
    const sigma = -100;
    const left = scorerWindowLeftT(sigma);
    const right = scorerWindowRightT(sigma);
    expect(-0.9 * Math.cbrt(iOfT(left))).toBeCloseTo(sigma, 6);
    expect(-0.5 * Math.cbrt(iOfT(right))).toBeCloseTo(sigma, 6);
    expect(left).toBeLessThan(right);
  });

  it("draws σ = −0.81975 t^(1/3) on the index axis", () => {
    const sigma = -100;
    const index = imagCubeRootBoundaryT(sigma);
    const t = iOfT(index);
    expect(-0.81975 * Math.cbrt(t)).toBeCloseTo(sigma, 6);
  });

  it("draws the two-term correction on the index axis", () => {
    const sigma = -100;
    const index = imagCubeRootSeriesBoundaryT(sigma);
    const t = iOfT(index);
    const sixth = Math.pow(t, 1 / 6);
    const rebuilt = -0.81975 * sixth * sixth - 1.3 * sixth - 0.57;
    expect(rebuilt).toBeCloseTo(sigma, 6);
  });

  it("draws Theorem 5 on the index axis", () => {
    const sigma = -100;
    const index = theorem5LeftmostBoundaryT(sigma);
    const t = iOfT(index);
    const sixth = Math.pow(t, 1 / 6);
    const rebuilt = -(0.81974 * sixth * sixth + 1.30445 * sixth + 0.57973);
    expect(rebuilt).toBeCloseTo(sigma, 6);
  });

  it("uses T = 0.173 |σ|^{1.61} for Paul's boundary", () => {
    const T = paulsBoundaryT(-1);
    expect(T).toBeCloseTo(0.173, 10);
  });

  it("draws the {T} ≈ 0.58 braid centerline σ(T)", () => {
    expect(Number.isFinite(braidCenterSigma(1))).toBe(true);
    expect(Number.isNaN(braidCenterSigma(0.5))).toBe(true);
    const index = 360000;
    const ln = Math.log(index);
    const root = Math.sqrt(index);
    const sigma = -1.36032 * index ** 0.498 * ln ** 0.71
      + 0.2905 * index ** 0.245 * Math.sin(4.837 * root + 0.592)
      - 3.389;
    expect(braidCenterSigma(index)).toBeCloseTo(sigma, 8);
    expect(sigma).toBeCloseTo(-4863.82, 1);
  });

  it("draws the {T} ≈ 1/4 left strand σ(T)", () => {
    expect(Number.isFinite(leftStrandSigma(1))).toBe(true);
    expect(Number.isNaN(leftStrandSigma(0.5))).toBe(true);
    const index = 17039;
    const sixth = iOfT(index) ** (1 / 6);
    const phase = 4.2 * Math.sqrt(index) + 10 * index ** 0.14 - 2.78;
    const sigma = -0.81971 * sixth * sixth + 1.2986 * sixth - 0.277
      + (17400 * Math.sin(phase)) / (index + 6000);
    expect(leftStrandSigma(index)).toBeCloseTo(sigma, 8);
    expect(sigma).toBeCloseTo(-956.29, 1);
    expect(leftStrandSigma(440000)).toBeCloseTo(-8616.43, 1);
  });

  it("draws the {T} ≈ 3/4 strand σ(T)", () => {
    expect(Number.isFinite(strandThreeQuarterSigma(1))).toBe(true);
    expect(Number.isNaN(strandThreeQuarterSigma(0.5))).toBe(true);
    const index = 17000;
    const sixth = iOfT(index) ** (1 / 6);
    const phase = 4.2 * Math.sqrt(index) + 10 * index ** 0.14 + 0.3;
    const sigma = -0.81979 * sixth * sixth - 1.2952 * sixth - 1.037
      + (12300 * Math.sin(phase)) / (index + 11000);
    expect(strandThreeQuarterSigma(index)).toBeCloseTo(sigma, 8);
    expect(sigma).toBeCloseTo(-1046.24, 1);
    expect(strandThreeQuarterSigma(400000)).toBeCloseTo(-8343.06, 1);
  });

  it("draws the average real part σ = −log 2 / log(t/2πe)", () => {
    expect(Number.isNaN(averageRealPartSigma(1))).toBe(true);
    expect(Number.isNaN(averageRealPartSigma(0))).toBe(true);
    const sigma = -Math.log(2) / Math.log(iOfT(100) / (2 * Math.PI * Math.E));
    expect(averageRealPartSigma(100)).toBeCloseTo(sigma, 12);
    expect(sigma).toBeCloseTo(-0.0843, 4);
    expect(averageRealPartSigma(450000)).toBeCloseTo(-0.0277, 4);
  });

  it("keeps the π-boundary finite for negative σ", () => {
    expect(piBoundaryT(-50)).toBeGreaterThan(1);
  });
});
