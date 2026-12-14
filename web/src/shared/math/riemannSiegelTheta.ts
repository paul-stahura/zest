import type { Point2 } from "@/shared/io/types";
import {
  complex,
  complexAdd,
  complexDiv,
  complexLog,
  complexMul,
  complexSub,
  type Complex,
} from "@/shared/math/complex";

const LOG_2PI = Math.log(2 * Math.PI);
const LOG_PI = Math.log(Math.PI);

// Lanczos coefficients for g = 7 (Numerical Recipes / Wikipedia). Accurate to
// about 1e−15 on Re z > 0, which is the half-plane the reflection below lands in.
const LANCZOS_G = 7;
const LANCZOS_P = [
  0.99999999999980993,
  676.5203681218851,
  -1259.1392167224028,
  771.32342877765313,
  -176.61502916214059,
  12.507343278686905,
  -0.13857109526572012,
  9.9843695780195716e-6,
  1.5056327351493116e-7,
] as const;

/**
 * log Γ(z) for Re z ≥ 1/2. The argument is shifted by −1 to match the g=7
 * series, which approximates Γ(z) after that shift.
 */
function logGammaRightHalf(zIn: Complex): Complex {
  const z = complexSub(zIn, complex(1, 0));
  let acc = complex(LANCZOS_P[0], 0);
  for (let i = 1; i < LANCZOS_P.length; i += 1) {
    acc = complexAdd(acc, complexDiv(complex(LANCZOS_P[i] ?? 0, 0), complexAdd(z, complex(i, 0))));
  }
  const t = complexAdd(z, complex(LANCZOS_G + 0.5, 0));
  const zPlusHalf = complexAdd(z, complex(0.5, 0));
  return complexAdd(
    complexSub(complexAdd(complex(0.5 * LOG_2PI, 0), complexLog(acc)), t),
    complexMul(zPlusHalf, complexLog(t)),
  );
}

/**
 * Imaginary part of log sin(π(1/4 + i t/2)) for t ≥ 0.
 * sin(π/4 + i y) = e^y · (√2/4) · ((1+e^{−2y}) + i(1−e^{−2y})), y = π t/2,
 * and the real prefactor does not contribute to the argument.
 */
function imagLogSinQuarter(t: number): number {
  const y = (Math.PI * t) / 2;
  const e2 = Math.exp(-2 * y);
  return Math.atan2(1 - e2, 1 + e2);
}

/**
 * Riemann–Siegel theta ϑ(t) = Im log Γ(1/4 + i t/2) − (t/2) log π.
 *
 * Multiplication by e^{iϑ(t)} is the rotation that puts ζ(1/2+it) on the real
 * axis, because Z(t) = e^{iϑ(t)} ζ(1/2+it) is real. Γ(1/4+it/2) has real part
 * 1/4, so the reflection Γ(z)Γ(1−z) = π/sin(πz) moves the log-gamma evaluation
 * into Re w = 3/4, where the Lanczos series applies directly. ϑ is an odd
 * function, so t < 0 is reduced to the positive side.
 */
export function riemannSiegelTheta(t: number): number {
  if (!Number.isFinite(t) || t === 0) return 0;
  if (t < 0) return -riemannSiegelTheta(-t);
  const logGammaOneMinus = logGammaRightHalf(complex(0.75, -t / 2));
  const imagLogGamma = -imagLogSinQuarter(t) - logGammaOneMinus.im;
  return imagLogGamma - (t / 2) * LOG_PI;
}

/**
 * Wraps an angle (radians) into (−π, π]. Normalizing −π to +π keeps symmetric
 * evaluations such as ψ(σ, t) and ψ(1 − σ, t) identical even on the branch cut.
 */
function wrapAnglePi(angle: number): number {
  const twoPi = 2 * Math.PI;
  let w = angle % twoPi;
  if (w <= -Math.PI) w += twoPi;
  else if (w > Math.PI) w -= twoPi;
  return w === 0 ? 0 : w;
}

/**
 * Principal argument of sin(π(x + i y)) without overflow for large |y| or
 * catastrophic cancellation for tiny |y|.
 *
 * Factoring out (1/2)e^{|π y|} > 0 leaves:
 *   sin(π x)(1 + e^{−2|π y|}) + i · sgn(y) cos(π x)(1 − e^{−2|π y|}),
 * where −expm1(−2|π y|) preserves full float64 precision down to |y| ~ 1e−300.
 */
