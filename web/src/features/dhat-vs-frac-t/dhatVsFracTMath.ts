import { indexToImag } from "@/shared/math/zetaEms";

export type DhatWindowMode = "full" | "q1" | "q3";

export type DhatSeriesVisibility = {
  d1: boolean;
  d2: boolean;
  asymp: boolean;
  lim: boolean;
};

export type DhatSampleRow = {
  x: number;
  d1: number;
  d2: number;
  a1: number;
  a2: number;
  lim: number;
};

export type DhatCurveDataset = {
  m: number;
  sigma: number;
  windowMode: DhatWindowMode;
  poles: readonly [number, number];
  xDom: readonly [number, number];
  yDom: readonly [number, number];
  rows: readonly DhatSampleRow[];
  tLow: number;
  tHigh: number;
  perturbationRatio: number;
};

/** Universal extrema of d(x) on (0, 1), where d'(x*) = 0 and all first-order σ curves pinch together. */
export const DHAT_PINCH_POINTS: readonly [number, number] = [0.162996, 0.837004];

export const DHAT_T_MIN = 1;
export const DHAT_T_MAX = 200;
export const DHAT_SIGMA_DEFAULT_MIN = -10;
export const DHAT_SIGMA_DEFAULT_MAX = 1;

const PI = Math.PI;
const TWO_PI = 2 * PI;
const LOG_TWO_PI = Math.log(TWO_PI);

const EM_BERNOULLI_COEFFS: readonly number[] = [
  1 / 12,
  -1 / 720,
  1 / 30240,
  -1 / 1209600,
  1 / 47900160,
];

const STIRLING_COEFFS: readonly number[] = [
  1 / 12,
  -1 / 360,
  1 / 1260,
  -1 / 1680,
  1 / 1188,
];

/**
 * Bit-exact IEEE-754 double literals for Kuznetsov's p=8 Gauss quadrature
 * (arXiv:2503.09519, Appendix), formatted to 17 significant digits.
 */
const KUZNETSOV_OMEGA_0: readonly [number, number] = [
  0.19260196330291032,
  0.024729869657956517,
];

const KUZNETSOV_OMEGA: readonly (readonly [number, number])[] = [
  [0.15829543273210941, 0.041491135692046],
  [0.07826728293587305, 0.0521551866762399],
  [0.019405950492474906, 0.029772865987776335],
  [0.0016911847719027556, 0.008938933548999207],
  [-0.00029947779866861684, 0.0015675419818302245],
  [-9.837202592542591e-5, 0.00015021080573527926],
  [-9.346989286415689e-6, 5.793852209955846e-6],
  [-2.451577304299236e-7, 6.134784898751457e-9],
];

const KUZNETSOV_LAMBDA: readonly (readonly [number, number])[] = [
  [0.1528454176136667, -0.11944068560387051],
  [0.30234622512894577, -0.2439896955044006],
  [0.45111958453178297, -0.37847977020944457],
  [0.6045637102972264, -0.5234868886290953],
  [0.7659657067596294, -0.6784055724135435],
  [0.938371150977889, -0.8453323612809752],
  [1.1281488378452884, -1.0307379475681577],
  [1.3530305586546683, -1.2525032781081322],
];

const MAX_PRECOMPUTED_LOG_N = 512;
const LOG_N = new Float64Array(MAX_PRECOMPUTED_LOG_N + 1);
for (let i = 1; i <= MAX_PRECOMPUTED_LOG_N; i += 1) {
  LOG_N[i] = Math.log(i);
}

function fastLogInt(n: number): number {
  return n <= MAX_PRECOMPUTED_LOG_N ? (LOG_N[n] ?? Math.log(n)) : Math.log(n);
}

/**
 * Evaluates the universal σ-independent large-T limit profile
 * d(x) = 1/2 - (1/2) tan(2πx) tan(2π(x - 1/4)(x - 3/4)) on x ∈ [0, 1],
 * resolving the removable 0/0 singularities at x = 1/4 and x = 3/4 smoothly.
 */
