import {
  calcB1Star,
  calcB1StarOverFHalf,
  chiLogDeriv,
} from "@/shared/math/b1Star";
import {
  complex,
  complexAdd,
  complexDiv,
  complexSub,
  type Complex,
} from "@/shared/math/complex";
import { riemannSiegelTheta } from "@/shared/math/riemannSiegelTheta";
import {
  calcForwardSum,
  calcInverseSum,
  calcRak1,
  calcRak2,
} from "@/shared/math/sumRemainders";
import { chiBrian } from "@/shared/math/zakCalculator";
import { indexToImag } from "@/shared/math/zetaEms";

export const B1_STAR_OVER_F_INDEX_MAX = 10000 - 1e-9;
export const DEFAULT_B1_STAR_OVER_F_INDEX = 6.18;
export const DEFAULT_B1_STAR_OVER_F_SIGMA = 0.5;
export const DEFAULT_B1_STAR_OVER_F_PATH_SPAN = 0.1;

/** Stationary height t₀ ≈ 6.29 (T₀ ≈ 0.54) where ϑ′(t₀) = 0 and (χ′/χ)(½+it₀) = 0. */
const CRITICAL_LINE_POLE_T = 6.32;
/** Above this index T (t > 33), analytic Kuznetsov f(s) & f′(s) match Euler–Maclaurin to ~1e−9 in O(T) with zero finite differences. */
const ANALYTIC_KUZNETSOV_MIN_INDEX = 2.0;
/** Maximum chord jump in the Argand plane before splitting across a pole of 1/f(s). */
const DEFAULT_MAX_PATH_JUMP = 350;

/** Kuznetsov p = 8 Gauss quadrature weights and nodes (matches `zakCalculator.ts`). */
const KUZ_OMEGA0_RE = 0.19260196330291032;
const KUZ_OMEGA0_IM = 0.024729869657956517;
const KUZ_OMEGA_RE = new Float64Array([
  0.15829543273210941, 0.07826728293587305, 0.019405950492474906, 0.0016911847719027556,
  -0.00029947779866861684, -0.00009837202592542591, -0.000009346989286415689, -2.451577304299236e-7,
]);
const KUZ_OMEGA_IM = new Float64Array([
  0.041491135692046, 0.0521551866762399, 0.029772865987776335, 0.008938933548999207,
  0.0015675419818302245, 0.00015021080573527926, 0.000005793852209955846, 6.134784898751457e-9,
]);
const KUZ_LAMBDA_RE = new Float64Array([
  0.1528454176136667, 0.30234622512894577, 0.45111958453178297, 0.6045637102972264,
  0.7659657067596294, 0.938371150977889, 1.1281488378452884, 1.3530305586546683,
]);
const KUZ_LAMBDA_IM = new Float64Array([
  -0.11944068560387051, -0.2439896955044006, -0.37847977020944457, -0.5234868886290953,
  -0.6784055724135435, -0.8453323612809752, -1.0307379475681577, -1.2525032781081322,
]);

type KuznetsovSaddleCache = {
  readonly m: number;
  readonly lnM: number;
  readonly rakScale: number;
  readonly cPlusRe: Float64Array;
  readonly cPlusIm: Float64Array;
  readonly lPlusRe: Float64Array;
  readonly lPlusIm: Float64Array;
  readonly cMinusRe: Float64Array;
  readonly cMinusIm: Float64Array;
  readonly lMinusRe: Float64Array;
  readonly lMinusIm: Float64Array;
};

let cachedSaddle: KuznetsovSaddleCache | null = null;
let lnTable = new Float64Array(64);
let lnTableCap = 0;

function ensureLnTable(maxN: number): Float64Array {
  if (maxN <= lnTableCap) return lnTable;
  let nextLen = lnTable.length;
  while (nextLen <= maxN) nextLen *= 2;
  const grown = new Float64Array(nextLen);
  grown.set(lnTable);
  for (let n = Math.max(1, lnTableCap + 1); n <= maxN; n += 1) {
    grown[n] = Math.log(n);
  }
  lnTable = grown;
  lnTableCap = maxN;
  return lnTable;
}

function getSaddleCache(m: number): KuznetsovSaddleCache {
  if (cachedSaddle !== null && cachedSaddle.m === m) {
    return cachedSaddle;
  }
  const halfM = m + 0.5;
  const lnM = Math.log(halfM);
  const rakScale = m % 2 === 0 ? -0.5 : 0.5;
  const cPlusRe = new Float64Array(8);
  const cPlusIm = new Float64Array(8);
  const lPlusRe = new Float64Array(8);
  const lPlusIm = new Float64Array(8);
  const cMinusRe = new Float64Array(8);
  const cMinusIm = new Float64Array(8);
  const lMinusRe = new Float64Array(8);
  const lMinusIm = new Float64Array(8);

  for (let j = 0; j < 8; j += 1) {
    const lamRe = KUZ_LAMBDA_RE[j]!;
    const lamIm = KUZ_LAMBDA_IM[j]!;
    const omRe = KUZ_OMEGA_RE[j]!;
    const omIm = KUZ_OMEGA_IM[j]!;

    // 1 + i λ_j / M = (1 - lamIm / M) + i (lamRe / M)
    const aPlusRe = 1 - lamIm / halfM;
    const aPlusIm = lamRe / halfM;
    lPlusRe[j] = Math.log(Math.hypot(aPlusRe, aPlusIm));
    lPlusIm[j] = Math.atan2(aPlusIm, aPlusRe);
    const ePlusMag = Math.exp(-2 * Math.PI * halfM * lamRe);
    const ePlusAng = -2 * Math.PI * halfM * lamIm;
    const epRe = ePlusMag * Math.cos(ePlusAng);
    const epIm = ePlusMag * Math.sin(ePlusAng);
    cPlusRe[j] = omRe * epRe - omIm * epIm;
    cPlusIm[j] = omRe * epIm + omIm * epRe;

    // 1 - i λ_j / M = (1 + lamIm / M) - i (lamRe / M)
    const aMinusRe = 1 + lamIm / halfM;
    const aMinusIm = -lamRe / halfM;
    lMinusRe[j] = Math.log(Math.hypot(aMinusRe, aMinusIm));
    lMinusIm[j] = Math.atan2(aMinusIm, aMinusRe);
    const eMinusMag = Math.exp(2 * Math.PI * halfM * lamRe);
    const eMinusAng = 2 * Math.PI * halfM * lamIm;
    const emRe = eMinusMag * Math.cos(eMinusAng);
    const emIm = eMinusMag * Math.sin(eMinusAng);
    cMinusRe[j] = omRe * emRe - omIm * emIm;
    cMinusIm[j] = omRe * emIm + omIm * emRe;
  }

  cachedSaddle = {
    m,
    lnM,
    rakScale,
    cPlusRe,
    cPlusIm,
    lPlusRe,
    lPlusIm,
    cMinusRe,
    cMinusIm,
    lMinusRe,
    lMinusIm,
  };
  return cachedSaddle;
}

