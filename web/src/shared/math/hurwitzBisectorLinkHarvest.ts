import type { HurwitzCoeff } from "@/shared/math/lFunctionCalculator";
import {
  calcNLinks,
  calculateHurwitzCharacterTarget,
  calculateHurwitzCharacterVectors,
  flipLFunctionVectorsOriginToTarget,
} from "@/shared/math/lFunctionCalculator";
import { complex } from "@/shared/math/complex";
import { midPerpProgressionCoeffs } from "@/shared/math/hurwitzMidPerpSearch";
import { indexToImag } from "@/shared/math/zetaEms";
import {
  hurwitzBisectorLinkIndex,
  hurwitzBisectorLinkNumber,
  locateHurwitzBisectorCrossing,
  listHurwitzTripleCrossings,
} from "@/shared/math/hurwitzBisectorLink";
import {
  foldHandoffKind,
  HURWITZ_NEAR_ORIGIN,
  isHurwitzNearOrigin,
  type FoldHandoffKind,
} from "@/shared/math/hurwitzLinkFold";

export const CHI_NEG_I: readonly HurwitzCoeff[] = [
  { re: 0, im: -1 },
  { re: 1, im: 0 },
];

/** Frozen formula table χ=(1−√q, 1^{q−1}), i.e. ω=1. */
export function formulaChiOmegaOne(q: number): HurwitzCoeff[] {
  return midPerpProgressionCoeffs(q, complex(1, 0));
}

export type BisectorLinkHandoff = FoldHandoffKind | "plain";

export type HuntReject =
  | "near-origin"
  | "no-legal-host"
  | "refused-skip"
  | "refused-decrease"
  | "too-few-links";

export type BisectorLinkSample = {
  T: number;
  t: number;
  absH: number;
  nTriples: number;
  uniqueTriple: boolean;
  tripleLinks: readonly number[];
  /** Last accepted host, including on reject rows. */
  heldK: number | null;
  k: number | null;
  frac: number | null;
  skip: number | null;
  handoff: BisectorLinkHandoff | null;
  reject: HuntReject | null;
};

export type KeptHuntRow = BisectorLinkSample & {
  k: number;
  frac: number;
  skip: number;
  reject: null;
};

/**
 * Kept hosts only. Reject rows stay in the full harvest.
 */
export function isKeptHuntRow(s: BisectorLinkSample): s is KeptHuntRow {
  return s.reject === null && s.k !== null && s.frac !== null && s.skip !== null;
}

export function keptHuntRows(rows: readonly BisectorLinkSample[]): KeptHuntRow[] {
  return rows.filter(isKeptHuntRow);
}

export type UniqueGuidePoint = {
  T: number;
  k: number;
};

/**
 * Every T where the bisector meets exactly one link.
 *
 * A unique triple is the only time the geometry names a host without
 * a cloud of extras. Consecutive uniques at 86° sit on odd k and skip
 * the even, so the even is the only legal value between them.
 */
export function uniqueGuidePoints(rows: readonly BisectorLinkSample[]): UniqueGuidePoint[] {
  const guides: UniqueGuidePoint[] = [];
  for (const row of rows) {
    if (row.tripleLinks.length !== 1) continue;
    const k = row.tripleLinks[0];
    if (k === undefined) continue;
    guides.push({ T: row.T, k });
  }
  return guides;
}

/**
 * Legal hosts between the last unique at or before T and the next unique.
 *
 * When neighboring guides differ by 2, the open interval is those two
 * odds' even neighbor only. The later unique is admitted on its own tick
 * so a +2 snap never happens in one step.
 */