export function limitProfileD(x: number): number {
  const e1 = x - 0.25;
  if (Math.abs(e1) < 1e-5) {
    if (Math.abs(e1) < 1e-11) {
      return 0.25 + 0.5 * e1;
    }
    const b1 = TWO_PI * e1 * (x - 0.75);
    return Math.sin(PI * e1 + TWO_PI * e1 * e1) / (2 * Math.sin(TWO_PI * e1) * Math.cos(b1));
  }
  const e3 = x - 0.75;
  if (Math.abs(e3) < 1e-5) {
    if (Math.abs(e3) < 1e-11) {
      return 0.75 + 0.5 * e3;
    }
    const b3 = TWO_PI * (x - 0.25) * e3;
    return 1 - Math.sin(-PI * e3 + TWO_PI * e3 * e3) / (2 * Math.sin(-TWO_PI * e3) * Math.cos(b3));
  }
  return 0.5 - 0.5 * Math.tan(TWO_PI * x) * Math.tan(TWO_PI * e1 * e3);
}

/**
 * Centered finite-difference derivative d'(x) of {@link limitProfileD} on (0, 1).
 * Equals +1/2 at both removable singularities x = 1/4 and x = 3/4, and vanishes at
 * the two pinch points x* ≈ 0.162996 and 1 - x* ≈ 0.837004.
 */
export function limitProfileDeriv(x: number): number {
  const h = 1e-6;
  const xm = x - h < 1e-8 ? x : x - h;
  const xp = x + h > 1 - 1e-8 ? x : x + h;
  return (limitProfileD(xp) - limitProfileD(xm)) / (xp - xm);
}

/**
 * Computes ln|χ(σ + it)| and continuous unwrapped phase arg χ(σ + it) for t > 0
 * and arbitrary real σ without overflow or underflow, by always evaluating
 * Stirling's series in the right half-plane Re(z) ≥ 1/2 and reflecting via
 * χ(s) · conj(χ(1 - conj(s))) = 1 when σ < 1/2.
 */
export function logChiMagArg(sigma: number, t: number): { logMag: number; arg: number } {
  const sp = sigma >= 0.5 ? sigma : 1 - sigma;
  const r2 = sp * sp + t * t;
  const r = Math.sqrt(r2);
  const lzr = Math.log(r);
  const lzi = Math.atan2(t, sp);
  let lgr = (sp - 0.5) * lzr - t * lzi - sp + 0.5 * LOG_TWO_PI;
  let lgi = (sp - 0.5) * lzi + t * lzr - t;

  const invR = sp / r2;
  const invI = -t / r2;
  const inv2R = invR * invR - invI * invI;
  const inv2I = 2 * invR * invI;
  let pzr = invR;
  let pzi = invI;
  for (let k = 0; k < STIRLING_COEFFS.length; k += 1) {
    const c = STIRLING_COEFFS[k] ?? 0;
    lgr += c * pzr;
    lgi += c * pzi;
    const nr = pzr * inv2R - pzi * inv2I;
    const ni = pzr * inv2I + pzi * inv2R;
    pzr = nr;
    pzi = ni;
  }

  const lchiR = sp * LOG_TWO_PI - lgr - 0.5 * PI * t;
  const lchiI = t * LOG_TWO_PI - lgi + 0.5 * PI * sp;
  return {
    logMag: sigma >= 0.5 ? lchiR : -lchiR,
    arg: lchiI,
  };
}