/**
 * Evaluates both Siegel's `f(s) = Σ₁(m; s) + R_{1,ak}(m; s)` and its exact analytic
 * complex derivative `f′(s) = d/ds f(s)` at `s = σ + it` in O(m) with zero finite differences.
 */
function evalSiegelFAndDerivAnalytic(
  sigma: number,
  t: number,
  m: number,
): { fRe: number; fIm: number; fpRe: number; fpIm: number } {
  const logs = ensureLnTable(m);
  let sumRe = m >= 1 ? 1 : 0;
  let sumIm = 0;
  let dSumRe = 0;
  let dSumIm = 0;

  for (let n = 2; n <= m; n += 1) {
    const lnN = logs[n]!;
    const amp = Math.exp(-sigma * lnN);
    const ang = t * lnN;
    const tRe = amp * Math.cos(ang);
    const tIm = -amp * Math.sin(ang);
    sumRe += tRe;
    sumIm += tIm;
    dSumRe -= lnN * tRe;
    dSumIm -= lnN * tIm;
  }

  const sad = getSaddleCache(m);
  let sRe = KUZ_OMEGA0_RE;
  let sIm = KUZ_OMEGA0_IM;
  let dsRe = 0;
  let dsIm = 0;

  for (let j = 0; j < 8; j += 1) {
    // Plus branch: C_{j,+} * exp(-s * l_{j,+}) where s * l = (σ lRe - t lIm) + i (σ lIm + t lRe)
    const lpRe = sad.lPlusRe[j]!;
    const lpIm = sad.lPlusIm[j]!;
    const expP = Math.exp(-(sigma * lpRe - t * lpIm));
    const angP = -(sigma * lpIm + t * lpRe);
    const epRe = expP * Math.cos(angP);
    const epIm = expP * Math.sin(angP);
    const cpRe = sad.cPlusRe[j]!;
    const cpIm = sad.cPlusIm[j]!;
    const tpRe = cpRe * epRe - cpIm * epIm;
    const tpIm = cpRe * epIm + cpIm * epRe;
    sRe += tpRe;
    sIm += tpIm;
    dsRe -= lpRe * tpRe - lpIm * tpIm;
    dsIm -= lpRe * tpIm + lpIm * tpRe;

    // Minus branch: C_{j,-} * exp(-s * l_{j,-})
    const lmRe = sad.lMinusRe[j]!;
    const lmIm = sad.lMinusIm[j]!;
    const expM = Math.exp(-(sigma * lmRe - t * lmIm));
    const angM = -(sigma * lmIm + t * lmRe);
    const emRe = expM * Math.cos(angM);
    const emIm = expM * Math.sin(angM);
    const cmRe = sad.cMinusRe[j]!;
    const cmIm = sad.cMinusIm[j]!;
    const tmRe = cmRe * emRe - cmIm * emIm;
    const tmIm = cmRe * emIm + cmIm * emRe;
    sRe += tmRe;
    sIm += tmIm;
    dsRe -= lmRe * tmRe - lmIm * tmIm;
    dsIm -= lmRe * tmIm + lmIm * tmRe;
  }

  // Multiply by M^(-s) = exp(-s * lnM)
  const mMag = Math.exp(-sigma * sad.lnM);
  const mAng = -t * sad.lnM;
  const mRe = mMag * Math.cos(mAng);
  const mIm = mMag * Math.sin(mAng);

  const i1Re = mRe * sRe - mIm * sIm;
  const i1Im = mRe * sIm + mIm * sRe;
  // I₁′(s) = M^(-s) * (S′(s) - lnM * S(s)) = M^(-s) S′(s) - lnM * I₁(s)
  const msPrimeRe = mRe * dsRe - mIm * dsIm - sad.lnM * i1Re;
  const msPrimeIm = mRe * dsIm + mIm * dsRe - sad.lnM * i1Im;

  const fRe = sumRe + sad.rakScale * i1Re;
  const fIm = sumIm + sad.rakScale * i1Im;
  const fpRe = dSumRe + sad.rakScale * msPrimeRe;
  const fpIm = dSumIm + sad.rakScale * msPrimeIm;
  return { fRe, fIm, fpRe, fpIm };
}

/**
 * Analytic O(⌊T⌋) evaluation of `Q(σ, T) = B₁*(σ + it) / f(σ + it)` with zero finite
 * differences, eliminating numerical differentiation noise on arbitrarily tight grids.
 */
