import { readFileSync } from "node:fs";

import { parseCommittedScanBin } from "@/shared/io/committedScanBin";
import { indexStrands, pairZeroTwins } from "@/shared/math/zerosOfF/zeroTwins";

function nearestIndex(
  sigma: ArrayLike<number>,
  t: ArrayLike<number>,
  s0: number,
  t0: number,
): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < sigma.length; i++) {
    const ds = sigma[i]! - s0;
    const dt = t[i]! - t0;
    const d = ds * ds + dt * dt;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

describe("pairZeroTwins", () => {
  it("pairs the noses of two lobes shifted by half an index", () => {
    const sigma: number[] = [];
    const t: number[] = [];
    for (let k = 0; k <= 20; k++) {
      const lobe = -0.08 * (k - 10) * (k - 10);
      sigma.push(-50 + lobe);
      t.push(100.2 + k);
      sigma.push(-43 + lobe);
      t.push(89.71 + k);
    }
    const strand = indexStrands(sigma, t);
    const twin = strand.twin;
    const noseA = nearestIndex(sigma, t, -50, 110.2);
    const noseB = nearestIndex(sigma, t, -43, 99.71);
    expect(twin[noseA]).toBe(noseB);
    expect(twin[noseB]).toBe(noseA);
    const before = nearestIndex(sigma, t, -50 - 0.08 * 25, 105.2);
    expect(twin[before]).toBe(nearestIndex(sigma, t, -43 - 0.08 * 25, 94.71));
    const stepBefore = nearestIndex(sigma, t, -50.08, 109.2);
    const stepAfter = nearestIndex(sigma, t, -50.08, 111.2);
    expect(strand.before[noseA]).toBe(stepBefore);
    expect(strand.after[noseA]).toBe(stepAfter);
    const end = nearestIndex(sigma, t, -58, 100.2);
    expect(strand.before[end]).toBe(-1);
    expect(strand.after[end]).toBe(nearestIndex(sigma, t, -50 - 0.08 * 81, 101.2));
  });

  it("pairs the hunt zeros at σ=-118.753352, T=780.456645 with its twin nose", () => {
    const file = readFileSync("public/zeros-of-f/r1ps-hunt.bin");
    const points = parseCommittedScanBin(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    );
    const twin = pairZeroTwins(points.sigma, points.t);
    const a = nearestIndex(points.sigma, points.t, -118.753352, 780.456645);
    const b = nearestIndex(points.sigma, points.t, -111.663710, 769.967040);
    expect(twin[a]).toBe(b);
    expect(twin[b]).toBe(a);
    const arm = nearestIndex(points.sigma, points.t, -119.253182, 775.456145);
    const armTwin = nearestIndex(points.sigma, points.t, -112.163837, 764.966591);
    expect(twin[arm]).toBe(armTwin);
  });

  it("gives the next strand zero the twin of its neighbor, one step along", () => {
    const file = readFileSync("public/zeros-of-f/r1ps-hunt.bin");
    const points = parseCommittedScanBin(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    );
    const strand = indexStrands(points.sigma, points.t);
    const a2 = nearestIndex(points.sigma, points.t, -152.316952, 923.983367);
    const b2 = nearestIndex(points.sigma, points.t, -157.978172, 934.473405);
    const a3 = nearestIndex(points.sigma, points.t, -152.667304, 924.983442);
    expect(strand.twin[a2]).toBe(b2);
    expect(strand.after[a2]).toBe(a3);
    expect(strand.twin[a3]).toBe(strand.after[b2]);
    expect(strand.twin[strand.after[b2]!]).toBe(a3);
  });

  it("keeps neighboring zeros on the same twin strand at T=729.426729", () => {
    const file = readFileSync("public/zeros-of-f/r1ps-hunt.bin");
    const points = parseCommittedScanBin(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    );
    const strand = indexStrands(points.sigma, points.t);
    const green = nearestIndex(points.sigma, points.t, -93.505916, 729.426729);
    const partner = nearestIndex(points.sigma, points.t, -89.39098079342035, 717.9366052995863);
    expect(strand.twin[green]).toBe(partner);
    expect(strand.twin[strand.before[green]!]).toBe(strand.before[partner]);
    expect(strand.twin[strand.after[green]!]).toBe(strand.after[partner]);
  });

  it("steps the twin along the same strand at T=1473.458826", () => {
    const file = readFileSync("public/zeros-of-f/r1ps-hunt.bin");
    const points = parseCommittedScanBin(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    );
    const strand = indexStrands(points.sigma, points.t);
    const green = nearestIndex(points.sigma, points.t, -181.571629, 1473.458826);
    const next = nearestIndex(points.sigma, points.t, -181.560227, 1474.458900);
    const magenta = strand.twin[green]!;
    expect(strand.after[green]).toBe(next);
    expect(magenta).toBeGreaterThanOrEqual(0);
    expect(strand.twin[next]).toBe(strand.after[magenta]);
    expect(strand.twin[strand.after[magenta]!]).toBe(next);
  });

  it("gives every next strand zero a twin when the twin strand has a next zero", () => {
    const file = readFileSync("public/zeros-of-f/r1ps-hunt.bin");
    const points = parseCommittedScanBin(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
    );
    const strand = indexStrands(points.sigma, points.t);
    let missing = 0;
    let checked = 0;
    for (let i = 0; i < strand.twin.length; i++) {
      const j = strand.twin[i]!;
      if (j < 0 || strand.twin[j] !== i) continue;
      for (const dir of [strand.after, strand.before]) {
        const next = dir[i]!;
        const twinNext = dir[j]!;
        if (next < 0 || twinNext < 0) continue;
        checked += 1;
        if (strand.twin[next] !== twinNext) missing += 1;
      }
    }
    expect(missing).toBe(0);
    expect(checked).toBeGreaterThan(0);
  });
});