function evalZetaTailRight(sigmaP: number, t: number, startN: number): readonly [number, number] {
  const K = Math.max(startN + 36, Math.ceil(0.68 * t) + 36);
  let reS = 0;
  let imS = 0;
  for (let n = startN; n < K; n += 1) {
    const ln = fastLogInt(n);
    const mag = Math.exp(-sigmaP * ln);
    const ang = -t * ln;
    reS += mag * Math.cos(ang);
    imS += mag * Math.sin(ang);
  }
  const lK = fastLogInt(K);
  const ksMag = Math.exp(-sigmaP * lK);
  const ksRe = ksMag * Math.cos(-t * lK);
  const ksIm = ksMag * Math.sin(-t * lK);
  const sm1 = sigmaP - 1;
  const denom = sm1 * sm1 + t * t;
  reS += (K * ksRe * sm1 + K * ksIm * t) / denom + 0.5 * ksRe;
  imS += (K * ksIm * sm1 - K * ksRe * t) / denom + 0.5 * ksIm;

  let pr = sigmaP;
  let pi = t;
  const invK2 = 1 / (K * K);
  let scale = 1 / K;
  for (let j = 0; j < EM_BERNOULLI_COEFFS.length; j += 1) {
    const c = EM_BERNOULLI_COEFFS[j] ?? 0;
    reS += c * scale * (pr * ksRe - pi * ksIm);
    imS += c * scale * (pr * ksIm + pi * ksRe);
    const a1 = sigmaP + 2 * j + 1;
    const a2 = sigmaP + 2 * j + 2;
    const npr = pr * a1 - pi * t;
    const npi = pr * t + pi * a1;
    pr = npr * a2 - npi * t;
    pi = npr * t + npi * a2;
    scale *= invK2;
  }
  return [reS, imS];
}

/**
 * Computes (m + 1)^r · I₁(r + it) via Kuznetsov's 8-node Gauss quadrature in O(1) time.
 * Scaling by ((m + 1) / (m + 1/2))^r keeps the result O(1) for all real r and m ≥ 6,
 * avoiding floating-point overflow/underflow even at large negative σ or high T.
 */
function zakScaledI1(r: number, m: number, t: number): readonly [number, number] {
  const hp = m + 0.5;
  let sumRe = KUZNETSOV_OMEGA_0[0];
  let sumIm = KUZNETSOV_OMEGA_0[1];

  for (let j = 0; j < KUZNETSOV_LAMBDA.length; j += 1) {
    const lj = KUZNETSOV_LAMBDA[j];
    const wj = KUZNETSOV_OMEGA[j];
    if (lj === undefined || wj === undefined) continue;
    const lRe = lj[0];
    const lIm = lj[1];
    // i * lambda = -lIm + i * lRe
    const a1Re = 1 - lIm / hp;
    const a1Im = lRe / hp;
    const a2Re = 1 + lIm / hp;
    const a2Im = -lRe / hp;

    const logA1Re = 0.5 * Math.log(a1Re * a1Re + a1Im * a1Im);
    const logA1Im = Math.atan2(a1Im, a1Re);
    const e1Re = -TWO_PI * hp * lRe - (r * logA1Re - t * logA1Im);
    const e1Im = -TWO_PI * hp * lIm - (r * logA1Im + t * logA1Re);

    const logA2Re = 0.5 * Math.log(a2Re * a2Re + a2Im * a2Im);
    const logA2Im = Math.atan2(a2Im, a2Re);
    const e2Re = TWO_PI * hp * lRe - (r * logA2Re - t * logA2Im);
    const e2Im = TWO_PI * hp * lIm - (r * logA2Im + t * logA2Re);

    const exp1Mag = Math.exp(e1Re);
    const exp2Mag = Math.exp(e2Re);
    const pairRe = exp1Mag * Math.cos(e1Im) + exp2Mag * Math.cos(e2Im);
    const pairIm = exp1Mag * Math.sin(e1Im) + exp2Mag * Math.sin(e2Im);

    sumRe += wj[0] * pairRe - wj[1] * pairIm;
    sumIm += wj[0] * pairIm + wj[1] * pairRe;
  }

  const ratioMag = Math.pow((m + 1) / hp, r);
  const phaseAng = -t * Math.log(hp);
  const rotRe = ratioMag * Math.cos(phaseAng);
  const rotIm = ratioMag * Math.sin(phaseAng);
  return [rotRe * sumRe - rotIm * sumIm, rotRe * sumIm + rotIm * sumRe];
}