function evalB1StarOverFAnalyticKuznetsov(sigma: number, index: number): PlanePoint | null {
  const m = Math.floor(index);
  if (m < 0) return null;
  const t = indexToImag(index, false);
  if (!(t > CRITICAL_LINE_POLE_T)) return null;

  if (Math.abs(sigma - 0.5) < 1e-12) {
    // Exact critical-line identity: Q(½, T) = 1 + i Im(e^{iϑ} f′) / (ϑ′ · e^{iϑ} f).
    const { fRe, fIm, fpRe, fpIm } = evalSiegelFAndDerivAnalytic(0.5, t, m);
    const theta = riemannSiegelTheta(t);
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const ufRe = c * fRe - s * fIm;
    const ufIm = c * fIm + s * fRe;
    const vIm = c * fpIm + s * fpRe;
    const thetaPrime = -0.5 * chiLogDeriv(complex(0.5, t)).re;
    const denRe = thetaPrime * ufRe;
    const denIm = thetaPrime * ufIm;
    const denom = denRe * denRe + denIm * denIm;
    if (!(denom > 1e-28)) return null;
    // 1 + (i * vIm) / (denRe + i * denIm) = 1 + vIm * (denIm + i * denRe) / denom
    const qRe = 1 + (vIm * denIm) / denom;
    const qIm = (vIm * denRe) / denom;
    return Number.isFinite(qRe) && Number.isFinite(qIm) ? { x: qRe, y: qIm } : null;
  }

  // Exact strip-wide identity: Q(σ, T) = 1 − [f₁′(s) − χ(s) conj(F_m′(1−σ, t))] / [(χ′/χ)(s) f₁(s)].
  const fwd = evalSiegelFAndDerivAnalytic(sigma, t, m);
  const refl = evalSiegelFAndDerivAnalytic(1 - sigma, t, m);
  const sC = complex(sigma, t);
  const chi = chiBrian(sC);
  const weight = chiLogDeriv(sC);
  // chi * conj(refl.fp) = (chi.re + i chi.im) * (refl.fpRe - i refl.fpIm)
  const chiRefRe = chi.re * refl.fpRe + chi.im * refl.fpIm;
  const chiRefIm = chi.im * refl.fpRe - chi.re * refl.fpIm;
  const numRe = fwd.fpRe - chiRefRe;
  const numIm = fwd.fpIm - chiRefIm;
  const denRe = weight.re * fwd.fRe - weight.im * fwd.fIm;
  const denIm = weight.re * fwd.fIm + weight.im * fwd.fRe;
  const denom = denRe * denRe + denIm * denIm;
  if (!(denom > 1e-28)) return null;
  const fracRe = (numRe * denRe + numIm * denIm) / denom;
  const fracIm = (numIm * denRe - numRe * denIm) / denom;
  const qRe = 1 - fracRe;
  const qIm = -fracIm;
  return Number.isFinite(qRe) && Number.isFinite(qIm) ? { x: qRe, y: qIm } : null;
}

function evalSmoothArgandPoint(
  sigma: number,
  index: number,
  usePolyImag: boolean,
): PlanePoint | null {
  if (!usePolyImag && index >= ANALYTIC_KUZNETSOV_MIN_INDEX) {
    return evalB1StarOverFAnalyticKuznetsov(sigma, index);
  }
  const exact = evalB1StarOverFAtIndex(sigma, index, { usePolyImag });
  return exact.kind === "value" ? { x: exact.re, y: exact.im } : null;
}

export type PlanePoint = {
  readonly x: number;
  readonly y: number;
};

export type B1StarOverFSample =
  | {
      readonly kind: "value";
      readonly re: number;
      readonly im: number;
      readonly t: number;
    }
  | {
      readonly kind: "undefined";
      readonly t: number;
    };

export const zeroMarkerKinds = [
  "progradeZeta",
  "retrogradeZeta",
  "leftF",
  "rightF",
] as const;

export type ZeroMarkerKind = (typeof zeroMarkerKinds)[number];

export type ZeroArgandMarker = {
  readonly key: string;
  readonly kind: ZeroMarkerKind;
  /** 1-based ordinal in its family (matching Figure 12's #17..#22 and γ_n numbering). */
  readonly number: number;
  /** Short display label shown next to the marker in the Argand viewport. */
  readonly label: string;
  /** Spiral cutoff index T of the zero. */
  readonly indexT: number;
  /** Real part σ₀ of the zero (0.5 for critical-line ζ-zeros). */
  readonly sigmaZero: number;
  /** Plotted real part Re(B₁*(σ+it)/f(σ+it)) in the Argand plane. */
  readonly re: number;
  /** Plotted imaginary part Im(B₁*(σ+it)/f(σ+it)) in the Argand plane. */
  readonly im: number;
};

export type ScreenProjectedLabel = ZeroArgandMarker & {
  readonly left: number;
  readonly top: number;
};

export type IndexedZeroList = {
  readonly sigma: Float64Array;
  readonly indexT: Float64Array;
};

export type LoadedZeroCatalog = {
  /** Sorted critical-line ζ-zero indices T (1-based index i+1 = γ_{i+1}). */
  readonly zetaZerosT: Float64Array;
  /** Sorted zeros of Siegel's f(s) strictly left of the critical line (σ < 1/2). */
  readonly leftFZeros: IndexedZeroList;
  /** Sorted zeros of Siegel's f(s) strictly right of the critical line (σ > 1/2). */
  readonly rightFZeros: IndexedZeroList;
};

export type ZeroVisibilityFlags = {
  readonly showProgradeZeta: boolean;
  readonly showRetrogradeZeta: boolean;
  readonly showLeftF: boolean;
  readonly showRightF: boolean;
};

/**
 * Whether the path distance ΔT extends symmetrically `±ΔT` around the current
 * index `T` (`"both"`, `[T − ΔT, T + ΔT]`) or forward-only (`"plus"`, `[T, T + ΔT]`).
 */
export type PathDirectionMode = "both" | "plus";

/**
 * Computes the clamped index interval `[lo, hi]` for a given center `T` and distance `ΔT`.
 *
 * @param centerIndex - Current index setting `T`
 * @param pathSpan - Half-width (for `"both"`) or forward span (for `"plus"`) `ΔT ∈ [0, 1]`
 * @param indexMax - Upper clamp on `T`
 * @param direction - `"both"` (`T − ΔT` to `T + ΔT`, default) or `"plus"` (`T` to `T + ΔT`)
 * @returns Clamped `{ lo, hi }` interval (`lo === hi` when `pathSpan <= 0`)
 */
