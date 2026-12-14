import { OVERLAY_ROW_IDS } from "@/features/zeros-of-f/overlaySets";
import {
  placeZeroSetCounts,
  zeroCountCaption,
  zeroSetCountColumnLeft,
  zeroSetCountTarget,
  type CssPoint,
  type PlacedZeroSetCount,
  type ZeroSetCountColumn,
  type ZeroSetCountScene,
  type ZeroSetCountSlot,
  type ZeroSetCountStack,
  type ZeroSetCountTarget,
} from "@/features/zeros-of-f/zeroSetCountPlacement";
import { zeroSetKeyId } from "@/features/zeros-of-f/zeroSetGrid";
import { ZERO_SET_REGIONS, type ZeroSetRegion } from "@/features/zeros-of-f/zeroSetRegions";
import type { FitLocalCssMap } from "@/shared/math/zerosOfF/zeroHoverPick";

type Box = { left: number; top: number; right: number; bottom: number };

type TargetOptions = { shown?: boolean; column?: ZeroSetCountColumn; slot?: ZeroSetCountSlot; count?: number };

/** σ maps to x and T to 600 − y on an 800 × 600 canvas. */
const MAP: FitLocalCssMap = {
  scaleX: 1,
  scaleY: 1,
  offsetX: 0,
  offsetY: 0,
  left: 0,
  right: 800,
  top: 600,
  bottom: 0,
  width: 800,
  height: 600,
};

/** Corners of an axis-aligned region in canvas pixels, bottom edge first like the model's. */
function rectCorners(left: number, top: number, right: number, bottom: number): CssPoint[] {
  return [
    { x: left, y: bottom },
    { x: right, y: bottom },
    { x: right, y: top },
    { x: left, y: top },
  ];
}

function target(id: string, corners: CssPoint[], options: TargetOptions = {}): ZeroSetCountTarget {
  return {
    id,
    count: options.count ?? 12345,
    shown: options.shown ?? false,
    column: options.column ?? null,
    slot: options.slot ?? null,
    corners,
  };
}

function slot(stack: ZeroSetCountStack, row: number, column = 0): ZeroSetCountSlot {
  return { stack, row, column };
}

function cellId(row: number, column: number): string {
  return `r${String(row)}c${String(column)}`;
}

/** Four rows of four bands 100 px wide and 5 px tall, rows top to bottom and bands left to right, ending at x = 500. */
function bandGrid(stack: ZeroSetCountStack): ZeroSetCountTarget[] {
  const counts: number[] = [50027, 701986, 1338591, 2092175];
  return [0, 1, 2, 3].flatMap((row) =>
    counts.map((count, column) =>
      target(
        cellId(row, column),
        rectCorners(100 + 100 * column, 300 + 5 * row, 200 + 100 * column, 305 + 5 * row),
        { slot: slot(stack, row, column), count },
      )));
}

function scene(targets: ZeroSetCountTarget[], columnLeft = 600): ZeroSetCountScene {
  return { width: 800, height: 600, columnLeft, targets };
}