/**
 * Evaluates the exact normalized fractional summand weights d̂₁(m + x; σ) and d̂₂(m + x; σ)
 * defined uniquely when the two next links (m+1)^(-s) and χ(s)(m+1)^(s-1) are non-collinear:
 *   ζ(s) - Σ₁(m) - Σ₂(m) = d̂₁ · (m+1)^(-s) + d̂₂ · χ(s)(m+1)^(s-1),  s = σ + i I(m + x).
 *
 * Uses right-half-plane Euler–Maclaurin for m ≤ 5 (t < 266) and overflow-free log-scaled
 * Kuznetsov p=8 Gauss quadrature in O(1) time for all m ≥ 6 (verified to < 2.5e-8 across
 * m ∈ [1, 200] and σ ∈ [-10, 1] against 160-digit mpmath).
 */
export function evalExactDhatPair(
  m: number,
  x: number,
  sigma: number,
): { d1: number; d2: number; sin2U: number } {
  const T = m + x;
  const t = indexToImag(T, false);
  const M = m + 1;
  const logM = fastLogInt(M);
  const { logMag: lchiR, arg: psi } = logChiMagArg(sigma, t);
  const omegaAng = t * logM;
  const u = omegaAng + 0.5 * psi;
  const twoU = 2 * u;
  const sin2U = Math.sin(twoU);
  const onCriticalLine = Math.abs(sigma - 0.5) < 1e-12;
  if (!onCriticalLine && Math.abs(sin2U) < 1e-9) {
    return { d1: Number.NaN, d2: Number.NaN, sin2U };
  }
  const cw = Math.cos(omegaAng);
  const sw = Math.sin(omegaAng);
  const cos2U = Math.cos(twoU);

  if (m <= 5) {
    const chMag = Math.exp(lchiR);
    const chRe = chMag * Math.cos(psi);
    const chIm = chMag * Math.sin(psi);
    let rRe = 0;
    let rIm = 0;
    if (sigma >= 0.5) {
      const tail1 = evalZetaTailRight(sigma, t, M);
      let s2r = 0;
      let s2i = 0;
      for (let n = 1; n <= m; n += 1) {
        const ln = fastLogInt(n);
        const m2 = Math.exp((sigma - 1) * ln);
        s2r += m2 * Math.cos(t * ln);
        s2i += m2 * Math.sin(t * ln);
      }
      rRe = tail1[0] - (chRe * s2r - chIm * s2i);
      rIm = tail1[1] - (chRe * s2i + chIm * s2r);
    } else {
      const tail2 = evalZetaTailRight(1 - sigma, t, M);
      const zm2Re = chRe * tail2[0] + chIm * tail2[1];
      const zm2Im = -chRe * tail2[1] + chIm * tail2[0];
      let s1r = 0;
      let s1i = 0;
      for (let n = 1; n <= m; n += 1) {
        const ln = fastLogInt(n);
        const m1 = Math.exp(-sigma * ln);
        s1r += m1 * Math.cos(t * ln);
        s1i -= m1 * Math.sin(t * ln);
      }
      rRe = zm2Re - s1r;
      rIm = zm2Im - s1i;
    }
    if (onCriticalLine) {
      // On σ = 1/2, R(s) = 2·(m+1)^(-1/2)·θ·e^(i ψ/2)·cos(u), with |cos(u)| = 1 at sin(u) = 0.
      const halfPsi = 0.5 * psi;
      const rProj = rRe * Math.cos(halfPsi) + rIm * Math.sin(halfPsi);
      const theta = (Math.sqrt(M) * rProj) / (2 * Math.cos(u));
      return { d1: theta, d2: theta, sin2U };
    }
    const rwRe = rRe * cw - rIm * sw;
    const rwIm = rRe * sw + rIm * cw;
    const rawD2 = rwIm / sin2U;
    const rawD1 = rwRe - rawD2 * cos2U;
    return {
      d1: Math.exp(sigma * logM) * rawD1,
      d2: Math.exp((1 - sigma) * logM - lchiR) * rawD2,
      sin2U,
    };
  }

  const sign = m % 2 === 1 ? -1 : 1;
  const a1 = zakScaledI1(sigma, m, t);
  if (onCriticalLine) {
    // On σ = 1/2, M^(1/2)·R·e^(-i ψ/2) = -(-1)^m · Re(A₁ · e^(-i ψ/2)) = 2·θ·cos(u).
    const halfPsi = 0.5 * psi;
    const proj = a1[0] * Math.cos(halfPsi) + a1[1] * Math.sin(halfPsi);
    const theta = (-sign * proj) / (2 * Math.cos(u));
    return { d1: theta, d2: theta, sin2U };
  }
  const a2ConjSrc = zakScaledI1(1 - sigma, m, t);
  const a2Re = a2ConjSrc[0];
  const a2Im = -a2ConjSrc[1];

  const logRatio = lchiR + (2 * sigma - 1) * logM;
  const ratioMag = Math.exp(logRatio);
  const scRe = ratioMag * Math.cos(psi);
  const scIm = ratioMag * Math.sin(psi);

  const mSigRRe = -0.5 * sign * (a1[0] + (scRe * a2Re - scIm * a2Im));
  const mSigRIm = -0.5 * sign * (a1[1] + (scRe * a2Im + scIm * a2Re));
  const mSigRwRe = mSigRRe * cw - mSigRIm * sw;
  const mSigRwIm = mSigRRe * sw + mSigRIm * cw;

  const mSigD2 = mSigRwIm / sin2U;
  const dhat1 = mSigRwRe - mSigD2 * cos2U;
  const dhat2 = mSigD2 / ratioMag;
  return { d1: dhat1, d2: dhat2, sin2U };
}