export function computeB1StarOverFWindow(
  centerIndex: number,
  pathSpan: number,
  indexMax: number = B1_STAR_OVER_F_INDEX_MAX,
  direction: PathDirectionMode = "both",
): { lo: number; hi: number } {
  if (!Number.isFinite(centerIndex) || !Number.isFinite(pathSpan) || !(pathSpan > 0)) {
    const clamped = Number.isFinite(centerIndex)
      ? Math.max(1e-4, Math.min(indexMax, centerIndex))
      : 1e-4;
    return { lo: clamped, hi: clamped };
  }
  const rawLo = direction === "both" ? centerIndex - pathSpan : centerIndex;
  const lo = Math.max(1e-4, Math.min(indexMax, rawLo));
  const hi = Math.min(indexMax, centerIndex + pathSpan);
  return hi > lo ? { lo, hi } : { lo, hi: lo };
}

/**
 * Derivative dI/dT of the spiral height map t = I(T) = π(2T+1)/ln(1 + 1/T)
 * (or 2π(2T + 1) when the polynomial height map is active).
 *
 * Why needed: along a vertical sweep σ = const parameterized by index T,
 * holomorphic Cauchy–Riemann gives ζ′(σ + it) = −i (dζ/dT) / I′(T), allowing
 * an entire path of thousands of samples to obtain ζ′ (or Z′) from a single O(T)
 * evaluation per sample rather than three separate Euler–Maclaurin sums.
 *
 * @param index - Spiral cutoff index T > 0
 * @param usePolyImag - Whether the polynomial height map 2π(T² + T + 1/6) is used
 * @returns Positive derivative dt/dT, or NaN for non-positive T in log mode
 */
export function indexToImagDerivative(index: number, usePolyImag = false): number {
  if (!Number.isFinite(index)) return Number.NaN;
  if (usePolyImag) {
    return 2 * Math.PI * (2 * index + 1);
  }
  if (index <= 0) return Number.NaN;
  const logTerm = Math.log1p(1 / index);
  const dLogTerm = -1 / (index * (index + 1));
  return (
    (2 * Math.PI * logTerm - Math.PI * (2 * index + 1) * dLogTerm)
    / (logTerm * logTerm)
  );
}

/**
 * Evaluates Siegel's auxiliary function f(s) = Σ₁(⌊T⌋; s) + R_{1,ak}(⌊T⌋; s)
 * at s = σ + i I(T).
 *
 * Constraints: requires index > 0 so Kuznetsov's steepest-descent integral I₁
 * has a positive half-integer saddle ⌊T⌋ + 1/2.
 *
 * @param sigma - Real part σ of s
 * @param index - Spiral cutoff index T > 0
 * @returns Complex value f(σ + i I(T))
 */
export function evalSiegelFAtIndex(sigma: number, index: number): Complex {
  if (!Number.isFinite(sigma) || !Number.isFinite(index) || index <= 0) {
    return complex(Number.NaN, Number.NaN);
  }
  return complexAdd(calcForwardSum(sigma, index), calcRak1(sigma, index));
}

function evalZetaViaLegs(sigma: number, index: number): { f1: Complex; zeta: Complex } {
  const f1 = evalSiegelFAtIndex(sigma, index);
  const f2 = complexAdd(calcInverseSum(sigma, index), calcRak2(sigma, index));
  return { f1, zeta: complexAdd(f1, f2) };
}

/**
 * Evaluates the complex quotient Q(σ, T) := B₁*(σ + it) / f(σ + it) at a single
 * spiral cutoff index T (t = I(T)).
 *
 * Why two regimes:
 * - On the standard critical line (σ = 1/2, logarithmic I(T)), delegates to
 *   {@link calcB1StarOverFHalf} which switches cleanly from Euler–Maclaurin to
 *   the O(T) ϑ-frame formula above t = 5000.
 * - Off the critical line (σ ≠ 1/2), uses Euler–Maclaurin ζ for t ≤ 5000 and
 *   switches above t = 5000 to Kuznetsov's two-leg decomposition ζ = f₁ + f₂
 *   so high-T exploration never truncates Euler–Maclaurin's 10⁶-term cap.
 *
 * @param sigma - Real part σ of s = σ + it
 * @param index - Spiral cutoff index T > 0
 * @param options - Optional polynomial-height flag and injected evaluator for unit tests
 * @returns Finite Argand sample or `{ kind: "undefined" }` at a pole/singularity
 */
export function evalB1StarOverFAtIndex(
  sigma: number,
  index: number,
  options: {
    usePolyImag?: boolean;
    actions?: { calcB1StarOverFHalf: (idx: number) => Complex };
  } = {},
): B1StarOverFSample {
  const usePolyImag = options.usePolyImag ?? false;
  const halfEval = options.actions?.calcB1StarOverFHalf ?? calcB1StarOverFHalf;
  if (!Number.isFinite(sigma) || !Number.isFinite(index) || index <= 0) {
    return { kind: "undefined", t: Number.NaN };
  }
  const t = indexToImag(index, usePolyImag);
  if (!Number.isFinite(t) || t <= 0) {
    return { kind: "undefined", t };
  }

  let q: Complex;
  if (!usePolyImag && Math.abs(sigma - 0.5) < 1e-12) {
    q = halfEval(index);
  } else if (!usePolyImag && t > 5000) {
    const base = evalZetaViaLegs(sigma, index);
    const dIdx = 1e-4 / (4 * Math.PI * index);
    const plus = evalZetaViaLegs(sigma, index + dIdx);
    const minus = evalZetaViaLegs(sigma, index - dIdx);
    const dt = indexToImag(index + dIdx, false) - indexToImag(index - dIdx, false);
    // Cauchy–Riemann along constant σ: ζ′(s) = −i ∂ζ/∂t = (∂Im ζ/∂t) − i (∂Re ζ/∂t).
    const dReDt = (plus.zeta.re - minus.zeta.re) / dt;
    const dImDt = (plus.zeta.im - minus.zeta.im) / dt;
    const zetaPrime = complex(dImDt, -dReDt);
    const weight = chiLogDeriv(complex(sigma, t));
    const b1Star = complexSub(base.zeta, complexDiv(zetaPrime, weight));
    q = complexDiv(b1Star, base.f1);
  } else {
    const { b1Star } = calcB1Star(sigma, t);
    const m = Math.floor(index);
    let fVal: Complex;
    if (usePolyImag) {
      // At polynomial t, evaluate Σ₁(m; σ+it) + R_{1,ak} at the equivalent log index I⁻¹(t).
      fVal = evalSiegelFAtIndex(sigma, index);
    } else {
      fVal = m >= 0 ? evalSiegelFAtIndex(sigma, index) : complex(Number.NaN, Number.NaN);
    }
    q = complexDiv(b1Star, fVal);
  }

  if (!Number.isFinite(q.re) || !Number.isFinite(q.im)) {
    return { kind: "undefined", t };
  }
  return { kind: "value", re: q.re, im: q.im, t };
}

