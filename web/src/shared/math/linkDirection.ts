/**
 * Direction αₙ = −t ln n of link n, the Dirichlet term n^{−s} = n^{−σ}·e^{−it ln n}, measured
 * from the +x axis in degrees and wrapped to (−180°, 180°]. Signed so an angle arc can sweep
 * the short way round: positive is counter-clockwise, negative clockwise. Reduced in whole
 * turns before converting, so the angle stays accurate at large t.
 */
export function linkDirectionDeg(t: number, n: number): number {
  const turns = (-t * Math.log(n)) / (2 * Math.PI);
  const deg = (turns - Math.round(turns)) * 360;
  return deg === -180 ? 180 : deg;
}