/**
 * Evaluates the closed-form first-order off-line pole approximation
 *   d̂₁,₂(T; σ) ≈ d(x) ∓ ((σ - 1/2) / (T + 1/2)) · d'(x) / (4π tan β_T(x)),
 * where β_T(x) carries the finite-T parallel-link phase shift so the simple poles of
 * the approximation align with the exact collinearity points of the two next links.
 */
export function evalAsymptoticDhatPair(
  m: number,
  x: number,
  sigma: number,
): { a1: number; a2: number; lim: number } {
  const T = m + x;
  const b = T + 0.5;
  const dx = limitProfileD(x);
  const dp = limitProfileDeriv(x);
  const h = 0.5 - x;
  const dsig = sigma - 0.5;
  const beta = TWO_PI * (x - 0.25) * (x - 0.75);
  const chiShift = (dsig * dsig) / (8 * PI * b * b);
  const betaT = beta + (PI / (6 * b)) * h * (1 - 4 * h * h) + chiShift;
  const tb = Math.tan(betaT);
  if (Math.abs(tb) < 1e-9) {
    return { a1: Number.NaN, a2: Number.NaN, lim: dx };
  }
  const split = -((dsig / b) * dp) / (4 * PI * tb);
  return { a1: dx + split, a2: dx - split, lim: dx };
}

/**
 * Locates the exact fractional index x ∈ (0, 1) near xGuess (1/4 or 3/4) where the two
 * next links (m+1)^(-s) and χ(s)(m+1)^(s-1) become collinear (sin(u) = 0).
 */