/**
 * Formats a {@link B1StarOverFSample} as `re ± im i` for the top-left viewport HUD.
 *
 * @param sample - Evaluated quotient sample
 * @returns Human-readable complex readout string
 */
export function formatB1StarOverFSample(sample: B1StarOverFSample): string {
  if (sample.kind !== "value") return "undefined";
  const sign = sample.im < 0 ? "−" : "+";
  return `${sample.re.toFixed(4)} ${sign} ${Math.abs(sample.im).toFixed(4)}i`;
}

/**
 * Builds the ordered array of spiral cutoff indices T across `[T − ΔT, T + ΔT]`
 * (or `[T, T + ΔT]` when `direction === "plus"`) for drawing the trajectory of
 * `B₁*(σ+it)/f(σ+it)` at 10× fine base resolution (36,000 samples per unit `T`).
 *
 * Why integer cutoffs are bracketed: `f(s) = Σ₁(⌊T⌋; s) + R_{1,ak}(⌊T⌋; s)` switches
 * its cutoff integer `m = ⌊T⌋` at every integer `T = 1, 2, 3, …`. Bracketing `m ∓ 1e−7`
 * lets {@link sampleSmoothB1StarOverFPath} break cleanly across integer transitions
 * rather than drawing a false jump chord between `f_{m−1}` and `f_m`.
 *
 * Constraints:
 * - Returns `[]` whenever `pathSpan <= 0` ("slider = 0 or no path").
 * - Clamps endpoints to `[1e-4, indexMax]`.
 *
 * @param centerIndex - Center index `T₀` ("the setting")
 * @param pathSpan - Symmetric half-span `ΔT ∈ [0, 1]` (`0` draws no path; `1` draws `T₀ ± 1`)
 * @param indexMax - Upper clamp on index `T`
 * @param pinnedOrdinates - Optional exact zero ordinates inside the window
 * @param direction - `"both"` (`[T₀ − ΔT, T₀ + ΔT]`, default) or `"plus"` (`[T₀, T₀ + ΔT]`)
 * @returns Strictly increasing array of sample indices `T`
 */
export function buildB1StarOverFPathIndices(
  centerIndex: number,
  pathSpan: number,
  indexMax: number = B1_STAR_OVER_F_INDEX_MAX,
  pinnedOrdinates: readonly number[] = [],
  direction: PathDirectionMode = "both",
): number[] {
  if (!Number.isFinite(centerIndex) || !Number.isFinite(pathSpan) || !(pathSpan > 0)) {
    return [];
  }
  const { lo, hi } = computeB1StarOverFWindow(centerIndex, pathSpan, indexMax, direction);
  if (!(hi > lo + 1e-12)) return [];

  const span = hi - lo;
  // 10× base curve density: 36,000 uniform samples per unit T (min 3,600 for ±ΔT, 1,800 for +ΔT; up to 72,000 at T ± 1).
  const minSteps = direction === "both" ? 3600 : 1800;
  const baseSteps = Math.max(minSteps, Math.min(72000, Math.ceil(span * 36000)));
  const raw: number[] = [];
  for (let i = 0; i <= baseSteps; i += 1) {
    raw.push(lo + (span * i) / baseSteps);
  }
  if (centerIndex > lo && centerIndex < hi) {
    raw.push(centerIndex);
  }

  // Bracket integer cutoffs m ∈ (lo, hi) so the path breaks cleanly at ⌊T⌋ jumps.
  const firstInt = Math.floor(lo) + 1;
  const lastInt = Math.ceil(hi) - 1;
  for (let m = firstInt; m <= lastInt; m += 1) {
    if (m - 1e-7 > lo) raw.push(m - 1e-7);
    if (m + 1e-7 < hi) raw.push(m + 1e-7);
  }

  for (const ord of pinnedOrdinates) {
    if (Number.isFinite(ord) && ord > lo && ord < hi) {
      raw.push(ord);
    }
  }

  raw.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const v of raw) {
    const prev = deduped[deduped.length - 1];
    if (prev === undefined || v - prev > 1e-11) {
      deduped.push(v);
    }
  }
  return deduped;
}

/**
 * Evaluates `Q(σ, T)` pointwise and neighbor-independently along `indices` using
 * exact analytic Kuznetsov `f(s)` and `f′(s)` (zero finite differences).
 *
 * @param sigma - Real part `σ`
 * @param indices - Strictly increasing index samples `T_0 < T_1 < ... < T_{n-1}`
 * @param usePolyImag - Polynomial height map toggle
 * @returns Array of Argand points (`null` where undefined)
 */
export function evaluateB1StarOverFPath(
  sigma: number,
  indices: readonly number[],
  usePolyImag = false,
): Array<PlanePoint | null> {
  const n = indices.length;
  const out = new Array<PlanePoint | null>(n);
  for (let i = 0; i < n; i += 1) {
    out[i] = evalSmoothArgandPoint(sigma, indices[i]!, usePolyImag);
  }
  return out;
}

/**
 * Evaluates `Q(σ, T)` on `indices` and performs recursive geometric midpoint
 * subdivision (up to depth 18, `ΔT / 262,144`) enforcing `< 2°` turn angle,
 * `< 0.05%` sagitta, and short chords on every loop — including giant retrograde
 * loops (`#17` at `−12.46`, `#20` at `−41.29`) and rapid off-line near-pole circles —
 * while breaking cleanly at integer `⌊T⌋` cutoffs.
 *
 * @param sigma - Real part `σ`
 * @param indices - Strictly increasing base index grid
 * @param usePolyImag - Polynomial height map toggle
 * @returns Silky-smooth Argand sample sequence (`null` marks pole / integer-cutoff breaks)
 */
