import { iOfT, indexFromIofT } from "@/shared/math/zerosOfF/iOfT";

/**
 * Empirical π-boundary and scan-floor curves shared by the renderer (overlays)
 * and the scan algorithm (which skips T values below the floor).
 *
 *   π-boundary: T = ((|σ| + 2π) / π) ^ (1/b)
 *   scan floor: T_floor(σ) = max(1, piBoundaryT(σ) − 25)
 *
 * Below the floor at a given σ, the R₁ approximation is invalid and there are
 * no zeros of f, so scanning those T values is wasted work.
 */

const PI_BOUNDARY_B = 0.62;

export function piBoundaryT(sigma: number): number {
  return ((Math.abs(sigma) + 2 * Math.PI) / Math.PI) ** (1 / PI_BOUNDARY_B);
}

export function scanFloorT(sigma: number): number {
  return Math.max(1, piBoundaryT(sigma) - 25);
}

/**
 * Arias's left-edge boundary of the positive-t zeros of f(s), defined by
 * `−σ = 2.2 · T^(2/3)`  ⇔  `T(σ) = (−σ / 2.2)^(3/2)`.
 *
 * Only exists for σ ≤ 0 (the boundary sits in the left half-plane); returns
 * `NaN` for σ > 0 so the curve layer skips those samples. Matches the observed
 * left edge of Arias's list (σ ≈ −71.8 at T ≈ 185).
 */
const ARIAS_BOUNDARY_K = 2.2;

export function ariasBoundaryT(sigma: number): number {
  if (sigma > 0) return NaN;
  return (-sigma / ARIAS_BOUNDARY_K) ** 1.5;
}

/**
 * Tight lower envelope of harvest zeros with T ≥ 10:
 * `T = 0.173 · |σ|^{1.61}`  ⇔  `−σ = 2.97 · T^{0.621}`.
 * A single T^{2/3} bound that clears the mid-T bulge hangs far below the
 * lowest zeros at large |σ|; this exponent follows that floor instead.
 */
const PAULS_BOUNDARY_A = 0.173;
const PAULS_BOUNDARY_P = 1.61;

export function paulsBoundaryT(sigma: number): number {
  if (sigma > 0) return NaN;
  return PAULS_BOUNDARY_A * (-sigma) ** PAULS_BOUNDARY_P;
}

const SCORER_WINDOW_LEFT_K = 0.9;
const SCORER_WINDOW_RIGHT_K = 0.5;

/**
 * Left edge of main3's default window, σ = −0.9 · t^{1/3}, with t = I(T).
 * C₂ = 0.9 is the source default: it sits just left of the Scorer zero
 * −0.8197 t^{1/3}. Invert to t = (|σ|/0.9)^3 and return T. σ ≥ 0 has no t.
 */
export function scorerWindowLeftT(sigma: number): number {
  return cubeRootEdgeT(sigma, SCORER_WINDOW_LEFT_K);
}

/**
 * Right edge of main3's default window, σ = −0.5 · t^{1/3}, with t = I(T).
 * C₁ = 0.5 and t_power = 1/3, so this is −C₁ t^{t_power}. Same inversion as
 * the left edge.
 */
export function scorerWindowRightT(sigma: number): number {
  return cubeRootEdgeT(sigma, SCORER_WINDOW_RIGHT_K);
}

function cubeRootEdgeT(sigma: number, k: number): number {
  if (!(sigma < 0)) return Number.NaN;
  const tImag = (-sigma / k) ** 3;
  if (!(tImag > 0)) return Number.NaN;
  const index = indexFromIofT(tImag);
  return Number.isFinite(index) ? index : Number.NaN;
}

const IMAG_CUBE_ROOT_K = 0.81975;

/**
 * σ = −0.81975 · t^{1/3}, with t = I(T) the imaginary part. The zeros-of-f
 * plot's vertical axis is the index T, so invert to t = (|σ|/0.81975)^3
 * and return T such that I(T) = t. The formula only exists for σ < 0;
 * very small |σ| makes the index inverse non-finite, and those samples
 * are skipped by the curve layer.
 */