export function findExactPoleNear(m: number, sigma: number, xGuess: number): number {
  const lo = Math.max(0.005, xGuess - 0.12);
  const hi = Math.min(0.995, xGuess + 0.12);
  const logM = fastLogInt(m + 1);
  const evalSinU = (x: number): number => {
    const T = m + x;
    const t = indexToImag(T, false);
    const { arg: psi } = logChiMagArg(sigma, t);
    return Math.sin(t * logM + 0.5 * psi);
  };

  const scanSteps = 60;
  let a = lo;
  let fa = evalSinU(a);
  let bestRoot: number | null = null;
  let bestDist = 1e9;

  for (let s = 1; s <= scanSteps; s += 1) {
    const b = lo + (hi - lo) * (s / scanSteps);
    const fb = evalSinU(b);
    if (fa * fb <= 0) {
      let l = a;
      let r = b;
      let fl = fa;
      for (let it = 0; it < 36; it += 1) {
        const mid = 0.5 * (l + r);
        const fm = evalSinU(mid);
        if (fl * fm <= 0) {
          r = mid;
        } else {
          l = mid;
          fl = fm;
        }
      }
      const root = 0.5 * (l + r);
      const dist = Math.abs(root - xGuess);
      if (dist < bestDist) {
        bestDist = dist;
        bestRoot = root;
      }
    }
    a = b;
    fa = fb;
  }

  return bestRoot ?? xGuess + 1 / (32 * (m + xGuess + 0.5));
}

/**
 * Builds the sampled curve dataset, adaptive pole-refined x-grid, and viewing domains
 * for a unit index interval m < T < m + 1 at real part σ.
 */
export function computeDhatCurveDataset(params: {
  m: number;
  sigma: number;
  windowMode: DhatWindowMode;
}): DhatCurveDataset {
  const m = Math.max(DHAT_T_MIN, Math.round(params.m));
  const sig = params.sigma;
  const p1 = findExactPoleNear(m, sig, 0.25);
  const p3 = findExactPoleNear(m, sig, 0.75);
  const poles: readonly [number, number] = [p1, p3];
  const ratio = Math.abs(sig - 0.5) / (m + 0.5);

  let x0 = 0.002;
  let x1 = 0.998;
  let xDom: readonly [number, number] = [0, 1];
  let yDom: readonly [number, number] = [0, 1];

  if (params.windowMode === "q1") {
    const span1 = Math.max(0.012, Math.min(0.2, (0.28 + 0.35 * Math.abs(sig - 0.5)) / (m + 0.75)));
    x0 = Math.max(0.005, p1 - span1);
    x1 = Math.min(0.495, p1 + span1);
    const pad1 = Math.max(1.2, Math.min(5.0, 1.15 + 2.2 * ratio));
    xDom = [x0, x1];
    yDom = [0.25 - pad1, 0.25 + pad1];
  } else if (params.windowMode === "q3") {
    const span3 = Math.max(0.012, Math.min(0.2, (0.28 + 0.35 * Math.abs(sig - 0.5)) / (m + 1.25)));
    x0 = Math.max(0.505, p3 - span3);
    x1 = Math.min(0.995, p3 + span3);
    const pad3 = Math.max(1.2, Math.min(5.0, 1.15 + 2.2 * ratio));
    xDom = [x0, x1];
    yDom = [0.75 - pad3, 0.75 + pad3];
  } else {
    xDom = [0, 1];
    yDom = [0, 1];
  }

  const baseCount = params.windowMode === "full" ? 380 : 280;
  const xs: number[] = [];
  for (let i = 0; i <= baseCount; i += 1) {
    xs.push(x0 + (x1 - x0) * (i / baseCount));
  }
  const poleOffsets = [-0.006, -0.003, -0.0015, -0.0007, -0.0003, 0.0003, 0.0007, 0.0015, 0.003, 0.006];
  for (const px of poles) {
    if (px > x0 && px < x1) {
      for (const off of poleOffsets) {
        const cand = px + off * (x1 - x0);
        if (cand > x0 && cand < x1) {
          xs.push(cand);
        }
      }
    }
  }
  xs.sort((a, b) => a - b);

  const isCriticalLine = Math.abs(sig - 0.5) < 1e-7;
  const rows: DhatSampleRow[] = [];
  for (let k = 0; k < xs.length; k += 1) {
    const xv = xs[k];
    if (xv === undefined) continue;
    const prev = k > 0 ? xs[k - 1] : undefined;
    if (prev !== undefined && xv - prev < 1e-7) continue;

    if (!isCriticalLine && (Math.abs(xv - p1) < 1e-5 || Math.abs(xv - p3) < 1e-5)) {
      rows.push({
        x: xv,
        d1: Number.NaN,
        d2: Number.NaN,
        a1: Number.NaN,
        a2: Number.NaN,
        lim: limitProfileD(xv),
      });
      continue;
    }

    const ex = evalExactDhatPair(m, xv, sig);
    const asy = evalAsymptoticDhatPair(m, xv, sig);
    rows.push({
      x: xv,
      d1: ex.d1,
      d2: ex.d2,
      a1: asy.a1,
      a2: asy.a2,
      lim: asy.lim,
    });
  }

  return {
    m,
    sigma: sig,
    windowMode: params.windowMode,
    poles,
    xDom,
    yDom,
    rows,
    tLow: indexToImag(m, false),
    tHigh: indexToImag(m + 1, false),
    perturbationRatio: ratio,
  };
}

