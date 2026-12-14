import type { DisplayControlsState } from "@/features/zeros-of-f/types";
import packedOverlayRowCountsJson from "@/features/zeros-of-f/overlay-row-counts.json";
import {
  HUNT4_SLICE_ID,
  HUNT5_SLICE_ID,
  type HarvestSliceId,
  type HarvestTBandId,
  type OverlayHarvestSliceId,
} from "@/shared/math/zerosOfF/harvestTBands";

export const OVERLAY_ROW_IDS = [
  "akSigmaGtNeg50",
  "t3975To4000_sigmaLt0",
  "t3975To4000_sigma0To1",
  "t3950To3975_sigmaLt0",
  "t3950To3975_sigma0To1",
  "t3925To3950_sigmaLt0",
  "t3925To3950_sigma0To1",
  "t3900To3925_sigmaLt0",
  "t3900To3925_sigma0To1",
  HUNT4_SLICE_ID,
  HUNT5_SLICE_ID,
] as const;

export type OverlayRowId = (typeof OVERLAY_ROW_IDS)[number];

export type OverlayRowCounts = Record<OverlayRowId, number>;

export const EMPTY_OVERLAY_ROW_COUNTS: OverlayRowCounts = {
  akSigmaGtNeg50: 0,
  t3975To4000_sigmaLt0: 0,
  t3975To4000_sigma0To1: 0,
  t3950To3975_sigmaLt0: 0,
  t3950To3975_sigma0To1: 0,
  t3925To3950_sigmaLt0: 0,
  t3925To3950_sigma0To1: 0,
  t3900To3925_sigmaLt0: 0,
  t3900To3925_sigma0To1: 0,
  t398To3900_sigmaNeg50ToNeg10: 0,
  t398To3900_sigmaNeg20To0: 0,
};

export type OverlayAkRow = {
  kind: "ak";
  id: "akSigmaGtNeg50";
  label: string;
};

export type OverlayTRow = {
  kind: "tBand";
  bandId: HarvestTBandId;
  label: string;
  sigmaLt0Id: HarvestSliceId;
  sigma0To1Id: HarvestSliceId;
};

export type OverlayWindowRow = {
  kind: "window";
  id: typeof HUNT4_SLICE_ID | typeof HUNT5_SLICE_ID;
  label: string;
};

/** Hunt windows under the T-band grid, then the AK row. */
export const OVERLAY_WINDOW_ROWS: readonly OverlayWindowRow[] = [
  {
    kind: "window",
    id: HUNT4_SLICE_ID,
    label: "T=398.44 to 3900, σ=-50 to -10",
  },
  {
    kind: "window",
    id: HUNT5_SLICE_ID,
    label: "T=398.44 to 2537, σ=-10 to 0",
  },
];

/**
 * T-bands first (highest T on top), then the AK row. AK's zeros with σ ≤ −50
 * have no row: the main zeros already hold every one of them.
 */
export const OVERLAY_AK_ROWS: readonly OverlayAkRow[] = [
  { kind: "ak", id: "akSigmaGtNeg50", label: "AK's zeros to t=1M, sigma>-50" },
];