export function imagCubeRootBoundaryT(sigma: number): number {
  if (!(sigma < 0)) return Number.NaN;
  const tImag = (-sigma / IMAG_CUBE_ROOT_K) ** 3;
  if (!(tImag > 0)) return Number.NaN;
  const index = indexFromIofT(tImag);
  return Number.isFinite(index) ? index : Number.NaN;
}

const IMAG_SERIES_CUBE = 0.81975;
const IMAG_SERIES_SIXTH = 1.3;
const IMAG_SERIES_CONST = 0.57;

/**
 * σ = −0.81975·t^{1/3} − 1.3·t^{1/6} − 0.57, with t = I(T). Substitute
 * u = t^{1/6} and solve the quadratic for the positive root, then return
 * the index T. The right-hand side is at most −0.57, so σ ≥ −0.57 has no t.
 */
export function imagCubeRootSeriesBoundaryT(sigma: number): number {
  const constantTerm = sigma + IMAG_SERIES_CONST;
  if (!(constantTerm < 0)) return Number.NaN;
  const discriminant = IMAG_SERIES_SIXTH * IMAG_SERIES_SIXTH - 4 * IMAG_SERIES_CUBE * constantTerm;
  if (!(discriminant > 0)) return Number.NaN;
  const u = (-IMAG_SERIES_SIXTH + Math.sqrt(discriminant)) / (2 * IMAG_SERIES_CUBE);
  if (!(u > 0)) return Number.NaN;
  const index = indexFromIofT(u ** 6);
  return Number.isFinite(index) ? index : Number.NaN;
}

const BRAID_A = 1.36032;
const BRAID_ALPHA = 0.498;
const BRAID_DELTA = 0.71;
const BRAID_AMP = 0.2905;
const BRAID_GAMMA = 0.245;
const BRAID_C = 4.837;
const BRAID_PHASE = 0.592;
/** Constant term of the smooth part. A is quoted to 5 decimals: T^0.498 times (ln T)^0.71 is thousands, so a shorter A shifts the curve by about 1 in σ. */
const BRAID_SHIFT = -3.389;

/**
 * Rightmost string of the f(s) braid:
 * σ(T) = −1.36032 T^0.498 (ln T)^0.710 + 0.2905 T^0.245 sin(4.837 √T + 0.592) − 3.389.
 * Fit to the largest σ in each strip among zeros with {T} in [0.574, 0.7] that lie
 * within 5 of the previous centerline, for T ≥ 12000. The sine is the shared wobble
 * and was left as fitted before. The same expression is drawn from T = 1, where
 * ln 1 = 0. T < 1 is skipped.
 */
export function braidCenterSigma(index: number): number {
  if (!(index >= 1)) return Number.NaN;
  const ln = Math.log(index);
  const root = Math.sqrt(index);
  return -BRAID_A * index ** BRAID_ALPHA * ln ** BRAID_DELTA
    + BRAID_AMP * index ** BRAID_GAMMA * Math.sin(BRAID_C * root + BRAID_PHASE)
    + BRAID_SHIFT;
}

const LEFT_STRAND_CUBE = 0.81971;
const LEFT_STRAND_SIXTH = 1.2986;
const LEFT_STRAND_SHIFT = 0.277;
const LEFT_STRAND_AMP = 17400;
const LEFT_STRAND_T0 = 6000;
const LEFT_STRAND_FREQ = 4.2;
const LEFT_STRAND_SLOW = 10;
const LEFT_STRAND_SLOW_POW = 0.14;
const LEFT_STRAND_PHASE = -2.78;

/**
 * Leftmost f(s) strand whose fractional part stays near 1/4:
 * σ(T) = −0.81971 t^{1/3} + 1.2986 t^{1/6} − 0.277
 *        + 17400/(T+6000) sin(4.2 √T + 10 T^{0.14} − 2.78),
 * with t = I(T). Fit to the strand through σ = −956.24 at T = 17039.23
 * and followed out to T = 440000. The fraction in front of the sine is the
 * low-T wave: about 3 near T = 200 and about 0.04 at T = 440000.
 * The same expression is drawn from T = 1. T < 1 is skipped.
 */