function argSinPi(x: number, y: number): number {
  const xMod2 = x - 2 * Math.floor(x / 2);
  const u = Math.PI * xMod2;
  const sinU = Math.sin(u);
  const cosU = Math.cos(u);
  const absV = Math.PI * Math.abs(y);
  const e2 = Math.exp(-2 * absV);
  const oneMinusE2 = -Math.expm1(-2 * absV);
  const re = sinU * (1 + e2);
  const im = y >= 0 ? cosU * oneMinusE2 : -cosU * oneMinusE2;
  if (re === 0 && im === 0) return 0;
  return Math.atan2(im, re);
}

/**
 * Argument of Γ(x + i y) modulo 2π across the entire complex plane.
 * Uses Lanczos directly on Re z ≥ 1/2 and Euler's reflection
 * Γ(z) = π / (sin(π z) Γ(1 − z)) on Re z < 1/2 so extreme σ never overflows.
 */
function argGamma(x: number, y: number): number {
  if (x >= 0.5) {
    return logGammaRightHalf(complex(x, y)).im;
  }
  return -argSinPi(x, y) - logGammaRightHalf(complex(1 - x, -y)).im;
}

/**
 * Phase ψ(σ, t) = arg χ(σ + i t) ∈ (−π, π] of Riemann's functional-equation
 * factor χ(s) = π^{s − 1/2} Γ((1 − s)/2) / Γ(s/2).
 *
 * Evaluated in log-gamma space rather than from |χ|e^{iψ} so that:
 *   1. ψ(1 − σ, t) = ψ(σ, t) holds to machine precision (~1e−15) for all σ, t,
 *   2. on σ = 1/2 it reduces identically to −2ϑ(t) (mod 2π), and
 *   3. large negative or positive σ never overflows float64.
 * When t = 0 hits a real-axis pole/zero of χ (integer σ), the upper-half-plane
 * limit t → 0⁺ is taken so ψ varies continuously as the T slider reaches 0.
 */
export function chiPhasePsi(sigma: number, t: number): number {
  if (!Number.isFinite(sigma) || !Number.isFinite(t)) return 0;
  const imag = t === 0 && Number.isInteger(sigma) ? 1e-15 : t;
  const argNum = argGamma((1 - sigma) / 2, -imag / 2);
  const argDen = argGamma(sigma / 2, imag / 2);
  return wrapAnglePi(imag * LOG_PI + argNum - argDen);
}

/**
 * Unit direction vector i·e^{iψ/2} = (−sin(ψ/2), cos(ψ/2)) of the world-frame
 * symmetry axis ℝ·i·e^{iψ/2} through the origin, where ψ = arg χ(σ + i t).
 *
 * Why this axis: at any symmetric off-line zero pair s₀, 1 − s̄₀ (and for any
 * mirror pair mapped by w ↦ −χ(s)w̄), −χ(s)·conj(i·e^{iψ/2}) = |χ(s)|·i·e^{iψ/2},
 * so ℝ·i·e^{iψ/2} is the fixed reflection axis of w ↦ −χ(s)w̄; on σ = 1/2,
 * ψ = −2ϑ(t) and i·e^{iψ/2} = ±i·e^{−iϑ(t)} is the perpendicular bisector of Oζ.
 */
export function symmetryAxisDirection(sigma: number, t: number): Point2 {
  const halfPsi = 0.5 * chiPhasePsi(sigma, t);
  return {
    x: -Math.sin(halfPsi),
    y: Math.cos(halfPsi),
  };
}

/**
 * Returns true when the symmetry toggle is enabled and σ differs from 1/2
 * enough that the partner forward spiral at 1 − σ is distinct from the primary
 * forward spiral at σ (avoiding redundant geometry on the critical line or
 * whenever symmetry display is turned off).
 */
export function shouldShowSymmetricForwardSpiral(
  sigma: number,
  showSymmetryAxis: boolean,
): boolean {
  return showSymmetryAxis && Number.isFinite(sigma) && Math.abs(sigma - 0.5) > 1e-9;
}