export function sampleSmoothB1StarOverFPath(
  sigma: number,
  indices: readonly number[],
  usePolyImag = false,
): Array<PlanePoint | null> {
  const n = indices.length;
  if (n === 0) return [];
  const basePts = evaluateB1StarOverFPath(sigma, indices, usePolyImag);
  if (n < 2) return basePts;

  const out: Array<PlanePoint | null> = [basePts[0]!];
  const maxExtraPoints = 80000;
  let extraCount = 0;

  const subdivide = (
    ta: number,
    pa: PlanePoint,
    tb: number,
    pb: PlanePoint,
    depth: number,
  ): void => {
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const chord = Math.hypot(dx, dy);
    if (
      depth >= 18 ||
      extraCount >= maxExtraPoints ||
      tb - ta <= 1e-12 ||
      chord <= 0.005 ||
      chord >= DEFAULT_MAX_PATH_JUMP
    ) {
      out.push(pb);
      return;
    }

    const tm = 0.5 * (ta + tb);
    const pm = evalSmoothArgandPoint(sigma, tm, usePolyImag);
    extraCount += 1;
    if (pm === null) {
      out.push(null, pb);
      return;
    }

    const ux = pm.x - pa.x;
    const uy = pm.y - pa.y;
    const vx = pb.x - pm.x;
    const vy = pb.y - pm.y;
    const lu = Math.hypot(ux, uy);
    const lv = Math.hypot(vx, vy);

    // If midpoint jumps past pole threshold, split rather than bridging the pole.
    if (lu >= DEFAULT_MAX_PATH_JUMP || lv >= DEFAULT_MAX_PATH_JUMP) {
      out.push(null, pb);
      return;
    }

    const scale = Math.max(
      1,
      0.5 * (Math.hypot(pa.x, pa.y) + Math.hypot(pb.x, pb.y)),
    );
    const sagitta = Math.hypot(
      pm.x - 0.5 * (pa.x + pb.x),
      pm.y - 0.5 * (pa.y + pb.y),
    );
    const cosTurn =
      lu > 1e-6 && lv > 1e-6 ? (ux * vx + uy * vy) / (lu * lv) : 1;

    const needsMore =
      chord > 0.02 * scale ||
      sagitta > 0.0005 * scale ||
      (lu > 1e-4 && lv > 1e-4 && cosTurn < 0.9994);

    if (!needsMore) {
      out.push(pm, pb);
      return;
    }

    subdivide(ta, pa, tm, pm, depth + 1);
    subdivide(tm, pm, tb, pb, depth + 1);
  };

  for (let i = 0; i < n - 1; i += 1) {
    const ta = indices[i]!;
    const tb = indices[i + 1]!;
    const pa = basePts[i] ?? null;
    const pb = basePts[i + 1] ?? null;

    // Break across integer T cutoffs where f_m(s) switches m = ⌊T⌋.
    if (Math.floor(ta) !== Math.floor(tb)) {
      out.push(null, pb);
      continue;
    }
    if (pa === null || pb === null) {
      out.push(pb);
      continue;
    }
    subdivide(ta, pa, tb, pb, 0);
  }

  return out;
}

/**
 * Splits a sampled trajectory into continuous polyline pieces, breaking at missing
 * samples (`null`) or across genuine pole jumps where f(σ + it) vanishes on the line.
 *
 * @param samples - Ordered plane points (`null` indicates a pole/undefined sample)
 * @param maxJump - Maximum Euclidean segment length before breaking a pole chord
 * @returns Continuous polyline segments with at least 2 vertices each
 */
export function splitB1StarOverFPath(
  samples: ReadonlyArray<PlanePoint | null>,
  maxJump: number = DEFAULT_MAX_PATH_JUMP,
): PlanePoint[][] {
  const pieces: PlanePoint[][] = [];
  let current: PlanePoint[] = [];
  const flush = (): void => {
    if (current.length >= 2) {
      pieces.push(current);
    }
    current = [];
  };

  for (const pt of samples) {
    if (pt === null || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) {
      flush();
      continue;
    }
    const prev = current[current.length - 1];
    if (prev !== undefined && Math.hypot(pt.x - prev.x, pt.y - prev.y) > maxJump) {
      flush();
    }
    current.push(pt);
  }
  flush();
  return pieces;
}

/**
 * First index `i` in sorted `arr` where `arr[i] >= target`.
 *
 * @param arr - Ascending sorted array
 * @param target - Search threshold
 * @returns Index in `[0, arr.length]`
 */
export function lowerBoundFloat64(arr: Float64Array, target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid]! < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * First index `i` in sorted `arr` where `arr[i] > target`.
 *
 * @param arr - Ascending sorted array
 * @param target - Search threshold
 * @returns Index in `[0, arr.length]`
 */
export function upperBoundFloat64(arr: Float64Array, target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid]! <= target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

function signedHardyZAtIndex(index: number): number {
  const t = indexToImag(index, false);
  const fHalf = evalSiegelFAtIndex(0.5, index);
  const theta = riemannSiegelTheta(t);
  return 2 * (Math.cos(theta) * fHalf.re - Math.sin(theta) * fHalf.im);
}

function estimateZetaZeroOrdinal(indexT: number): number {
  const t = indexToImag(indexT, false);
  const theta = riemannSiegelTheta(t);
  const { b1Star } = t <= 5000 ? calcB1Star(0.5, t) : { b1Star: complex(1, 0) };
  const argB = t <= 5000 ? Math.atan2(b1Star.im, b1Star.re) / Math.PI : 0;
  return Math.max(1, Math.round(theta / Math.PI + argB + 1.5));
}