export function leftStrandSigma(index: number): number {
  if (!(index >= 1)) return Number.NaN;
  const sixth = iOfT(index) ** (1 / 6);
  const phase = LEFT_STRAND_FREQ * Math.sqrt(index)
    + LEFT_STRAND_SLOW * index ** LEFT_STRAND_SLOW_POW
    + LEFT_STRAND_PHASE;
  return -LEFT_STRAND_CUBE * sixth * sixth
    + LEFT_STRAND_SIXTH * sixth
    - LEFT_STRAND_SHIFT
    + (LEFT_STRAND_AMP * Math.sin(phase)) / (index + LEFT_STRAND_T0);
}

const STRAND34_CUBE = 0.81979;
const STRAND34_SIXTH = 1.2952;
const STRAND34_SHIFT = 1.037;
const STRAND34_AMP = 12300;
const STRAND34_T0 = 11000;
const STRAND34_FREQ = 4.2;
const STRAND34_SLOW = 10;
const STRAND34_SLOW_POW = 0.14;
const STRAND34_PHASE = 0.3;

/**
 * Leftmost f(s) strand whose fractional part stays near 3/4:
 * σ(T) = −0.81979 t^{1/3} − 1.2952 t^{1/6} − 1.037
 *        + 12300/(T+11000) sin(4.2 √T + 10 T^{0.14} + 0.30),
 * with t = I(T). The sixth-root term has the opposite sign from the {T} ≈ 1/4
 * strand, so this curve sits further left. The sine is the same slow wave,
 * with amplitude about 1 near T = 200 and about 0.03 at T = 440000.
 * Drawn from T = 1. T < 1 is skipped.
 */
export function strandThreeQuarterSigma(index: number): number {
  if (!(index >= 1)) return Number.NaN;
  const sixth = iOfT(index) ** (1 / 6);
  const phase = STRAND34_FREQ * Math.sqrt(index)
    + STRAND34_SLOW * index ** STRAND34_SLOW_POW
    + STRAND34_PHASE;
  return -STRAND34_CUBE * sixth * sixth
    - STRAND34_SIXTH * sixth
    - STRAND34_SHIFT
    + (STRAND34_AMP * Math.sin(phase)) / (index + STRAND34_T0);
}

/**
 * Mean real part of the zeros of f(s) with 0 < γ ≤ t, from Siegel's
 * Σβ = −(t/4π) log 2 + o(t) divided by the count N_f(t) ≈ (t/4π) log(t/2πe):
 * σ(T) = −log 2 / log(t/2πe), with t = I(T). The quotient has a pole at
 * t = 2πe (T ≈ 1.2), so heights at or below it return NaN.
 */
export function averageRealPartSigma(index: number): number {
  if (!(index > 0)) return Number.NaN;
  const logRatio = Math.log(iOfT(index) / (2 * Math.PI * Math.E));
  if (!(logRatio > 0)) return Number.NaN;
  return -Math.LN2 / logRatio;
}

const THEOREM5_C = 0.81974;
const THEOREM5_D = 1.30445;
const THEOREM5_E = 0.57973;

/**
 * Theorem 5 of the leftmost-Siegel-zero note: the main terms of
 * −σ = C* t^{1/3} + D* t^{1/6} + E*, with the remark's values
 * C* = 0.81974, D* = 1.30445, E* = 0.57973. The O(t^{−1/6}) is the
 * error and is not drawn. t = I(T); invert through u = t^{1/6}.
 * The right-hand side is at least E*, so σ ≥ −E* has no t.
 */
export function theorem5LeftmostBoundaryT(sigma: number): number {
  const constantTerm = sigma + THEOREM5_E;
  if (!(constantTerm < 0)) return Number.NaN;
  const discriminant = THEOREM5_D * THEOREM5_D - 4 * THEOREM5_C * constantTerm;
  if (!(discriminant > 0)) return Number.NaN;
  const u = (-THEOREM5_D + Math.sqrt(discriminant)) / (2 * THEOREM5_C);
  if (!(u > 0)) return Number.NaN;
  const index = indexFromIofT(u ** 6);
  return Number.isFinite(index) ? index : Number.NaN;
}