/**
 * Later AK catalogs of zeros of f(s). Source files are (σ, t) with t = Im s.
 * Each row is that list at index T = I⁻¹(t). Highest T on top.
 * Endpoints are the data min and max, rounded to the half-integer they sit on.
 * The T=12000 row is AK's main3 run on bombus (`f(s)_zeros/bombus_main3`). It searched
 * only σ from −1400 to −450, so it has no zeros right of −450. It now starts at T=12999:
 * the AK locator set below it already had the run's zeros under that, apart from 15
 * within 0.02 of a strip edge, which were moved into that set.
 * The five rows from T=25000 to 50000 are a second main3 run there. It searched each strip
 * from σ = −1.1·t^(1/3), past every strip's left-most zero, to −500, so it has every zero
 * left of −500 and none right of it. Split at every 5000 strips to keep each file under 20 MB.
 * The five rows from T=150000 to 200000 are a third, searched from σ = −1.1·t^(1/3) to −3000:
 * every zero left of −3000 and none right of it. Split at every 10000 strips (19 to 25 MB a file).
 * The ten rows just above those are a fourth run on the same strips, searched from σ = −3000 to −1000.
 * Its columns are aligned from σ = −1000 in steps of n/100, so it also searched the column that steps
 * past σ = −3000. Its zeros left of −3000 were moved into the five rows, keeping one copy of each zero
 * both runs found, so the two sets meet at −3000 without overlapping. Split at every 5000 strips
 * (25 to 28 MB a file).
 * The top rows are a fifth run, σ = −10000 to −1000 and strips 420000 to 440000, one
 * rectangle at a time. Each rectangle is one column of width 2250, so its zeros stay on the σ edges
 * named in the label.
 * The rows below them, down to T=320000, are a sixth run, σ = −9000 to −4000 and strips 320000 to
 * 419999, one band of 20000 strips at a time. Each strip is one column of width 5000 from edge to edge.
 * The main5 row is the small test of the new zero finder: σ = −1 to 1, strips 3950 to 3955,
 * so index T from 3949.5 to 3955.5. One column of width 2, both σ edges exact.
 * The four red rows under that are the quarter of the same search that was lost when
 * worker2 went down and then recomputed. Each pod owned one contiguous block of
 * intervals, and those blocks meet: index T from the bottom of strip 44999 up to the
 * start of the next row. That next row is the part copied before the loss, from
 * index T 44999.75 to the top of strip 45003. All five labels are red.
 * The AK zeros row at T=300000 is AK's own list (`ak-fs-zeros/ak_fs_zeros_v3_300-320.txt`), on
 * every sixth strip, cut at σ = −4999. The 100434 zeros right of the cut are all in the
 * σ = −5000 to −3400 row, so the two rows overlap only between −5000 and −4999.
 */
function akFsZerosLabel(tMin: number, tMax: number): string {
  return `AK zeros T=${String(tMin)} to ${String(tMax)}`;
}