export function uniqueGuideAllowedK(
  guides: readonly UniqueGuidePoint[],
  T: number,
  uniqueK: number | null,
): { lo: number; hi: number } | null {
  let prev: UniqueGuidePoint | null = null;
  let next: UniqueGuidePoint | null = null;
  for (const g of guides) {
    if (g.T < T) prev = g;
    if (g.T >= T && next === null) next = g;
  }
  if (prev === null) {
    if (next === null) return null;
    return { lo: next.k, hi: next.k };
  }
  if (next === null) return { lo: prev.k, hi: prev.k + 1 };
  if (next.k === prev.k) return { lo: prev.k, hi: prev.k };
  if (next.k === prev.k + 1) return { lo: prev.k, hi: next.k };
  if (next.k === prev.k + 2) {
    if (uniqueK === next.k) return { lo: prev.k, hi: next.k };
    return { lo: prev.k, hi: prev.k + 1 };
  }
  return { lo: prev.k, hi: prev.k + 1 };
}

function cloneHuntRow(
  row: BisectorLinkSample,
  extra: Partial<BisectorLinkSample>,
): BisectorLinkSample {
  return {
    T: row.T,
    t: row.t,
    absH: row.absH,
    nTriples: row.nTriples,
    uniqueTriple: row.uniqueTriple,
    tripleLinks: row.tripleLinks,
    heldK: extra.heldK !== undefined ? extra.heldK : row.heldK,
    k: extra.k !== undefined ? extra.k : null,
    frac: extra.frac !== undefined ? extra.frac : null,
    skip: extra.skip !== undefined ? extra.skip : null,
    handoff: extra.handoff !== undefined ? extra.handoff : null,
    reject: extra.reject !== undefined ? extra.reject : row.reject,
  };
}

/**
 * Rebuild host k from unique triples, then fill the gaps with +0/+1 only.
 *
 * The live locator will take +1 through a thin-|H| cloud and walk away
 * from ν. Uniques stay on ν, so they are the anchors; a would-be +2 is
 * treated as no change, and |H| below minAbsH cannot step a multi-triple.
 */
export function applyUniqueGuideTrack(
  rows: readonly BisectorLinkSample[],
  opts?: { minAbsHForStep?: number },
): BisectorLinkSample[] {
  const minAbsH = opts?.minAbsHForStep ?? HURWITZ_NEAR_ORIGIN;
  const guides = uniqueGuidePoints(rows);
  const out: BisectorLinkSample[] = [];
  let prefer: number | undefined;
  for (const row of rows) {
    const links = row.tripleLinks;
    const uniqueK = links.length === 1 ? links[0] : undefined;
    const unique = uniqueK !== undefined;
    const allowed = uniqueGuideAllowedK(guides, row.T, unique ? uniqueK : null);
    const held = prefer === undefined ? null : prefer;
    const inWindow = (k: number): boolean =>
      allowed === null || (k >= allowed.lo && k <= allowed.hi);

    if (unique) {
      if (prefer === undefined) {
        out.push(cloneHuntRow(row, {
          heldK: null,
          k: uniqueK,
          frac: row.frac ?? 0,
          skip: 0,
          handoff: null,
          reject: null,
        }));
        prefer = uniqueK;
        continue;
      }
      const skip = uniqueK - prefer;
      if (skip === 0) {
        out.push(cloneHuntRow(row, {
          heldK: held,
          k: uniqueK,
          frac: row.frac ?? 0,
          skip: 0,
          handoff: null,
          reject: null,
        }));
        continue;
      }
      if (skip === 1 && inWindow(uniqueK)) {
        out.push(cloneHuntRow(row, {
          heldK: held,
          k: uniqueK,
          frac: row.frac ?? 0,
          skip: 1,
          handoff: "plain",
          reject: null,
        }));
        prefer = uniqueK;
        continue;
      }
      if (skip < 0) {
        out.push(cloneHuntRow(row, {
          heldK: held,
          k: uniqueK,
          frac: row.frac ?? 0,
          skip,
          handoff: null,
          reject: null,
        }));
        prefer = uniqueK;
        continue;
      }
      // Unique jumped by 2 or more: do not snap, but take +1 toward it
      // when that host is still in the guide window (15°/120° uniques
      // live on even k and skip the odd).
      if (inWindow(prefer + 1)) {
        out.push(cloneHuntRow(row, {
          heldK: held,
          k: prefer + 1,
          frac: 0,
          skip: 1,
          handoff: "plain",
          reject: null,
        }));
        prefer = prefer + 1;
        continue;
      }
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: null,
        frac: null,
        skip: null,
        handoff: null,
        reject: "refused-skip",
      }));
      continue;
    }

    if (prefer === undefined) {
      out.push(cloneHuntRow(row, {
        heldK: null,
        k: null,
        frac: null,
        skip: null,
        handoff: null,
        reject: "no-legal-host",
      }));
      continue;
    }
    if (row.absH < minAbsH) {
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: null,
        frac: null,
        skip: null,
        handoff: null,
        reject: "near-origin",
      }));
      continue;
    }
    if (
      links.includes(prefer)
      && links.includes(prefer + 1)
      && row.k === prefer + 1
    ) {
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: prefer + 1,
        frac: row.frac ?? 0,
        skip: 1,
        handoff: row.handoff ?? "plain",
        reject: null,
      }));
      prefer = prefer + 1;
      continue;
    }
    if (links.includes(prefer) && inWindow(prefer)) {
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: prefer,
        frac: row.k === prefer ? row.frac : 0,
        skip: 0,
        handoff: null,
        reject: null,
      }));
      continue;
    }
    if (links.includes(prefer + 1) && inWindow(prefer + 1)) {
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: prefer + 1,
        frac: row.k === prefer + 1 ? row.frac : 0,
        skip: 1,
        handoff: "plain",
        reject: null,
      }));
      prefer = prefer + 1;
      continue;
    }
    if (links.includes(prefer)) {
      out.push(cloneHuntRow(row, {
        heldK: held,
        k: prefer,
        frac: row.k === prefer ? row.frac : 0,
        skip: 0,
        handoff: null,
        reject: null,
      }));
      continue;
    }
    out.push(cloneHuntRow(row, {
      heldK: held,
      k: null,
      frac: null,
      skip: null,
      handoff: null,
      reject: "no-legal-host",
    }));
  }
  return out;
}