function findCriticalLineZetaZerosAboveCatalog(
  lo: number,
  hi: number,
): Array<{ indexT: number; ordinal: number }> {
  if (!(hi > lo)) return [];
  const tLo = indexToImag(lo, false);
  const tHi = indexToImag(hi, false);
  const approxDensity = Math.max(1, Math.log(Math.max(tHi, 2 * Math.PI) / (2 * Math.PI)) / Math.PI);
  const steps = Math.max(64, Math.min(8000, Math.ceil((tHi - tLo) * approxDensity * 6)));
  const found: Array<{ indexT: number; ordinal: number }> = [];
  let prevT = lo;
  let prevZ = signedHardyZAtIndex(prevT);
  for (let i = 1; i <= steps; i += 1) {
    const curT = lo + ((hi - lo) * i) / steps;
    const curZ = signedHardyZAtIndex(curT);
    if (Number.isFinite(prevZ) && Number.isFinite(curZ) && prevZ * curZ <= 0) {
      let a = prevT;
      let b = curT;
      let za = prevZ;
      for (let iter = 0; iter < 28; iter += 1) {
        const mid = 0.5 * (a + b);
        const zm = signedHardyZAtIndex(mid);
        if (za * zm <= 0) {
          b = mid;
        } else {
          a = mid;
          za = zm;
        }
      }
      const rootT = 0.5 * (a + b);
      if (found.length === 0 || rootT - found[found.length - 1]!.indexT > 1e-8) {
        found.push({ indexT: rootT, ordinal: estimateZetaZeroOrdinal(rootT) });
      }
    }
    prevT = curT;
    prevZ = curZ;
  }
  return found;
}

/**
 * Collects and numbers all visible zero markers in the index interval
 * `[startIndex, startIndex + pathSpan]`, matching Figure 12's conventions:
 * - **Prograde ζ-zeros** (`Re Q(½, T_ζ) > 0`): numbered by critical-line ζ-zero
 *   ordinal `γ_n` (e.g. `γ122`, `γ147` in Figure 12b).
 * - **Retrograde ζ-zeros** (`Re Q(½, T_ζ) < 0`): numbered `#k` by cumulative
 *   right-half-plane / retrograde loop ordinal (e.g. `#17..#22` on `[6.1, 6.6]`).
 * - **f(s) zeros left of ½** (`σ₀ < 1/2`): plotted on the trajectory at `T = T₀`,
 *   numbered `f−#j` by cumulative left-of-line ordinal.
 * - **f(s) zeros right of ½** (`σ_* > 1/2`): plotted on the trajectory at `T = T_*`,
 *   numbered `f+#k` (`#17..#22` on `[6.1, 6.6]`, paired 1-to-1 with `#17..#22`).
 *
 * Why classification always checks `Q(½, T_ζ)` while position uses `Q(σ, T_ζ)`:
 * "prograde" and "retrograde" are intrinsic critical-line properties of each ζ-zero
 * (`Z′ F_im < 0` vs `> 0`), whereas dragging `σ` away from `1/2` lets the user watch
 * where those numbered ordinates move on the deformed off-line curve.
 *
 * @param params - Active interval, σ, visibility toggles, and loaded zero catalog
 * @returns Ordered list of Argand markers ready for WebGL rendering and label projection
 */