export const AK_FS_ZERO_ROWS = [
  {
    flag: "showAkFsZerosT105kS2700",
    tMin: 104551.5,
    tMax: 104999.5,
    label: "v3 on bombus T=104551.5 to 104999.5, σ=-2700 to -1600, finished columns",
    count: 52316,
    url: `${import.meta.env.BASE_URL}zeros-of-f/fzero-t104552-104999-s2700.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosMain5T3950",
    tMin: 3949.5,
    tMax: 3955.5,
    label: "AK main5 on bombus T=3949.5 to 3955.5, σ=-1 to 1",
    count: 381139,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t3950-3955-s1to1.bin`,
  },
  {
    flag: "showAkFsZerosMain5Redo0",
    tMin: 44998.5000009259456419,
    tMax: 44998.8126878883340396,
    label: "AK main5 on bombus T=44998.500001 to 44998.812688, σ=-1 to 1",
    count: 294713,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t44998.500001-44998.812688-s1to1.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosMain5Redo1",
    tMin: 44998.8126878883340396,
    tMax: 44999.1253549942412064,
    label: "AK main5 on bombus T=44998.812688 to 44999.125355, σ=-1 to 1",
    count: 294595,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t44998.812688-44999.125355-s1to1.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosMain5Redo2",
    tMin: 44999.1253549942412064,
    tMax: 44999.4375778375251684,
    label: "AK main5 on bombus T=44999.125355 to 44999.437578, σ=-1 to 1",
    count: 294304,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t44999.125355-44999.437578-s1to1.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosMain5Redo3",
    tMin: 44999.4375778375251684,
    tMax: 44999.7501356359789497,
    label: "AK main5 on bombus T=44999.437578 to 44999.750136, σ=-1 to 1",
    count: 294493,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t44999.437578-44999.750136-s1to1.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosMain5T45000",
    tMin: 44999.75,
    tMax: 45003.500001,
    label: "AK main5 on bombus T=44999.75 to 45003.5, σ=-1 to 1",
    count: 3533719,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main5-t45000-45003-s1to1.bin`,
    labelTextColor: "red",
  },
  {
    flag: "showAkFsZerosT435kS3250",
    tMin: 434999.5,
    tMax: 440000.5,
    label: "AK main3 on bombus T=434999.5 to 440000.5, σ=-3250 to -1000",
    count: 2092175,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t435000-440000-s3250to1000.bin`,
  },
  {
    flag: "showAkFsZerosT435kS5500",
    tMin: 434999.5,
    tMax: 440000.5,
    label: "AK main3 on bombus T=434999.5 to 440000.5, σ=-5500 to -3250",
    count: 1338591,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t435000-440000-s5500to3250.bin`,
  },
  {
    flag: "showAkFsZerosT435kS7750",
    tMin: 434999.5,
    tMax: 440000.5,
    label: "AK main3 on bombus T=434999.5 to 440000.5, σ=-7750 to -5500",
    count: 701986,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t435000-440000-s7750to5500.bin`,
  },
  {
    flag: "showAkFsZerosT435kS10000",
    tMin: 434999.5,
    tMax: 440000.5,
    label: "AK main3 on bombus T=434999.5 to 440000.5, σ=-10000 to -7750",
    count: 50027,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t435000-440000-s10000to7750.bin`,
  },
  {
    flag: "showAkFsZerosT430kS3250",
    tMin: 429999.5,
    tMax: 434999.5,
    label: "AK main3 on bombus T=429999.5 to 434999.5, σ=-3250 to -1000",
    count: 2097597,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t430000-434999-s3250to1000.bin`,
  },
  {
    flag: "showAkFsZerosT430kS5500",
    tMin: 429999.5,
    tMax: 434999.5,
    label: "AK main3 on bombus T=429999.5 to 434999.5, σ=-5500 to -3250",
    count: 1356232,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t430000-434999-s5500to3250.bin`,
  },
  {
    flag: "showAkFsZerosT430kS7750",
    tMin: 429999.5,
    tMax: 434999.5,
    label: "AK main3 on bombus T=429999.5 to 434999.5, σ=-7750 to -5500",
    count: 653984,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t430000-434999-s7750to5500.bin`,
  },
  {
    flag: "showAkFsZerosT430kS10000",
    tMin: 429999.5,
    tMax: 434999.5,
    label: "AK main3 on bombus T=429999.5 to 434999.5, σ=-10000 to -7750",
    count: 47357,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t430000-434999-s10000to7750.bin`,
  },
  {
    flag: "showAkFsZerosT425kS3250",
    tMin: 424999.5,
    tMax: 429999.5,
    label: "AK main3 on bombus T=424999.5 to 429999.5, σ=-3250 to -1000",
    count: 2101903,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t425000-429999-s3250to1000.bin`,
  },
  {
    flag: "showAkFsZerosT425kS5500",
    tMin: 424999.5,
    tMax: 429999.5,
    label: "AK main3 on bombus T=424999.5 to 429999.5, σ=-5500 to -3250",
    count: 1371361,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t425000-429999-s5500to3250.bin`,
  },
  {
    flag: "showAkFsZerosT425kS7750",
    tMin: 424999.5,
    tMax: 429999.5,
    label: "AK main3 on bombus T=424999.5 to 429999.5, σ=-7750 to -5500",
    count: 611810,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t425000-429999-s7750to5500.bin`,
  },
  {
    flag: "showAkFsZerosT425kS10000",
    tMin: 424999.5,
    tMax: 429999.5,
    label: "AK main3 on bombus T=424999.5 to 429999.5, σ=-10000 to -7750",
    count: 42497,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t425000-429999-s10000to7750.bin`,
  },
  {
    flag: "showAkFsZerosT420kS3250",
    tMin: 419999.5,
    tMax: 424999.5,
    label: "AK main3 on bombus T=419999.5 to 424999.5, σ=-3250 to -1000",
    count: 2104369,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t420000-424999-s3250to1000.bin`,
  },
  {
    flag: "showAkFsZerosT420kS5500",
    tMin: 419999.5,
    tMax: 424999.5,
    label: "AK main3 on bombus T=419999.5 to 424999.5, σ=-5500 to -3250",
    count: 1378307,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t420000-424999-s5500to3250.bin`,
  },
  {
    flag: "showAkFsZerosT420kS7750",
    tMin: 419999.5,
    tMax: 424999.5,
    label: "AK main3 on bombus T=419999.5 to 424999.5, σ=-7750 to -5500",
    count: 574570,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t420000-424999-s7750to5500.bin`,
  },
  {
    flag: "showAkFsZerosT420kS10000",
    tMin: 419999.5,
    tMax: 424999.5,
    label: "AK main3 on bombus T=419999.5 to 424999.5, σ=-10000 to -7750",
    count: 40235,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t420000-424999-s10000to7750.bin`,
  },
  {
    flag: "showAkFsZerosT400kS9000",
    tMin: 399999.5,
    tMax: 419999.5,
    label: "AK main3 on bombus T=399999.5 to 419999.5, σ=-9000 to -4000",
    count: 5516807,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t400000-419999-s9000to4000.bin`,
  },
  {
    flag: "showAkFsZerosT380kS9000",
    tMin: 379999.5,
    tMax: 399999.5,
    label: "AK main3 on bombus T=379999.5 to 399999.5, σ=-9000 to -4000",
    count: 5152386,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t380000-399999-s9000to4000.bin`,
  },
  {
    flag: "showAkFsZerosT360kS9000",
    tMin: 359999.5,
    tMax: 379999.5,
    label: "AK main3 on bombus T=359999.5 to 379999.5, σ=-9000 to -4000",
    count: 4800876,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t360000-379999-s9000to4000.bin`,
  },
  {
    flag: "showAkFsZerosT340kS9000",
    tMin: 339999.5,
    tMax: 359999.5,
    label: "AK main3 on bombus T=339999.5 to 359999.5, σ=-9000 to -4000",
    count: 4461474,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t340000-359999-s9000to4000.bin`,
  },
  {
    flag: "showAkFsZerosT320kS9000",
    tMin: 319999.5,
    tMax: 339999.5,
    label: "AK main3 on bombus T=319999.5 to 339999.5, σ=-9000 to -4000",
    count: 4136236,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t320000-339999-s9000to4000.bin`,
  },
  {
    flag: "showAkFsZerosT300kS5000",
    tMin: 299999.5,
    tMax: 319999.5,
    label: "AK main3 on bombus T=299999.5 to 319999.5, σ=-5000 to -3400",
    count: 3650471,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t300000-319999-s5000to3400.bin`,
  },
  {
    flag: "showAkFsZerosT300kS3400",
    tMin: 299999.5,
    tMax: 319999.5,
    label: "AK main3 on bombus T=299999.5 to 319999.5, σ=-3400 to -1800",
    count: 6229408,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t300000-319999-s3400to1800.bin`,
  },
  {
    flag: "showAkFsZerosT319kS1800",
    tMin: 319103.5,
    tMax: 319999.5,
    label: "AK main3 on bombus T=319103.5 to 319999.5, σ=-1800 to -200, so far",
    count: 985844,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t319104-319999-s1800to200.bin`,
  },
  {
    flag: "showAkFsZerosT300k",
    tMin: 299999.5,
    tMax: 319998.5,
    label: akFsZerosLabel(299999.5, 319998.5),
    count: 196765,
    url: `${import.meta.env.BASE_URL}zeros-of-f/ak-fs-zeros-t300000-320000.bin`,
  },
  {
    flag: "showAkFsZerosT195kS1000",
    tMin: 194999.5,
    tMax: 200000.5,
    label: "AK main3 on bombus T=194999.5 to 200000.5, σ=-3000 to -1000",
    count: 1776416,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t195000-200000-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT190kS1000",
    tMin: 189999.5,
    tMax: 194999.5,
    label: "AK main3 on bombus T=189999.5 to 194999.5, σ=-3000 to -1000",
    count: 1756683,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t190000-194999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT185kS1000",
    tMin: 184999.5,
    tMax: 189999.5,
    label: "AK main3 on bombus T=184999.5 to 189999.5, σ=-3000 to -1000",
    count: 1735657,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t185000-189999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT180kS1000",
    tMin: 179999.5,
    tMax: 184999.5,
    label: "AK main3 on bombus T=179999.5 to 184999.5, σ=-3000 to -1000",
    count: 1713011,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t180000-184999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT175kS1000",
    tMin: 174999.5,
    tMax: 179999.5,
    label: "AK main3 on bombus T=174999.5 to 179999.5, σ=-3000 to -1000",
    count: 1690372,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t175000-179999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT170kS1000",
    tMin: 169999.5,
    tMax: 174999.5,
    label: "AK main3 on bombus T=169999.5 to 174999.5, σ=-3000 to -1000",
    count: 1665534,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t170000-174999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT165kS1000",
    tMin: 164999.5,
    tMax: 169999.5,
    label: "AK main3 on bombus T=164999.5 to 169999.5, σ=-3000 to -1000",
    count: 1639452,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t165000-169999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT160kS1000",
    tMin: 159999.5,
    tMax: 164999.5,
    label: "AK main3 on bombus T=159999.5 to 164999.5, σ=-3000 to -1000",
    count: 1610852,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t160000-164999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT155kS1000",
    tMin: 154999.5,
    tMax: 159999.5,
    label: "AK main3 on bombus T=154999.5 to 159999.5, σ=-3000 to -1000",
    count: 1580706,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t155000-159999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT150kS1000",
    tMin: 149999.5,
    tMax: 154999.5,
    label: "AK main3 on bombus T=149999.5 to 154999.5, σ=-3000 to -1000",
    count: 1554060,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t150000-154999-s3000to1000.bin`,
  },
  {
    flag: "showAkFsZerosT190k",
    tMin: 189999.5,
    tMax: 200000.5,
    label: "AK main3 on bombus T=189999.5 to 200000.5, σ=-1.1t^(1/3) to -3000",
    count: 1568268,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t190000-200000-s3000.bin`,
  },
  {
    flag: "showAkFsZerosT180k",
    tMin: 179999.5,
    tMax: 189999.5,
    label: "AK main3 on bombus T=179999.5 to 189999.5, σ=-1.1t^(1/3) to -3000",
    count: 1468836,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t180000-189999-s3000.bin`,
  },
  {
    flag: "showAkFsZerosT170k",
    tMin: 169999.5,
    tMax: 179999.5,
    label: "AK main3 on bombus T=169999.5 to 179999.5, σ=-1.1t^(1/3) to -3000",
    count: 1373652,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t170000-179999-s3000.bin`,
  },
  {
    flag: "showAkFsZerosT160k",
    tMin: 159999.5,
    tMax: 169999.5,
    label: "AK main3 on bombus T=159999.5 to 169999.5, σ=-1.1t^(1/3) to -3000",
    count: 1281664,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t160000-169999-s3000.bin`,
  },
  {
    flag: "showAkFsZerosT150k",
    tMin: 149999.5,
    tMax: 159999.5,
    label: "AK main3 on bombus T=149999.5 to 159999.5, σ=-1.1t^(1/3) to -3000",
    count: 1187554,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t150000-159999-s3000.bin`,
  },
  {
    flag: "showAkFsZerosT100k",
    tMin: 99999.5,
    tMax: 110000.5,
    label: akFsZerosLabel(99999.5, 110000.5),
    count: 140441,
    url: `${import.meta.env.BASE_URL}zeros-of-f/ak-fs-zeros-t100000-110000.bin`,
  },
  {
    flag: "showAkFsZerosT45k",
    tMin: 44999.5,
    tMax: 50000.5,
    label: "AK main3 on bombus T=44999.5 to 50000.5, σ=-1.1t^(1/3) to -500",
    count: 1182579,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t45000-50000.bin`,
  },
  {
    flag: "showAkFsZerosT40k",
    tMin: 39999.5,
    tMax: 44999.5,
    label: "AK main3 on bombus T=39999.5 to 44999.5, σ=-1.1t^(1/3) to -500",
    count: 1083408,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t40000-44999.bin`,
  },
  {
    flag: "showAkFsZerosT35k",
    tMin: 34999.5,
    tMax: 39999.5,
    label: "AK main3 on bombus T=34999.5 to 39999.5, σ=-1.1t^(1/3) to -500",
    count: 976295,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t35000-39999.bin`,
  },
  {
    flag: "showAkFsZerosT30k",
    tMin: 29999.5,
    tMax: 34999.5,
    label: "AK main3 on bombus T=29999.5 to 34999.5, σ=-1.1t^(1/3) to -500",
    count: 857737,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t30000-34999.bin`,
  },
  {
    flag: "showAkFsZerosT25k",
    tMin: 24999.5,
    tMax: 29999.5,
    label: "AK main3 on bombus T=24999.5 to 29999.5, σ=-1.1t^(1/3) to -500",
    count: 727012,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t25000-29999.bin`,
  },
  {
    flag: "showAkFsZerosT20k",
    tMin: 19999.5,
    tMax: 25000.5,
    label: akFsZerosLabel(19999.5, 25000.5),
    count: 169162,
    url: `${import.meta.env.BASE_URL}zeros-of-f/ak-fs-zeros-t20000-25000.bin`,
  },
  {
    flag: "showAkFsZerosT12k",
    tMin: 12999,
    tMax: 20000.5,
    label: "AK main3 on bombus T=12999 to 20000.5, σ=-1400 to -450",
    count: 633292,
    url: `${import.meta.env.BASE_URL}zeros-of-f/bombus-main3-t12000-20000.bin`,
  },
] as const;