export type HarvestHuntOpts = {
  /** Drop samples whose mid-perp is ill-defined. */
  minAbsH?: number;
  /** If the locator would jump more than +1, omit the sample and keep k. */
  refuseSkip?: boolean;
  /** T increasing: refuse any step that would lower k. */
  refuseDecrease?: boolean;
  /** Continue a track instead of a ν cold start. */
  startK?: number;
  stats?: { discardedNearOrigin: number; refusedSkip: number; refusedDecrease: number };
};

/**
 * Track the triple-intersection bisector link from T0 to T1.
 * Every grid T is logged, including rejects (near-origin, no legal
 * host, refused skip/decrease). Keep the previous k, else step +1.
 */
export function harvestHurwitzBisectorLinks(
  T0: number,
  T1: number,
  step: number,
  chi: readonly HurwitzCoeff[] = CHI_NEG_I,
  opts?: HarvestHuntOpts,
): BisectorLinkSample[] {
  const q = chi.length;
  if (q < 1 || !(step > 0) || T1 < T0) return [];
  const minAbsH = opts?.minAbsH ?? HURWITZ_NEAR_ORIGIN;
  const refuseSkip = opts?.refuseSkip ?? true;
  const refuseDecrease = opts?.refuseDecrease ?? true;
  const stats = opts?.stats;
  if (stats !== undefined) {
    stats.discardedNearOrigin = 0;
    stats.refusedSkip = 0;
    stats.refusedDecrease = 0;
  }
  const samples: BisectorLinkSample[] = [];
  let prefer: number | undefined = opts?.startK;
  const held = (): number | null => (prefer === undefined ? null : prefer);
  const base = (
    T: number,
    t: number,
    absH: number,
    triples: readonly { link: number }[],
    extra: Partial<BisectorLinkSample> & { reject: HuntReject | null },
  ): BisectorLinkSample => ({
    T,
    t,
    absH,
    nTriples: triples.length,
    uniqueTriple: triples.length === 1,
    tripleLinks: triples.map(h => h.link),
    heldK: held(),
    k: null,
    frac: null,
    skip: null,
    handoff: null,
    ...extra,
  });
  const nSteps = Math.round((T1 - T0) / step);
  for (let i = 0; i <= nSteps; i++) {
    const T = T0 + i * step;
    const t = indexToImag(T, false);
    const s = complex(0.5, t);
    const nLinks = calcNLinks(T, q);
    if (nLinks < 2) {
      samples.push(base(T, t, 0, [], { reject: "too-few-links" }));
      continue;
    }
    const H = calculateHurwitzCharacterTarget(chi, s);
    const target = { x: H.re, y: H.im };
    const absH = Math.hypot(target.x, target.y);
    if (isHurwitzNearOrigin(target, minAbsH)) {
      if (stats !== undefined) stats.discardedNearOrigin += 1;
      samples.push(base(T, t, absH, [], { reject: "near-origin" }));
      continue;
    }
    const fwd = calculateHurwitzCharacterVectors(chi, nLinks, s);
    const reverse = flipLFunctionVectorsOriginToTarget(fwd, target);
    const triples = listHurwitzTripleCrossings(fwd.vectors, target, reverse);
    const guess = hurwitzBisectorLinkNumber(T, q);
    const hit = locateHurwitzBisectorCrossing(fwd.vectors, target, guess, {
      preferLink: prefer,
      reverseJoints: reverse,
      onlyPlus: refuseDecrease,
    });
    if (hit === null) {
      samples.push(base(T, t, absH, triples, { reject: "no-legal-host" }));
      continue;
    }
    const skip = prefer === undefined ? 0 : hit.link - prefer;
    if (refuseDecrease && skip < 0) {
      if (stats !== undefined) stats.refusedDecrease += 1;
      samples.push(base(T, t, absH, triples, { reject: "refused-decrease" }));
      continue;
    }
    if (refuseSkip && prefer !== undefined && skip > 1) {
      if (stats !== undefined) stats.refusedSkip += 1;
      samples.push(base(T, t, absH, triples, { reject: "refused-skip" }));
      continue;
    }
    const handoff: BisectorLinkHandoff | null =
      prefer === undefined || skip === 0
        ? null
        : foldHandoffKind(fwd.vectors, target, prefer, hit.link) ?? "plain";
    samples.push(base(T, t, absH, triples, {
      reject: null,
      k: hit.link,
      frac: hit.frac,
      skip,
      handoff,
    }));
    prefer = hit.link;
  }
  return samples;
}