export function collectWindowZeroMarkers(params: {
  startIndex: number;
  pathSpan: number;
  sigma: number;
  usePolyImag?: boolean;
  indexMax?: number;
  direction?: PathDirectionMode;
  visibility: ZeroVisibilityFlags;
  catalog: LoadedZeroCatalog | null;
}): ZeroArgandMarker[] {
  const {
    startIndex,
    pathSpan,
    sigma,
    usePolyImag = false,
    indexMax = B1_STAR_OVER_F_INDEX_MAX,
    direction = "both",
    visibility,
    catalog,
  } = params;

  if (!(pathSpan > 0) || !Number.isFinite(startIndex)) {
    return [];
  }
  const { lo, hi } = computeB1StarOverFWindow(startIndex, pathSpan, indexMax, direction);
  if (!(hi > lo)) return [];

  const markers: ZeroArgandMarker[] = [];
  const rightFT = catalog?.rightFZeros.indexT ?? new Float64Array(0);

  if (visibility.showProgradeZeta || visibility.showRetrogradeZeta) {
    const zetaCandidates: Array<{ indexT: number; ordinal: number }> = [];
    if (catalog !== null && catalog.zetaZerosT.length > 0) {
      const catMax = catalog.zetaZerosT[catalog.zetaZerosT.length - 1]!;
      const i0 = lowerBoundFloat64(catalog.zetaZerosT, lo);
      const i1 = upperBoundFloat64(catalog.zetaZerosT, Math.min(hi, catMax));
      for (let i = i0; i < i1; i += 1) {
        zetaCandidates.push({ indexT: catalog.zetaZerosT[i]!, ordinal: i + 1 });
      }
      if (hi > catMax + 1e-7) {
        const extra = findCriticalLineZetaZerosAboveCatalog(Math.max(lo, catMax + 1e-7), hi);
        zetaCandidates.push(...extra);
      }
    } else {
      zetaCandidates.push(...findCriticalLineZetaZerosAboveCatalog(lo, hi));
    }

    // Track sequential retrograde index k so even when T_{ζ,k} sits slightly below
    // T_{*,k} (up to 0.0013 in T, e.g. #19 at T_ζ = 6.2200 vs T_* = 6.2213), #k matches Figure 12.
    let prevRetroNumber =
      rightFT.length > 0 ? upperBoundFloat64(rightFT, lo - 0.004) : 0;

    for (const cand of zetaCandidates) {
      const critSample = evalB1StarOverFAtIndex(0.5, cand.indexT);
      if (critSample.kind !== "value") continue;
      const isRetro = critSample.re < 0;
      if (isRetro && !visibility.showRetrogradeZeta) {
        prevRetroNumber += 1;
        continue;
      }
      if (!isRetro && !visibility.showProgradeZeta) {
        continue;
      }

      const plotted =
        !usePolyImag && Math.abs(sigma - 0.5) < 1e-12
          ? { re: critSample.re, im: 0 }
          : (() => {
              const s = evalB1StarOverFAtIndex(sigma, cand.indexT, { usePolyImag });
              return s.kind === "value" ? { re: s.re, im: s.im } : null;
            })();
      if (plotted === null) continue;

      if (isRetro) {
        let retroNum = prevRetroNumber + 1;
        if (rightFT.length > 0) {
          const nearCount = upperBoundFloat64(rightFT, cand.indexT + 0.004);
          if (nearCount > prevRetroNumber) {
            retroNum = nearCount;
          }
        }
        prevRetroNumber = retroNum;
        markers.push({
          key: `retro-${String(cand.ordinal)}`,
          kind: "retrogradeZeta",
          number: retroNum,
          label: `#${String(retroNum)}`,
          indexT: cand.indexT,
          sigmaZero: 0.5,
          re: plotted.re,
          im: plotted.im,
        });
      } else {
        markers.push({
          key: `pro-${String(cand.ordinal)}`,
          kind: "progradeZeta",
          number: cand.ordinal,
          label: `γ${String(cand.ordinal)}`,
          indexT: cand.indexT,
          sigmaZero: 0.5,
          re: plotted.re,
          im: plotted.im,
        });
      }
    }
  }

  if (visibility.showRightF && catalog !== null && catalog.rightFZeros.indexT.length > 0) {
    const i0 = lowerBoundFloat64(catalog.rightFZeros.indexT, lo);
    const i1 = upperBoundFloat64(catalog.rightFZeros.indexT, hi);
    for (let i = i0; i < i1; i += 1) {
      const idxT = catalog.rightFZeros.indexT[i]!;
      const sig0 = catalog.rightFZeros.sigma[i]!;
      const s = evalB1StarOverFAtIndex(sigma, idxT, { usePolyImag });
      if (s.kind !== "value") continue;
      const num = i + 1;
      markers.push({
        key: `rightF-${String(num)}`,
        kind: "rightF",
        number: num,
        label: `f+#${String(num)}`,
        indexT: idxT,
        sigmaZero: sig0,
        re: s.re,
        im: s.im,
      });
    }
  }

  if (visibility.showLeftF && catalog !== null && catalog.leftFZeros.indexT.length > 0) {
    const i0 = lowerBoundFloat64(catalog.leftFZeros.indexT, lo);
    const i1 = upperBoundFloat64(catalog.leftFZeros.indexT, hi);
    for (let i = i0; i < i1; i += 1) {
      const idxT = catalog.leftFZeros.indexT[i]!;
      const sig0 = catalog.leftFZeros.sigma[i]!;
      const s = evalB1StarOverFAtIndex(sigma, idxT, { usePolyImag });
      if (s.kind !== "value") continue;
      const num = i + 1;
      markers.push({
        key: `leftF-${String(num)}`,
        kind: "leftF",
        number: num,
        label: `f−#${String(num)}`,
        indexT: idxT,
        sigmaZero: sig0,
        re: s.re,
        im: s.im,
      });
    }
  }

  return markers;
}

function markerPriority(kind: ZeroMarkerKind): number {
  switch (kind) {
    case "retrogradeZeta":
      return 0;
    case "rightF":
      return 1;
    case "leftF":
      return 2;
    case "progradeZeta":
      return 3;
  }
}

function labelOffsetCss(kind: ZeroMarkerKind): { dx: number; dy: number } {
  switch (kind) {
    case "retrogradeZeta":
      return { dx: 0, dy: -16 };
    case "rightF":
      return { dx: 8, dy: -12 };
    case "leftF":
      return { dx: 8, dy: 8 };
    case "progradeZeta":
      return { dx: 0, dy: 11 };
  }
}

/**
 * Projects Argand zero markers into CSS coordinates and filters out overlapping
 * text labels so dense clusters (such as the 20 prograde ζ-zeros near (+1, 0) in
 * Figure 12b) remain clean when zoomed out while revealing every individual label
 * smoothly as the user zooms in.
 *
 * @param markers - Active zero markers in world coordinates
 * @param bounds - Current orthographic camera world bounds
 * @param canvasSize - Viewport width and height in CSS pixels
 * @returns Non-overlapping screen-positioned labels within the visible viewport
 */
export function projectAndCullZeroLabels(
  markers: readonly ZeroArgandMarker[],
  bounds: { left: number; right: number; top: number; bottom: number },
  canvasSize: { width: number; height: number },
): ScreenProjectedLabel[] {
  const worldW = Math.max(1e-9, bounds.right - bounds.left);
  const worldH = Math.max(1e-9, bounds.top - bounds.bottom);
  if (canvasSize.width < 10 || canvasSize.height < 10) return [];

  const sorted = [...markers].sort((a, b) => {
    const pa = markerPriority(a.kind);
    const pb = markerPriority(b.kind);
    if (pa !== pb) return pa - pb;
    return a.indexT - b.indexT;
  });

  const boxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
  const placed: ScreenProjectedLabel[] = [];

  for (const m of sorted) {
    const px = ((m.re - bounds.left) / worldW) * canvasSize.width;
    const py = ((bounds.top - m.im) / worldH) * canvasSize.height;
    if (px < -30 || py < -20 || px > canvasSize.width + 30 || py > canvasSize.height + 20) {
      continue;
    }
    const off = labelOffsetCss(m.kind);
    const estWidth = Math.max(24, m.label.length * 6.8 + 6);
    const estHeight = 14;
    const left = m.kind === "retrogradeZeta" || m.kind === "progradeZeta"
      ? px - 0.5 * estWidth + off.dx
      : px + off.dx;
    const top = py + off.dy;
    const box = {
      x0: left - 2,
      y0: top - 1,
      x1: left + estWidth + 2,
      y1: top + estHeight + 1,
    };

    let collides = false;
    for (const prev of boxes) {
      if (box.x0 < prev.x1 && box.x1 > prev.x0 && box.y0 < prev.y1 && box.y1 > prev.y0) {
        collides = true;
        break;
      }
    }
    if (collides) continue;

    boxes.push(box);
    placed.push({ ...m, left, top });
  }

  return placed;
}