export type AkFsZeroFlag = (typeof AK_FS_ZERO_ROWS)[number]["flag"];

/**
 * Patch that flips one later-AK catalog checkbox.
 */
export function akFsZeroPatch(flag: AkFsZeroFlag, on: boolean): Partial<DisplayControlsState> {
  switch (flag) {
    case "showAkFsZerosT20k":
      return { showAkFsZerosT20k: on };
    case "showAkFsZerosT100k":
      return { showAkFsZerosT100k: on };
    case "showAkFsZerosT300k":
      return { showAkFsZerosT300k: on };
    case "showAkFsZerosT12k":
      return { showAkFsZerosT12k: on };
    case "showAkFsZerosT25k":
      return { showAkFsZerosT25k: on };
    case "showAkFsZerosT30k":
      return { showAkFsZerosT30k: on };
    case "showAkFsZerosT35k":
      return { showAkFsZerosT35k: on };
    case "showAkFsZerosT40k":
      return { showAkFsZerosT40k: on };
    case "showAkFsZerosT45k":
      return { showAkFsZerosT45k: on };
    case "showAkFsZerosT150k":
      return { showAkFsZerosT150k: on };
    case "showAkFsZerosT160k":
      return { showAkFsZerosT160k: on };
    case "showAkFsZerosT170k":
      return { showAkFsZerosT170k: on };
    case "showAkFsZerosT180k":
      return { showAkFsZerosT180k: on };
    case "showAkFsZerosT190k":
      return { showAkFsZerosT190k: on };
    case "showAkFsZerosT150kS1000":
      return { showAkFsZerosT150kS1000: on };
    case "showAkFsZerosT155kS1000":
      return { showAkFsZerosT155kS1000: on };
    case "showAkFsZerosT160kS1000":
      return { showAkFsZerosT160kS1000: on };
    case "showAkFsZerosT165kS1000":
      return { showAkFsZerosT165kS1000: on };
    case "showAkFsZerosT170kS1000":
      return { showAkFsZerosT170kS1000: on };
    case "showAkFsZerosT175kS1000":
      return { showAkFsZerosT175kS1000: on };
    case "showAkFsZerosT180kS1000":
      return { showAkFsZerosT180kS1000: on };
    case "showAkFsZerosT185kS1000":
      return { showAkFsZerosT185kS1000: on };
    case "showAkFsZerosT190kS1000":
      return { showAkFsZerosT190kS1000: on };
    case "showAkFsZerosT195kS1000":
      return { showAkFsZerosT195kS1000: on };
    case "showAkFsZerosT420kS3250":
      return { showAkFsZerosT420kS3250: on };
    case "showAkFsZerosT425kS3250":
      return { showAkFsZerosT425kS3250: on };
    case "showAkFsZerosT430kS3250":
      return { showAkFsZerosT430kS3250: on };
    case "showAkFsZerosT435kS3250":
      return { showAkFsZerosT435kS3250: on };
    case "showAkFsZerosT420kS5500":
      return { showAkFsZerosT420kS5500: on };
    case "showAkFsZerosT425kS5500":
      return { showAkFsZerosT425kS5500: on };
    case "showAkFsZerosT430kS5500":
      return { showAkFsZerosT430kS5500: on };
    case "showAkFsZerosT435kS5500":
      return { showAkFsZerosT435kS5500: on };
    case "showAkFsZerosT420kS7750":
      return { showAkFsZerosT420kS7750: on };
    case "showAkFsZerosT425kS7750":
      return { showAkFsZerosT425kS7750: on };
    case "showAkFsZerosT430kS7750":
      return { showAkFsZerosT430kS7750: on };
    case "showAkFsZerosT435kS7750":
      return { showAkFsZerosT435kS7750: on };
    case "showAkFsZerosT420kS10000":
      return { showAkFsZerosT420kS10000: on };
    case "showAkFsZerosT425kS10000":
      return { showAkFsZerosT425kS10000: on };
    case "showAkFsZerosT430kS10000":
      return { showAkFsZerosT430kS10000: on };
    case "showAkFsZerosT435kS10000":
      return { showAkFsZerosT435kS10000: on };
    case "showAkFsZerosT320kS9000":
      return { showAkFsZerosT320kS9000: on };
    case "showAkFsZerosT300kS5000":
      return { showAkFsZerosT300kS5000: on };
    case "showAkFsZerosT300kS3400":
      return { showAkFsZerosT300kS3400: on };
    case "showAkFsZerosT319kS1800":
      return { showAkFsZerosT319kS1800: on };
    case "showAkFsZerosT340kS9000":
      return { showAkFsZerosT340kS9000: on };
    case "showAkFsZerosT360kS9000":
      return { showAkFsZerosT360kS9000: on };
    case "showAkFsZerosT400kS9000":
      return { showAkFsZerosT400kS9000: on };
    case "showAkFsZerosT380kS9000":
      return { showAkFsZerosT380kS9000: on };
    case "showAkFsZerosMain5T3950":
      return { showAkFsZerosMain5T3950: on };
    case "showAkFsZerosMain5Redo0":
      return { showAkFsZerosMain5Redo0: on };
    case "showAkFsZerosMain5Redo1":
      return { showAkFsZerosMain5Redo1: on };
    case "showAkFsZerosMain5Redo2":
      return { showAkFsZerosMain5Redo2: on };
    case "showAkFsZerosMain5Redo3":
      return { showAkFsZerosMain5Redo3: on };
    case "showAkFsZerosMain5T45000":
      return { showAkFsZerosMain5T45000: on };
    case "showAkFsZerosT105kS2700":
      return { showAkFsZerosT105kS2700: on };
    default: {
      const _never: never = flag;
      return _never;
    }
  }
}