/**
 * Splits a sampled series into continuous polyline segments, breaking cleanly across
 * vertical pole asymptotes and clamping extreme off-frame excursions so SVG paths never
 * draw spurious vertical jump connectors across poles.
 */
export function splitSafeDhatSegments(
  rows: readonly DhatSampleRow[],
  poles: readonly [number, number],
  yDom: readonly [number, number],
  pickValue: (row: DhatSampleRow) => number,
): (readonly [number, number])[][] {
  const ySpan = yDom[1] - yDom[0];
  const yCapMin = yDom[0] - 0.5 * ySpan;
  const yCapMax = yDom[1] + 0.5 * ySpan;
  const segments: (readonly [number, number])[][] = [];
  let current: (readonly [number, number])[] = [];
  let prevFinite: readonly [number, number] | null = null;

  const spansPole = (xa: number, xb: number): boolean =>
    (xa < poles[0] && xb > poles[0]) || (xa < poles[1] && xb > poles[1]);

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row === undefined) continue;
    const v = pickValue(row);
    const x = row.x;

    if (!Number.isFinite(v)) {
      if (current.length > 1) {
        segments.push(current);
      }
      current = [];
      prevFinite = null;
      continue;
    }

    const inCap = v >= yCapMin && v <= yCapMax;
    if (!inCap) {
      if (current.length > 0) {
        const last = current[current.length - 1];
        if (last !== undefined && !spansPole(last[0], x) && Math.abs(v - last[1]) > 1e-12) {
          const yBound = v > yCapMax ? yCapMax : yCapMin;
          const alpha = (yBound - last[1]) / (v - last[1]);
          if (alpha >= 0 && alpha <= 1) {
            current.push([last[0] + alpha * (x - last[0]), yBound]);
          }
        }
        if (current.length > 1) {
          segments.push(current);
        }
        current = [];
      }
      prevFinite = [x, v];
      continue;
    }

    if (current.length > 0) {
      const last = current[current.length - 1];
      if (
        last !== undefined &&
        (spansPole(last[0], x) || Math.abs(v - last[1]) > 1.6 * ySpan)
      ) {
        if (current.length > 1) {
          segments.push(current);
        }
        current = [];
      }
    }

    if (current.length === 0 && prevFinite !== null && !spansPole(prevFinite[0], x)) {
      const pv = prevFinite[1];
      if ((pv > yCapMax || pv < yCapMin) && Math.abs(v - pv) > 1e-12) {
        const yBound = pv > yCapMax ? yCapMax : yCapMin;
        const alpha = (yBound - pv) / (v - pv);
        if (alpha >= 0 && alpha <= 1) {
          current.push([prevFinite[0] + alpha * (x - prevFinite[0]), yBound]);
        }
      }
    }

    current.push([x, v]);
    prevFinite = [x, v];
  }

  if (current.length > 1) {
    segments.push(current);
  }
  return segments;
}
