import { fetchStaticData } from "@/shared/io/fetchStaticData";
import type { IndexedZeroList, LoadedZeroCatalog } from "@/features/b1-star-over-f/b1StarOverFMath";
import { parseAkZerosBin, type AkZerosPoints } from "@/shared/io/akZerosBin";

const AK_ZEROS_URL = `${import.meta.env.BASE_URL}zeros-of-f/ak-zeros.bin`;
const ZETA_ZEROS_T_URL = "/zeta-zeros-10k-T.txt";

let cachedCatalogPromise: Promise<LoadedZeroCatalog> | null = null;

/**
 * Parses `/zeta-zeros-10k-T.txt` (one positive spiral cutoff index T per line,
 * sorted in ascending order γ₁, γ₂, …).
 *
 * @param text - Raw newline-separated index text
 * @returns Ascending Float64Array of critical-line ζ-zero indices T
 */
export function parseZetaZerosIndexText(text: string): Float64Array {
  const lines = text.split(/\r?\n/);
  const buf = new Float64Array(lines.length);
  let count = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0 || trimmed.startsWith("#")) continue;
    const val = Number.parseFloat(trimmed);
    if (!Number.isFinite(val) || val <= 0) continue;
    buf[count] = val;
    count += 1;
  }
  const sliced = buf.subarray(0, count);
  // Ensure strict ascending order even if an external file had minor disorder.
  const indices = Array.from({ length: count }, (_, i) => i);
  indices.sort((a, b) => sliced[a]! - sliced[b]!);
  const sorted = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    sorted[i] = sliced[indices[i]!]!;
  }
  return sorted;
}

/**
 * Splits parsed Arias–Keating / Siegel `f(s)` zeros into sorted left-of-line
 * (`σ < 1/2`) and right-of-line (`σ > 1/2`) lists ordered by spiral index `T`,
 * so cumulative 1-based array positions match Figure 12's `#17..#22` numbering.
 *
 * @param points - Unpacked `ak-zeros.bin` points (`t` stores spiral index `T`)
 * @returns Sorted left (`σ < 1/2`) and right (`σ > 1/2`) zero lists
 */
export function partitionAkZerosByCriticalLine(points: AkZerosPoints): {
  leftFZeros: IndexedZeroList;
  rightFZeros: IndexedZeroList;
} {
  const leftIdx: number[] = [];
  const rightIdx: number[] = [];
  const total = Math.min(points.sigma.length, points.t.length);
  for (let i = 0; i < total; i += 1) {
    const sig = points.sigma[i]!;
    const idxT = points.t[i]!;
    if (!Number.isFinite(sig) || !Number.isFinite(idxT) || idxT <= 0) continue;
    if (sig > 0.5) {
      rightIdx.push(i);
    } else if (sig < 0.5) {
      leftIdx.push(i);
    }
  }

  leftIdx.sort((a, b) => points.t[a]! - points.t[b]!);
  rightIdx.sort((a, b) => points.t[a]! - points.t[b]!);

  const pack = (order: readonly number[]): IndexedZeroList => {
    const sigma = new Float64Array(order.length);
    const indexT = new Float64Array(order.length);
    for (let i = 0; i < order.length; i += 1) {
      const k = order[i]!;
      sigma[i] = points.sigma[k]!;
      indexT[i] = points.t[k]!;
    }
    return { sigma, indexT };
  };

  return {
    leftFZeros: pack(leftIdx),
    rightFZeros: pack(rightIdx),
  };
}

/**
 * Loads and caches the critical-line ζ-zero list and Siegel `f(s)` zero harvest
 * for the `B₁* / f` tab. Subsequent mounts reuse the resolved catalog without
 * re-fetching or re-sorting.
 *
 * @returns Promise resolving to the sorted zero catalog
 */
export function loadB1StarOverFZeroCatalog(): Promise<LoadedZeroCatalog> {
  if (cachedCatalogPromise !== null) {
    return cachedCatalogPromise;
  }
  cachedCatalogPromise = Promise.all([
    fetchStaticData(ZETA_ZEROS_T_URL).then(async (resp) => {
      if (!resp.ok) {
        throw new Error(`Failed to fetch ${ZETA_ZEROS_T_URL}: HTTP ${String(resp.status)}`);
      }
      return parseZetaZerosIndexText(await resp.text());
    }),
    fetchStaticData(AK_ZEROS_URL).then(async (resp) => {
      if (!resp.ok) {
        throw new Error(`Failed to fetch ${AK_ZEROS_URL}: HTTP ${String(resp.status)}`);
      }
      return parseAkZerosBin(await resp.arrayBuffer());
    }),
  ])
    .then(([zetaZerosT, akPoints]) => {
      const { leftFZeros, rightFZeros } = partitionAkZerosByCriticalLine(akPoints);
      return {
        zetaZerosT,
        leftFZeros,
        rightFZeros,
      };
    })
    .catch((err: unknown) => {
      cachedCatalogPromise = null;
      throw err;
    });

  return cachedCatalogPromise;
}