/** Header of the T-band grid's σ < 0 column. */
export const T_BAND_SIGMA_LT0_LABEL = "σ < 0";

/** Header of the T-band grid's σ ∈ [0, 1] column. */
export const T_BAND_SIGMA_0_TO_1_LABEL = "σ 0 to 1";

export const OVERLAY_T_ROWS: readonly OverlayTRow[] = [
  {
    kind: "tBand",
    bandId: "t3975To4000",
    label: "T=3975 to 4000",
    sigmaLt0Id: "t3975To4000_sigmaLt0",
    sigma0To1Id: "t3975To4000_sigma0To1",
  },
  {
    kind: "tBand",
    bandId: "t3950To3975",
    label: "T=3950 to 3975",
    sigmaLt0Id: "t3950To3975_sigmaLt0",
    sigma0To1Id: "t3950To3975_sigma0To1",
  },
  {
    kind: "tBand",
    bandId: "t3925To3950",
    label: "T=3925 to 3950",
    sigmaLt0Id: "t3925To3950_sigmaLt0",
    sigma0To1Id: "t3925To3950_sigma0To1",
  },
  {
    kind: "tBand",
    bandId: "t3900To3925",
    label: "T=3900 to 3925",
    sigmaLt0Id: "t3900To3925_sigmaLt0",
    sigma0To1Id: "t3900To3925_sigma0To1",
  },
];