function labelBox(label: PlacedZeroSetCount): Box {
  return {
    left: label.x - label.width / 2,
    top: label.y - label.height / 2,
    right: label.x + label.width / 2,
    bottom: label.y + label.height / 2,
  };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function labelFor(labels: PlacedZeroSetCount[], id: string): PlacedZeroSetCount {
  const label = labels.find((item) => item.id === id);
  if (label === undefined) throw new Error(`no label for ${id}`);
  return label;
}

function leaderPoint(label: PlacedZeroSetCount, index: number): CssPoint {
  const point = label.leader?.at(index);
  if (point === undefined) throw new Error(`no leader point ${String(index)} for ${label.id}`);
  return point;
}

describe("zeroSetCountTarget", () => {
  it("maps the region's corners through the camera, bottom edge first and T pointing up", () => {
    const region: ZeroSetRegion = {
      key: { kind: "aboveCurve" },
      label: "strip",
      quad: { tBottom: 100, tTop: 300, sigmaBottomLeft: 10, sigmaBottomRight: 50, sigmaTopLeft: 0, sigmaTopRight: 60 },
    };
    const expected: ZeroSetCountTarget = {
      id: "aboveCurve",
      count: 42,
      shown: true,
      column: "right",
      slot: null,
      corners: [
        { x: 10, y: 500 },
        { x: 50, y: 500 },
        { x: 60, y: 300 },
        { x: 0, y: 300 },
      ],
    };
    expect(zeroSetCountTarget(region, 42, true, MAP)).toEqual(expected);
  });

  it("sends the sets left of σ = -50 below T = 50000 to the left column, and the other sets below T = 5000 and every set in σ = -1 to 1 to the right column", () => {
    const columns: Record<string, ZeroSetCountColumn> = {};
    for (const region of ZERO_SET_REGIONS) {
      const column = zeroSetCountTarget(region, 0, false, MAP).column;
      if (column !== null) columns[zeroSetKeyId(region.key)] = column;
    }
    const expected: Record<string, ZeroSetCountColumn> = {
      mainZeros: "left",
      aboveCurve: "left",
      showAkFsZerosT12k: "left",
      showAkFsZerosT20k: "left",
      showAkFsZerosT25k: "left",
      showAkFsZerosT30k: "left",
      showAkFsZerosT35k: "left",
      showAkFsZerosT40k: "left",
      showAkFsZerosT45k: "left",
      showAkFsZerosMain5T3950: "right",
      showAkFsZerosMain5Redo0: "right",
      showAkFsZerosMain5Redo1: "right",
      showAkFsZerosMain5Redo2: "right",
      showAkFsZerosMain5Redo3: "right",
      showAkFsZerosMain5T45000: "right",
    };
    for (const id of OVERLAY_ROW_IDS) expected[id] = "right";
    expect(columns).toEqual(expected);
  });

  it("stacks the ten σ = -3000 to -1000 rows on their right, the five rows left of them on their left, and the sixteen bands above T = 420000 four to a row on their right", () => {
    const places: Record<string, string> = {};
    const stackIds = new Set<string>();
    for (const region of ZERO_SET_REGIONS) {
      const place = zeroSetCountTarget(region, 0, false, MAP).slot;
      if (place === null) continue;
      places[zeroSetKeyId(region.key)] = `${place.stack.side} ${String(place.row)} ${String(place.column)}`;
      stackIds.add(place.stack.id);
    }
    const expected: Record<string, string> = {
      showAkFsZerosT195kS1000: "right 0 0",
      showAkFsZerosT190kS1000: "right 1 0",
      showAkFsZerosT185kS1000: "right 2 0",
      showAkFsZerosT180kS1000: "right 3 0",
      showAkFsZerosT175kS1000: "right 4 0",
      showAkFsZerosT170kS1000: "right 5 0",
      showAkFsZerosT165kS1000: "right 6 0",
      showAkFsZerosT160kS1000: "right 7 0",
      showAkFsZerosT155kS1000: "right 8 0",
      showAkFsZerosT150kS1000: "right 9 0",
      showAkFsZerosT190k: "left 0 0",
      showAkFsZerosT180k: "left 1 0",
      showAkFsZerosT170k: "left 2 0",
      showAkFsZerosT160k: "left 3 0",
      showAkFsZerosT150k: "left 4 0",
    };
    const bandsLeftToRight: string[] = ["S10000", "S7750", "S5500", "S3250"];
    ["T435k", "T430k", "T425k", "T420k"].forEach((band, row) => {
      bandsLeftToRight.forEach((sigmaBand, column) => {
        expected[`showAkFsZeros${band}${sigmaBand}`] = `right ${String(row)} ${String(column)}`;
      });
    });
    expect(places).toEqual(expected);
    expect(stackIds.size).toBe(3);
  });
});

describe("zeroSetCountColumnLeft", () => {
  it("is the canvas x of σ = 2", () => {
    const map: FitLocalCssMap = { ...MAP, left: -100, right: 700 };
    expect(zeroSetCountColumnLeft(map)).toBeCloseTo(102, 9);
  });
});

describe("zeroCountCaption", () => {
  it("adds the total over all regions after the painted count", () => {
    expect(zeroCountCaption(204243, 98765432)).toBe(
      `${(204243).toLocaleString()} zeros · ${(98765432).toLocaleString()} in all regions`,
    );
  });

  it("is the painted count alone when the harvest has no Zero sets", () => {
    expect(zeroCountCaption(204243, null)).toBe(`${(204243).toLocaleString()} zeros`);
  });
});

describe("placeZeroSetCounts", () => {
  it("prints a grey region's count in its middle when the count fits", () => {
    const labels = placeZeroSetCounts(scene([target("big", rectCorners(100, 100, 500, 400))]));
    expect(labels).toHaveLength(1);
    const label = labelFor(labels, "big");
    expect(label.text).toBe((12345).toLocaleString());
    expect(label.x).toBeCloseTo(300, 6);
    expect(label.y).toBeCloseTo(250, 6);
    expect(label.align).toBe("center");
    expect(label.leader).toBeNull();
  });

  it("puts a region too small for its count beside it, with a leader from its edge to the count", () => {
    const label = labelFor(placeZeroSetCounts(scene([target("tiny", rectCorners(100, 100, 110, 110))])), "tiny");
    const box = labelBox(label);
    expect(overlaps(box, { left: 100, top: 100, right: 110, bottom: 110 })).toBe(false);
    expect(label.leader).toHaveLength(2);
    expect(leaderPoint(label, 0).x).toBeCloseTo(110, 6);
    expect(leaderPoint(label, 0).y).toBeCloseTo(105, 6);
    expect(leaderPoint(label, 1).x).toBeCloseTo(box.left, 6);
    expect(leaderPoint(label, 1).y).toBeCloseTo(105, 6);
  });

  it("keeps a shown set's count off its zeros even when the count would fit inside", () => {
    const corners = rectCorners(100, 100, 500, 400);
    const label = labelFor(placeZeroSetCounts(scene([target("shown", corners, { shown: true })])), "shown");
    expect(overlaps(labelBox(label), { left: 100, top: 100, right: 500, bottom: 400 })).toBe(false);
    expect(leaderPoint(label, 0).x).toBeCloseTo(500, 6);
    expect(leaderPoint(label, 0).y).toBeCloseTo(250, 6);
  });

  it("skips a region with no part on the canvas", () => {
    expect(placeZeroSetCounts(scene([target("off", rectCorners(-200, 100, -100, 200))]))).toEqual([]);
  });

  it("centers a partly visible region's count in the part on the canvas", () => {
    const label = labelFor(placeZeroSetCounts(scene([target("edge", rectCorners(-400, 100, 200, 300))])), "edge");
    expect(label.x).toBeCloseTo(100, 6);
    expect(label.y).toBeCloseTo(200, 6);
    expect(label.leader).toBeNull();
  });

  it("stays inside a slanted side", () => {
    const corners: CssPoint[] = [
      { x: 100, y: 400 },
      { x: 500, y: 400 },
      { x: 500, y: 100 },
      { x: 460, y: 100 },
    ];
    const label = labelFor(placeZeroSetCounts(scene([target("slanted", corners)])), "slanted");
    const box = labelBox(label);
    const leftSideAt = (y: number): number => 100 + ((460 - 100) * (400 - y)) / 300;
    expect(label.leader).toBeNull();
    expect(box.left).toBeGreaterThan(leftSideAt(box.top));
    expect(box.right).toBeLessThan(500);
    expect(box.bottom).toBeLessThan(400);
  });

  it("does not let the counts of two neighboring small regions cover each other", () => {
    const labels = placeZeroSetCounts(scene([
      target("lower", rectCorners(100, 108, 108, 116)),
      target("upper", rectCorners(100, 100, 108, 108)),
    ]));
    expect(labels).toHaveLength(2);
    expect(labels.every((label) => label.leader !== null)).toBe(true);
    expect(overlaps(labelBox(labelFor(labels, "lower")), labelBox(labelFor(labels, "upper")))).toBe(false);
  });

  it("steers a large region's count off a smaller region painted over it", () => {
    const labels = placeZeroSetCounts(scene([
      target("large", rectCorners(100, 100, 500, 400)),
      target("small", rectCorners(250, 200, 350, 300)),
    ]));
    const small = labelFor(labels, "small");
    const large = labelFor(labels, "large");
    expect(small.x).toBeCloseTo(300, 6);
    expect(small.y).toBeCloseTo(250, 6);
    expect(large.leader).toBeNull();
    expect(overlaps(labelBox(large), { left: 250, top: 200, right: 350, bottom: 300 })).toBe(false);
  });

  it("ends the leader of a count moved past its region's corner at the middle of the nearest side", () => {
    const labels = placeZeroSetCounts(scene([
      target("tall", rectCorners(2, 100, 12, 130)),
      target("blocker", rectCorners(40, 113, 44, 117)),
    ]));
    const tall = labelFor(labels, "tall");
    expect(tall.y).toBeGreaterThan(130);
    expect(leaderPoint(tall, 0).x).toBeCloseTo(12, 6);
    expect(leaderPoint(tall, 0).y).toBeCloseTo(115, 6);
  });

  it("moves a count to the other side when the near side is off the canvas", () => {
    const label = labelFor(placeZeroSetCounts(scene([target("rim", rectCorners(790, 300, 798, 308))])), "rim");
    const box = labelBox(label);
    expect(box.right).toBeLessThan(790);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(leaderPoint(label, 0).x).toBeCloseTo(790, 6);
  });

  it("prints a shown region's count inside when the region leaves no room on the canvas", () => {
    const corners = rectCorners(-10, -10, 810, 610);
    const label = labelFor(placeZeroSetCounts(scene([target("all", corners, { shown: true })])), "all");
    expect(label.x).toBeCloseTo(400, 6);
    expect(label.y).toBeCloseTo(300, 6);
    expect(label.leader).toBeNull();
  });

  it("lists low regions' counts right-justified in a column right of σ = 2, each level with its region", () => {
    const labels = placeZeroSetCounts(scene([
      target("top", rectCorners(100, 100, 104, 104), { column: "right", count: 1999 }),
      target("middle", rectCorners(200, 300, 204, 304), { column: "right", count: 2092175 }),
      target("bottom", rectCorners(300, 500, 304, 504), { column: "right", count: 10063 }),
    ], 500));
    const widest = Math.max(...labels.map((label) => label.width));
    const columnStart = 500 + 24;
    for (const label of labels) {
      expect(label.align).toBe("right");
      expect(label.x + label.width / 2).toBeCloseTo(columnStart + widest, 6);
      expect(label.x - label.width / 2).toBeGreaterThanOrEqual(columnStart - 1e-9);
    }
    expect(labelFor(labels, "top").y).toBeCloseTo(102, 6);
    expect(labelFor(labels, "middle").y).toBeCloseTo(302, 6);
    expect(labelFor(labels, "bottom").y).toBeCloseTo(502, 6);
  });

  it("runs each column leader level out of the column's left side, then to the middle of its region's nearest side", () => {
    const labels = placeZeroSetCounts(scene([
      target("near", rectCorners(100, 100, 104, 104), { column: "right", count: 1999 }),
      target("far", rectCorners(200, 300, 204, 304), { column: "right", count: 2092175 }),
    ], 500));
    const elbowXs: number[] = [];
    for (const label of labels) {
      expect(label.leader).toHaveLength(3);
      const elbow = leaderPoint(label, 1);
      const end = leaderPoint(label, 2);
      expect(elbow.y).toBeCloseTo(label.y, 6);
      expect(end.x).toBeCloseTo(label.x - label.width / 2, 6);
      expect(end.y).toBeCloseTo(label.y, 6);
      elbowXs.push(elbow.x);
    }
    expect(elbowXs[0]).toBeCloseTo(elbowXs[1] ?? Number.NaN, 6);
    const near = leaderPoint(labelFor(labels, "near"), 0);
    const far = leaderPoint(labelFor(labels, "far"), 0);
    expect(near.x).toBeCloseTo(104, 6);
    expect(near.y).toBeCloseTo(102, 6);
    expect(far.x).toBeCloseTo(204, 6);
    expect(far.y).toBeCloseTo(302, 6);
  });

  it.each<ZeroSetCountColumn>(["left", "right"])("keeps a %s-column region's count inside when it fits", (column) => {
    const label = labelFor(
      placeZeroSetCounts(scene([target("roomy", rectCorners(100, 100, 500, 400), { column })])),
      "roomy",
    );
    expect(label.align).toBe("center");
    expect(label.leader).toBeNull();
  });

  it("stacks crowded column counts one row apart, in order and centered on their regions' heights", () => {
    const ids: string[] = ["a", "b", "c", "d", "e"];
    const labels = placeZeroSetCounts(scene(ids.map((id, i) =>
      target(id, rectCorners(100, 296 + 2 * i, 104, 298 + 2 * i), { column: "right" }))));
    const ys: number[] = ids.map((id) => labelFor(labels, id).y);
    for (let i = 1; i < ys.length; i += 1) {
      expect((ys[i] ?? 0) - (ys[i - 1] ?? 0)).toBeCloseTo(14, 6);
    }
    expect(ys.reduce((sum, y) => sum + y, 0) / ys.length).toBeCloseTo(301, 6);
  });

  it("lists the five strips near T = 45000 top to bottom in the right column even while each is far thinner than a pixel", () => {
    const map: FitLocalCssMap = { ...MAP, left: -11800, right: 1700, top: 484000, bottom: -37000, width: 976, height: 766 };
    const topToBottom: string[] = [
      "showAkFsZerosMain5T45000",
      "showAkFsZerosMain5Redo3",
      "showAkFsZerosMain5Redo2",
      "showAkFsZerosMain5Redo1",
      "showAkFsZerosMain5Redo0",
    ];
    const targets: ZeroSetCountTarget[] = ZERO_SET_REGIONS
      .filter((region) => topToBottom.includes(zeroSetKeyId(region.key)))
      .map((region) => zeroSetCountTarget(region, 294713, false, map));
    const labels = placeZeroSetCounts({ width: 976, height: 766, columnLeft: zeroSetCountColumnLeft(map), targets });
    const ys: number[] = topToBottom.map((id) => labelFor(labels, id).y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b));
    expect(new Set(labels.map((label) => (label.x + label.width / 2).toFixed(6))).size).toBe(1);
  });

  it("pushes a crowded column up off the bottom edge", () => {
    const ids: string[] = ["a", "b", "c", "d", "e"];
    const labels = placeZeroSetCounts(scene(ids.map((id, i) =>
      target(id, rectCorners(100, 590 + 2 * i, 104, 592 + 2 * i), { column: "right" }))));
    const boxes: Box[] = ids.map((id) => labelBox(labelFor(labels, id)));
    expect(Math.max(...boxes.map((box) => box.bottom))).toBeLessThanOrEqual(598 + 1e-9);
    for (let i = 1; i < boxes.length; i += 1) {
      expect((boxes[i]?.top ?? 0) - (boxes[i - 1]?.top ?? 0)).toBeCloseTo(14, 6);
    }
  });

  it("shifts the column left to stay on the canvas when σ = 2 is past its right edge", () => {
    const labels = placeZeroSetCounts(scene([
      target("low", rectCorners(100, 100, 104, 104), { column: "right" }),
    ], 900));
    const label = labelFor(labels, "low");
    expect(label.x + label.width / 2).toBeCloseTo(798, 6);
  });

  it("lists left-column counts right-justified left of the leftmost left-column region, each level with its region, leaders ending mid-way up each region's left side", () => {
    const labels = placeZeroSetCounts(scene([
      target("upper", rectCorners(300, 200, 500, 204), { column: "left", count: 1568268 }),
      target("lower", rectCorners(400, 400, 500, 404), { column: "left", count: 204243 }),
      target("roomy", rectCorners(200, 450, 700, 590), { column: "left" }),
    ]));
    const columnRight = 200 - 24;
    for (const id of ["upper", "lower"]) {
      const label = labelFor(labels, id);
      expect(label.align).toBe("right");
      expect(label.x + label.width / 2).toBeCloseTo(columnRight, 6);
      expect(label.leader).toHaveLength(3);
      expect(leaderPoint(label, 1).x).toBeCloseTo(columnRight + 8, 6);
      expect(leaderPoint(label, 2).x).toBeCloseTo(columnRight, 6);
    }
    const upper = labelFor(labels, "upper");
    const lower = labelFor(labels, "lower");
    expect(upper.y).toBeCloseTo(202, 6);
    expect(lower.y).toBeCloseTo(402, 6);
    expect(leaderPoint(upper, 0).x).toBeCloseTo(300, 6);
    expect(leaderPoint(upper, 0).y).toBeCloseTo(202, 6);
    expect(leaderPoint(lower, 0).x).toBeCloseTo(400, 6);
    expect(leaderPoint(lower, 0).y).toBeCloseTo(402, 6);
    expect(labelFor(labels, "roomy").leader).toBeNull();
  });

  it("lists a right stack's counts right-justified in one column right of the stack, top row on top, each leader ending mid-way up its row's right side", () => {
    const stack: ZeroSetCountStack = { id: "rows", side: "right" };
    const labels = placeZeroSetCounts(scene([
      target("top", rectCorners(100, 300, 300, 305), { slot: slot(stack, 0), count: 1776416 }),
      target("middle", rectCorners(100, 305, 300, 310), { slot: slot(stack, 1), count: 1756683 }),
      target("bottom", rectCorners(100, 310, 300, 315), { slot: slot(stack, 2), count: 1554060 }),
    ]));
    const widest = Math.max(...labels.map((label) => label.width));
    const rowMiddles: Record<string, number> = { top: 302.5, middle: 307.5, bottom: 312.5 };
    for (const label of labels) {
      expect(label.align).toBe("right");
      expect(label.x + label.width / 2).toBeCloseTo(300 + 24 + widest, 6);
      expect(leaderPoint(label, 1).x).toBeCloseTo(300 + 24 - 8, 6);
      expect(leaderPoint(label, 0).x).toBeCloseTo(300, 6);
      expect(leaderPoint(label, 0).y).toBeCloseTo(rowMiddles[label.id] ?? Number.NaN, 6);
    }
    expect(labelFor(labels, "top").y).toBeCloseTo(307.5 - 14, 6);
    expect(labelFor(labels, "middle").y).toBeCloseTo(307.5, 6);
    expect(labelFor(labels, "bottom").y).toBeCloseTo(307.5 + 14, 6);
  });

  it("lists a left stack's counts right-justified left of its leftmost side, leaders running from the column's right side to the middle of each row's left side", () => {
    const stack: ZeroSetCountStack = { id: "rows", side: "left" };
    const labels = placeZeroSetCounts(scene([
      target("upper", rectCorners(130, 360, 400, 380), { slot: slot(stack, 0), count: 1568268 }),
      target("lower", rectCorners(150, 380, 400, 400), { slot: slot(stack, 1), count: 1187554 }),
    ]));
    for (const label of labels) {
      expect(label.align).toBe("right");
      expect(label.x + label.width / 2).toBeCloseTo(130 - 24, 6);
      expect(label.leader).toHaveLength(3);
      expect(leaderPoint(label, 1).x).toBeCloseTo(130 - 24 + 8, 6);
      expect(leaderPoint(label, 1).y).toBeCloseTo(label.y, 6);
      expect(leaderPoint(label, 2).x).toBeCloseTo(130 - 24, 6);
      expect(leaderPoint(label, 2).y).toBeCloseTo(label.y, 6);
    }
    const upper = labelFor(labels, "upper");
    const lower = labelFor(labels, "lower");
    expect(upper.y).toBeCloseTo(370, 6);
    expect(lower.y).toBeCloseTo(390, 6);
    expect(leaderPoint(upper, 0).x).toBeCloseTo(130, 6);
    expect(leaderPoint(upper, 0).y).toBeCloseTo(370, 6);
    expect(leaderPoint(lower, 0).x).toBeCloseTo(150, 6);
    expect(leaderPoint(lower, 0).y).toBeCloseTo(390, 6);
  });

  it("sends every count of a stack to its column when one of them does not fit inside", () => {
    const stack: ZeroSetCountStack = { id: "rows", side: "right" };
    const labels = placeZeroSetCounts(scene([
      target("roomy", rectCorners(100, 100, 500, 300), { slot: slot(stack, 0) }),
      target("thin", rectCorners(100, 300, 500, 305), { slot: slot(stack, 1) }),
    ]));
    expect(labels).toHaveLength(2);
    for (const label of labels) {
      expect(label.align).toBe("right");
      expect(label.leader).not.toBeNull();
      expect(label.x + label.width / 2).toBeCloseTo(500 + 24 + label.width, 6);
    }
  });

  it("keeps a stack's counts inside while every one of them fits", () => {
    const stack: ZeroSetCountStack = { id: "rows", side: "left" };
    const labels = placeZeroSetCounts(scene([
      target("upper", rectCorners(100, 100, 500, 300), { slot: slot(stack, 0) }),
      target("lower", rectCorners(100, 300, 500, 500), { slot: slot(stack, 1) }),
    ]));
    expect(labels).toHaveLength(2);
    for (const label of labels) {
      expect(label.align).toBe("center");
      expect(label.leader).toBeNull();
    }
  });

  it("keeps a left stack's column on the canvas when the stack starts near the left edge", () => {
    const stack: ZeroSetCountStack = { id: "rows", side: "left" };
    const label = labelFor(
      placeZeroSetCounts(scene([target("edge", rectCorners(10, 300, 200, 305), { slot: slot(stack, 0) })])),
      "edge",
    );
    expect(label.x - label.width / 2).toBeCloseTo(2, 6);
  });

  it("prints a stack of four-band rows as a block right of it, rows top to bottom and each row left to right, right-justified in shared columns", () => {
    const labels = placeZeroSetCounts(scene(bandGrid({ id: "grid", side: "right" })));
    expect(labels).toHaveLength(16);
    let columnRight = 500 + 24;
    for (let column = 0; column < 4; column += 1) {
      columnRight += (column === 0 ? 0 : 10) + labelFor(labels, cellId(0, column)).width;
      for (let row = 0; row < 4; row += 1) {
        const label = labelFor(labels, cellId(row, column));
        expect(label.align).toBe("right");
        expect(label.x + label.width / 2).toBeCloseTo(columnRight, 6);
        expect(label.y).toBeCloseTo(310 + 14 * (row - 1.5), 6);
      }
    }
  });

  it("draws one leader per block row, from its leftmost count to the middle of the right side of its rightmost region", () => {
    const labels = placeZeroSetCounts(scene(bandGrid({ id: "grid", side: "right" })));
    for (let row = 0; row < 4; row += 1) {
      const first = labelFor(labels, cellId(row, 0));
      expect(first.leader).toHaveLength(3);
      expect(leaderPoint(first, 0).x).toBeCloseTo(500, 6);
      expect(leaderPoint(first, 0).y).toBeCloseTo(302.5 + 5 * row, 6);
      expect(leaderPoint(first, 1).x).toBeCloseTo(500 + 24 - 8, 6);
      expect(leaderPoint(first, 1).y).toBeCloseTo(first.y, 6);
      expect(leaderPoint(first, 2).x).toBeCloseTo(first.x - first.width / 2, 6);
      expect(leaderPoint(first, 2).y).toBeCloseTo(first.y, 6);
      for (let column = 1; column < 4; column += 1) {
        expect(labelFor(labels, cellId(row, column)).leader).toBeNull();
      }
    }
  });

  it("draws a short straight leader from the side facing the count of a region just left of a shifted column", () => {
    const labels = placeZeroSetCounts(scene([
      target("close", rectCorners(752, 100, 756, 104), { column: "right" }),
    ], 900));
    const label = labelFor(labels, "close");
    expect(label.leader).toHaveLength(2);
    expect(leaderPoint(label, 0).x).toBeCloseTo(756, 6);
    expect(leaderPoint(label, 0).y).toBeCloseTo(102, 6);
    expect(leaderPoint(label, 1).x).toBeCloseTo(label.x - label.width / 2, 6);
    expect(leaderPoint(label, 1).y).toBeCloseTo(102, 6);
  });
});