export type BisectorLinkFit = {
  alpha: number;
  beta: number;
  maxAbs: number;
  rms: number;
  mismatches: number;
};

/**
 * How well k equals floor(αT+β) on the harvest.
 */
export function scoreFloorFit(
  samples: readonly BisectorLinkSample[],
  alpha: number,
  beta: number,
): BisectorLinkFit {
  const kept = keptHuntRows(samples);
  let maxAbs = 0;
  let sumSq = 0;
  let mismatches = 0;
  for (const s of kept) {
    const pred = Math.floor(alpha * s.T + beta);
    const err = s.k - (alpha * s.T + beta);
    maxAbs = Math.max(maxAbs, Math.abs(err));
    sumSq += err * err;
    if (pred !== s.k) mismatches += 1;
  }
  const n = kept.length === 0 ? 1 : kept.length;
  return { alpha, beta, maxAbs, rms: Math.sqrt(sumSq / n), mismatches };
}

/**
 * Least-squares line through the continuous index k+frac.
 */
export type HarvestSummary = {
  q: number;
  n: number;
  skipCount: number;
  skipMax: number;
  onlyPlusOne: boolean;
  maxTriples: number;
  nuLagCount: number;
  nuOffByMoreThanOne: number;
  meanHandoffDT: number | null;
  expectedDT: number;
  foldBack: number;
  foldOut: number;
  plainHandoff: number;
  discardedNearOrigin: number;
  refusedSkip: number;
  refusedDecrease: number;
  singleTriple: number;
};

/**
 * Compare a harvest to ν=√q(T+1/2)−1/2 and the no-skip rule.
 */