/**
 * Which overlay checkbox is on.
 */
export function overlayRowChecked(display: DisplayControlsState, id: OverlayRowId): boolean {
  switch (id) {
    case "akSigmaGtNeg50":
      return display.showAkZerosSigmaGtNeg50;
    case "t3975To4000_sigmaLt0":
      return display.showT3975To4000SigmaLt0;
    case "t3975To4000_sigma0To1":
      return display.showT3975To4000Sigma0To1;
    case "t3950To3975_sigmaLt0":
      return display.showT3950To3975SigmaLt0;
    case "t3950To3975_sigma0To1":
      return display.showT3950To3975Sigma0To1;
    case "t3925To3950_sigmaLt0":
      return display.showT3925To3950SigmaLt0;
    case "t3925To3950_sigma0To1":
      return display.showT3925To3950Sigma0To1;
    case "t3900To3925_sigmaLt0":
      return display.showT3900To3925SigmaLt0;
    case "t3900To3925_sigma0To1":
      return display.showT3900To3925Sigma0To1;
    case "t398To3900_sigmaNeg50ToNeg10":
      return display.showT398To3900SigmaNeg50ToNeg10;
    case "t398To3900_sigmaNeg20To0":
      return display.showT398To3900SigmaNeg20To0;
    default: {
      const _never: never = id;
      return _never;
    }
  }
}

/**
 * Patch that flips one accordion checkbox without touching the others.
 */
export function overlayRowPatch(id: OverlayRowId, on: boolean): Partial<DisplayControlsState> {
  switch (id) {
    case "akSigmaGtNeg50":
      return { showAkZerosSigmaGtNeg50: on };
    case "t3975To4000_sigmaLt0":
      return { showT3975To4000SigmaLt0: on };
    case "t3975To4000_sigma0To1":
      return { showT3975To4000Sigma0To1: on };
    case "t3950To3975_sigmaLt0":
      return { showT3950To3975SigmaLt0: on };
    case "t3950To3975_sigma0To1":
      return { showT3950To3975Sigma0To1: on };
    case "t3925To3950_sigmaLt0":
      return { showT3925To3950SigmaLt0: on };
    case "t3925To3950_sigma0To1":
      return { showT3925To3950Sigma0To1: on };
    case "t3900To3925_sigmaLt0":
      return { showT3900To3925SigmaLt0: on };
    case "t3900To3925_sigma0To1":
      return { showT3900To3925Sigma0To1: on };
    case "t398To3900_sigmaNeg50ToNeg10":
      return { showT398To3900SigmaNeg50ToNeg10: on };
    case "t398To3900_sigmaNeg20To0":
      return { showT398To3900SigmaNeg20To0: on };
    default: {
      const _never: never = id;
      return _never;
    }
  }
}