export function summarizeHarvest(
  samples: readonly BisectorLinkSample[],
  q: number,
  stats?: { discardedNearOrigin: number; refusedSkip: number; refusedDecrease: number },
): HarvestSummary {
  const kept = keptHuntRows(samples);
  const skips = kept.filter(s => Math.abs(s.skip) > 1);
  const steps = kept.filter(s => s.skip !== 0);
  let nuLagCount = 0;
  let nuOffByMoreThanOne = 0;
  for (const s of kept) {
    const nu = hurwitzBisectorLinkIndex(s.T, q);
    const d = s.k - Math.floor(nu);
    if (d !== 0) nuLagCount += 1;
    if (Math.abs(d) > 1) nuOffByMoreThanOne += 1;
  }
  const handoffs = kept.filter(s => s.skip === 1);
  let meanHandoffDT: number | null = null;
  if (handoffs.length >= 2) {
    let sum = 0;
    let n = 0;
    for (let i = 1; i < handoffs.length; i++) {
      const prev = handoffs[i - 1];
      const cur = handoffs[i];
      if (prev === undefined || cur === undefined) continue;
      sum += cur.T - prev.T;
      n += 1;
    }
    meanHandoffDT = n === 0 ? null : sum / n;
  }
  return {
    q,
    n: kept.length,
    skipCount: skips.length,
    skipMax: skips.reduce((m, s) => Math.max(m, Math.abs(s.skip)), 0),
    onlyPlusOne: steps.every(s => s.skip === 1),
    maxTriples: kept.reduce((m, s) => Math.max(m, s.nTriples), 0),
    nuLagCount,
    nuOffByMoreThanOne,
    meanHandoffDT,
    expectedDT: 1 / Math.sqrt(q),
    foldBack: kept.filter(s => s.handoff === "fold-back").length,
    foldOut: kept.filter(s => s.handoff === "fold-out").length,
    plainHandoff: kept.filter(s => s.handoff === "plain").length,
    discardedNearOrigin: stats?.discardedNearOrigin ?? samples.filter(s => s.reject === "near-origin").length,
    refusedSkip: stats?.refusedSkip ?? samples.filter(s => s.reject === "refused-skip").length,
    refusedDecrease: stats?.refusedDecrease ?? samples.filter(s => s.reject === "refused-decrease").length,
    singleTriple: kept.filter(s => s.uniqueTriple).length,
  };
}

export function fitContinuousLift(samples: readonly BisectorLinkSample[]): { alpha: number; beta: number } {
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  const kept = keptHuntRows(samples);
  const n = kept.length;
  if (n < 2) return { alpha: 0, beta: 0 };
  for (const s of kept) {
    const x = s.T;
    const y = s.k + s.frac;
    sx += x;
    sy += y;
    sxx += x * x;
    sxy += x * y;
  }
  const den = n * sxx - sx * sx;
  if (Math.abs(den) < 1e-18) return { alpha: 0, beta: sy / n };
  const alpha = (n * sxy - sx * sy) / den;
  const beta = (sy - alpha * sx) / n;
  return { alpha, beta };
}

/** Virtual start of the first even (long) block for q=2, ω=1. */
export const Q2_K_FORMULA_T0 = 1.075;

/** Even-k occupancy in T: 2/√π matches the T=2…50 mean better than 9π/25. */
export const Q2_LONG_DWELL = 2 / Math.sqrt(Math.PI);

/**
 * q=2 ω=1 host staircase: pair period √2, even k for 2/√π, odd k for the rest.
 * T is the slider index, not Im s. T_* = 1.075 is the 0-miss origin on the
 * T=1…50 archive with a 0.0025 grid on [1,4].
 */
export function q2OmegaOneHostK(T: number): number {
  const theta = (T - Q2_K_FORMULA_T0) / Math.sqrt(2);
  const j = Math.floor(theta);
  const frac = theta - j;
  const longFrac = Q2_LONG_DWELL / Math.sqrt(2);
  return 2 + 2 * j + (frac >= longFrac ? 1 : 0);
}