/**
 * Whether a Hunt-3 T×σ overlay slice is checked.
 */
export function harvestSliceShown(
  display: DisplayControlsState,
  id: OverlayHarvestSliceId,
): boolean {
  return overlayRowChecked(display, id);
}

/**
 * Read overlay counts from the packed JSON. Missing or bad fields become 0.
 */
export function parseOverlayRowCounts(data: unknown): OverlayRowCounts {
  const counts = { ...EMPTY_OVERLAY_ROW_COUNTS };
  if (typeof data !== "object" || data === null) return counts;
  for (const id of OVERLAY_ROW_IDS) {
    const value = Reflect.get(data, id);
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      counts[id] = Math.floor(value);
    }
  }
  return counts;
}

/**
 * Counts from the last packed harvest. Bundled so the accordion does not
 * wait on a `${import.meta.env.BASE_URL}zeros-of-f/*.json` fetch that the SPA route can swallow.
 */
export const PACKED_OVERLAY_ROW_COUNTS = parseOverlayRowCounts(packedOverlayRowCountsJson);

/**
 * Zeros in `committed-scan.bin`: T up to 4000 and σ < −50.
 * That file also holds the former σ ∈ [−500, −400] strip, without its five
 * points at T < 8, plus 128 zeros with σ < −500 found for T about 3872 to 4000.
 * It has all 1,999 of AK's zeros with σ ≤ −50 (T 108 to 398) as well, each within
 * 4e−6 in σ.
 */
export const MAIN_ZEROS_LABEL = "main zeros: T up to 4000 sigma<-50";

/** Header count of `committed-scan.bin`. */
export const MAIN_ZEROS_COUNT = 204243;

/**
 * f_N zeros from the fast locator: T from 4000 to 13000, above
 * T = 0.173·|σ|^1.61 − 100, σ from −200 out to that curve. The file also
 * holds 15 zeros the locator missed, all within 0.02 of a strip edge, that the
 * bombus main3 T=12000 run found below T = 12999, so it is not the locator's
 * output alone.
 */
export const ABOVE_CURVE_LABEL = "AK locator: T 4000 to 13000, above 0.173·|σ|^1.61−100";

/** Header count of `ak-above-curve-t4000-13000.bin`. */
export const ABOVE_CURVE_COUNT = 814989;

/**
 * The certified catalog shares the live scatter with scans and other harvests.
 * Hide that layer only while it still holds the catalog and its checkbox is off.
 */
export function mainZerosLayerVisible(
  holdsCatalog: boolean,
  siegelHarvest: boolean,
  checked: boolean,
): boolean {
  if (!holdsCatalog || !siegelHarvest) return true;
  return checked;
}
