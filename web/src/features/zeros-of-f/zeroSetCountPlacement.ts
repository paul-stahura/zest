/**
 * Where each Zero-sets region's zero count is printed over the canvas.
 *
 * A grey region whose count fits takes it inside, near the middle of the part
 * on screen. Small regions crowd together in two places: left of σ = −50 below
 * T = 50000, and below T = 5000 or in σ ∈ [−1, 1]. A count of theirs that does
 * not fit inside goes to a column, left of the leftmost of the first kind or
 * right of σ = 2 for the second: right-justified, in the order of the regions'
 * heights, with each leader line leaving the column's side that faces the
 * regions. A stack of thin bands works much the same way: when any of its
 * counts does not fit inside, all of them go to one block right of the
 * stack's right side or left of its left side, its rows top to bottom and
 * each row's counts left to right, right-justified in columns the rows share,
 * with one leader line per row. Any other count that does not fit goes beside
 * its region with a leader line. Every leader line ends at the middle of its
 * region's side nearest the count. A count never covers the zeros it counts.
 * Everything here is in canvas CSS pixels, y pointing down.
 */
import type { AkFsZeroFlag } from "@/features/zeros-of-f/overlaySets";
import { zeroSetKeyId } from "@/features/zeros-of-f/zeroSetGrid";
import type { ZeroSetKey, ZeroSetQuad, ZeroSetRegion } from "@/features/zeros-of-f/zeroSetRegions";
import { cssFromFitLocal, type FitLocalCssMap } from "@/shared/math/zerosOfF/zeroHoverPick";

/** A point in canvas CSS pixels. */
export type CssPoint = { x: number; y: number };

/** Sets whose counts share one block of rows on the given side of the sets. */
export type ZeroSetCountStack = {
  id: string;
  side: "left" | "right";
};

/** A set's place in its stack's block: its row from the top and its place in that row from the left. */
export type ZeroSetCountSlot = {
  stack: ZeroSetCountStack;
  row: number;
  column: number;
};

/** The column left of the regions left of σ = −50 below T = 50000, or the one right of σ = 2. */
export type ZeroSetCountColumn = "left" | "right";

/** One zero set as the count labels see it. */
export type ZeroSetCountTarget = {
  id: string;
  count: number;
  /** Its zeros are drawn, so the count goes outside the region, never on it. */
  shown: boolean;
  /** The column a count that does not fit inside goes to; null sends it to its stack's block or beside the region. */
  column: ZeroSetCountColumn | null;
  /** Where the count goes in its stack's block, with the rest of the stack's, or null. */
  slot: ZeroSetCountSlot | null;
  /** Region corners in order around its edge. */
  corners: readonly CssPoint[];
};

/** Canvas size and every region to label; no targets while the labels are off. */
export type ZeroSetCountScene = {
  width: number;
  height: number;
  /** Canvas x of σ = 2, where the right column starts. */
  columnLeft: number;
  targets: readonly ZeroSetCountTarget[];
};

/**
 * A count ready to draw: its text box's center and size, which side of the
 * box the text is aligned to, and the leader that joins a count placed
 * outside its region to it, from the middle of the region's nearest side to
 * the box's edge. In a block only each row's count nearest the regions has a
 * leader, to the row's region nearest the block.
 */
export type PlacedZeroSetCount = {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  align: "center" | "right";
  leader: CssPoint[] | null;
};

/** Font size of the counts. */
export const ZERO_SET_COUNT_FONT_PX = 11;

/** Regions whose top edge is at or below this index T send counts that do not fit inside to the right column. */
export const ZERO_SET_COUNT_COLUMN_T_MAX = 5000;

/** Every region ends at σ ≤ 1, so the column right of σ = 2 covers none of them. */
export const ZERO_SET_COUNT_COLUMN_SIGMA = 2;

/** Regions wholly left of this σ send counts to the left column, up to `LEFT_COLUMN_T_MAX`. */
const LEFT_COLUMN_SIGMA = -50;
/** The main3 rows left of σ = −500 end at the middle of strip 50000. */
const LEFT_COLUMN_T_MAX = 50000.5;
/** Regions within σ ∈ [−1, 1] are too thin for their counts at any height and send them to the right column. */
const STRIP_HALF_WIDTH = 1;

/** The fonts in `--font-mono` advance at most 0.6 em a character, so text never outgrows its box. */
const CHAR_WIDTH_PX = 0.6 * ZERO_SET_COUNT_FONT_PX;
const LABEL_HEIGHT_PX = 14;
/** Clear space an inside count keeps from its region's edge and from smaller regions. */
const INSIDE_PADDING_PX = 4;
/** Candidate centers per axis when an inside count looks for room. */
const INSIDE_GRID = 7;
/** Space between a region's bounding box and a count placed beside it. */
const LEADER_GAP_PX = 16;
/** How far each retry moves a count that would cover another. */
const STACK_STEP_PX = LABEL_HEIGHT_PX + 2;
const MAX_STACK_STEPS = 12;
/** Counts stay this far inside the canvas edge. */
const CANVAS_MARGIN_PX = 2;
/** Space from σ = 2 to the column's widest count. */
const COLUMN_GAP_PX = 24;
/** Level run of each leader out of the column before it turns toward its region. */
const COLUMN_STUB_PX = 8;
/** Distance between the centers of neighboring counts in the column. */
const COLUMN_PITCH_PX = LABEL_HEIGHT_PX;
/** Space between neighboring columns of counts in a block. */
const CELL_GAP_PX = 10;

/**
 * Runs split into bands too thin to hold a count until zoomed in, each
 * stack's rows top to bottom and each row's sets left to right: on strips
 * 150000 to 200000 the ten rows from σ = −3000 to −1000 and the five rows
 * left of σ = −3000 beside them, and on strips 420000 to 440000 the four
 * rows of four σ bands from −10000 to −1000.
 */
const ZERO_SET_COUNT_STACKS: readonly { stack: ZeroSetCountStack; rows: readonly (readonly AkFsZeroFlag[])[] }[] = [
  {
    stack: { id: "t150k-200k-s3000to1000", side: "right" },
    rows: [
      ["showAkFsZerosT195kS1000"],
      ["showAkFsZerosT190kS1000"],
      ["showAkFsZerosT185kS1000"],
      ["showAkFsZerosT180kS1000"],
      ["showAkFsZerosT175kS1000"],
      ["showAkFsZerosT170kS1000"],
      ["showAkFsZerosT165kS1000"],
      ["showAkFsZerosT160kS1000"],
      ["showAkFsZerosT155kS1000"],
      ["showAkFsZerosT150kS1000"],
    ],
  },
  {
    stack: { id: "t150k-200k-s3000", side: "left" },
    rows: [
      ["showAkFsZerosT190k"],
      ["showAkFsZerosT180k"],
      ["showAkFsZerosT170k"],
      ["showAkFsZerosT160k"],
      ["showAkFsZerosT150k"],
    ],
  },
  {
    stack: { id: "t420k-440k", side: "right" },
    rows: [
      ["showAkFsZerosT435kS10000", "showAkFsZerosT435kS7750", "showAkFsZerosT435kS5500", "showAkFsZerosT435kS3250"],
      ["showAkFsZerosT430kS10000", "showAkFsZerosT430kS7750", "showAkFsZerosT430kS5500", "showAkFsZerosT430kS3250"],
      ["showAkFsZerosT425kS10000", "showAkFsZerosT425kS7750", "showAkFsZerosT425kS5500", "showAkFsZerosT425kS3250"],
      ["showAkFsZerosT420kS10000", "showAkFsZerosT420kS7750", "showAkFsZerosT420kS5500", "showAkFsZerosT420kS3250"],
    ],
  },
];

type Box = { left: number; top: number; right: number; bottom: number };

type VisibleRegion = {
  target: ZeroSetCountTarget;
  /** The part of the region on the canvas. */
  polygon: CssPoint[];
  bounds: Box;
  /** Area of the whole region, which ranks regions the way the layer paints them. */
  area: number;
};

/** A count still to be placed, with the size of its text box. */
type PendingCount = { region: VisibleRegion; text: string; width: number; height: number };

/** The counts bound for one stack's block. */
type StackedCounts = { stack: ZeroSetCountStack; items: PendingCount[] };

/** A count bound for a block, and the column of the block it is printed in. */
type BlockCell = { column: number; pending: PendingCount };

/**
 * The count labels' view of one region: its corners in canvas pixels, the
 * column a count that does not fit inside goes to, and its place in a stack's
 * block, if any.
 */
export function zeroSetCountTarget(
  region: ZeroSetRegion,
  count: number,
  shown: boolean,
  map: FitLocalCssMap,
): ZeroSetCountTarget {
  return {
    id: zeroSetKeyId(region.key),
    count,
    shown,
    column: columnOf(region.quad),
    slot: slotOf(region.key),
    corners: cornersOf(region.quad, map),
  };
}

function columnOf(quad: ZeroSetQuad): ZeroSetCountColumn | null {
  const sigmaLeft = Math.min(quad.sigmaBottomLeft, quad.sigmaTopLeft);
  const sigmaRight = Math.max(quad.sigmaBottomRight, quad.sigmaTopRight);
  if (sigmaRight <= LEFT_COLUMN_SIGMA && quad.tTop <= LEFT_COLUMN_T_MAX) return "left";
  if (quad.tTop <= ZERO_SET_COUNT_COLUMN_T_MAX) return "right";
  return sigmaLeft >= -STRIP_HALF_WIDTH && sigmaRight <= STRIP_HALF_WIDTH ? "right" : null;
}

function slotOf(key: ZeroSetKey): ZeroSetCountSlot | null {
  if (key.kind !== "akFs") return null;
  for (const { stack, rows } of ZERO_SET_COUNT_STACKS) {
    for (const [row, flags] of rows.entries()) {
      const column = flags.indexOf(key.flag);
      if (column >= 0) return { stack, row, column };
    }
  }
  return null;
}

/** Canvas x of σ = 2, through the same fit and camera mapping as the regions. */
export function zeroSetCountColumnLeft(map: FitLocalCssMap): number {
  return cssFromFitLocal(ZERO_SET_COUNT_COLUMN_SIGMA, 0, map).x;
}

/**
 * Caption at the top right of the canvas: the zeros painted now, then every
 * Zero-sets region's count added up, or the painted count alone when there
 * are no Zero sets.
 */
export function zeroCountCaption(displayed: number, regionTotal: number | null): string {
  const painted = `${displayed.toLocaleString()} zeros`;
  return regionTotal === null ? painted : `${painted} · ${regionTotal.toLocaleString()} in all regions`;
}

/**
 * Text, box, and leader for every region with any part on the canvas.
 * Inside counts are placed first, smallest region first, so a larger
 * region's count steers around the smaller regions painted over it. A stack
 * with any count left over takes all of its counts back for its block. Then
 * the columns and the blocks, then the counts beside their regions, which do
 * not cover one another while the canvas has room for them all.
 */
export function placeZeroSetCounts(scene: ZeroSetCountScene): PlacedZeroSetCount[] {
  const regions = scene.targets
    .flatMap((target) => visibleRegion(target, scene.width, scene.height))
    .sort((a, b) => a.area - b.area);
  const inside: { pending: PendingCount; label: PlacedZeroSetCount }[] = [];
  const outside: PendingCount[] = [];
  const smaller: Box[] = [];
  for (const region of regions) {
    const text = region.target.count.toLocaleString();
    const pending: PendingCount = { region, text, width: text.length * CHAR_WIDTH_PX, height: LABEL_HEIGHT_PX };
    const blockers: Box[] = [...inside.map((item) => boxOf(item.label)), ...smaller];
    const center = region.target.shown ? null : insideCenter(region, pending.width, pending.height, blockers);
    if (center === null) {
      outside.push(pending);
    } else {
      inside.push({
        pending,
        label: {
          id: region.target.id,
          text,
          x: center.x,
          y: center.y,
          width: pending.width,
          height: pending.height,
          align: "center",
          leader: null,
        },
      });
    }
    smaller.push(region.bounds);
  }
  const broken = new Set(outside.flatMap((pending) => pending.region.target.slot?.stack.id ?? []));
  const placed: PlacedZeroSetCount[] = [];
  const toColumns: Record<ZeroSetCountColumn, PendingCount[]> = { left: [], right: [] };
  const toStacks = new Map<string, StackedCounts>();
  const toBeside: PendingCount[] = [];
  for (const { pending, label } of inside) {
    const slot = pending.region.target.slot;
    if (slot !== null && broken.has(slot.stack.id)) addToStack(toStacks, slot.stack, pending);
    else placed.push(label);
  }
  for (const pending of outside) {
    const { slot, column } = pending.region.target;
    if (slot !== null) addToStack(toStacks, slot.stack, pending);
    else if (column !== null) toColumns[column].push(pending);
    else toBeside.push(pending);
  }
  placed.push(...blockCounts(columnRows(toColumns.right), scene, "right", scene.columnLeft));
  const leftColumnX = sideX(scene.targets.filter((target) => target.column === "left"), "left");
  placed.push(...blockCounts(columnRows(toColumns.left), scene, "left", leftColumnX));
  for (const { stack, items } of toStacks.values()) {
    const stackX = sideX(scene.targets.filter((target) => target.slot?.stack.id === stack.id), stack.side);
    placed.push(...blockCounts(stackRows(items), scene, stack.side, stackX));
  }
  for (const pending of toBeside) {
    placed.push(besideRegion(pending, scene, placed.map(boxOf)));
  }
  return placed;
}

function addToStack(stacks: Map<string, StackedCounts>, stack: ZeroSetCountStack, pending: PendingCount): void {
  const entry = stacks.get(stack.id);
  if (entry === undefined) stacks.set(stack.id, { stack, items: [pending] });
  else entry.items.push(pending);
}

/** A column's counts as rows of one, top to bottom in the order of their regions' middles. */
function columnRows(items: readonly PendingCount[]): BlockCell[][] {
  return items
    .map((pending) => ({ pending, y: centroid(pending.region.polygon).y }))
    .sort((a, b) => a.y - b.y)
    .map(({ pending }) => [{ column: 0, pending }]);
}

/** A stack's counts in its rows, top to bottom, each row left to right; a row with no part on the canvas drops out. */
function stackRows(items: readonly PendingCount[]): BlockCell[][] {
  const rows = new Map<number, BlockCell[]>();
  for (const pending of items) {
    const slot = pending.region.target.slot;
    if (slot === null) continue;
    const cells = rows.get(slot.row) ?? [];
    cells.push({ column: slot.column, pending });
    rows.set(slot.row, cells);
  }
  return [...rows.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, cells]) => cells.sort((a, b) => a.column - b.column));
}

/**
 * Canvas x of the side of some regions that a block or column stands beside:
 * their rightmost corner for one on the right, else their leftmost.
 * Off-canvas regions count, so the counts hold still while the view pans.
 */
function sideX(targets: readonly ZeroSetCountTarget[], side: "left" | "right"): number {
  const xs: number[] = targets
    .flatMap((target) => target.corners.map((corner) => corner.x))
    .filter((x) => Number.isFinite(x));
  if (xs.length === 0) return Number.NaN;
  return side === "right" ? Math.max(...xs) : Math.min(...xs);
}

function visibleRegion(target: ZeroSetCountTarget, width: number, height: number): VisibleRegion[] {
  const polygon = clipToCanvas(target.corners, width, height);
  if (polygon.length < 3 || Math.abs(signedArea(polygon)) <= 1e-6) return [];
  return [{ target, polygon, bounds: boundsOf(polygon), area: Math.abs(signedArea(target.corners)) }];
}

function cornersOf(quad: ZeroSetQuad, map: FitLocalCssMap): CssPoint[] {
  return [
    cssFromFitLocal(quad.sigmaBottomLeft, quad.tBottom, map),
    cssFromFitLocal(quad.sigmaBottomRight, quad.tBottom, map),
    cssFromFitLocal(quad.sigmaTopRight, quad.tTop, map),
    cssFromFitLocal(quad.sigmaTopLeft, quad.tTop, map),
  ];
}

/**
 * Center of a padded box that lies wholly inside the region and clear of
 * `blockers`, nearest the middle of the visible part, or null if none does.
 */
function insideCenter(
  region: VisibleRegion,
  width: number,
  height: number,
  blockers: readonly Box[],
): CssPoint | null {
  const halfWidth = width / 2 + INSIDE_PADDING_PX;
  const halfHeight = height / 2 + INSIDE_PADDING_PX;
  const { bounds, polygon } = region;
  const spanX = bounds.right - bounds.left - 2 * halfWidth;
  const spanY = bounds.bottom - bounds.top - 2 * halfHeight;
  if (spanX < 0 || spanY < 0) return null;
  const middle = centroid(polygon);
  const candidates: CssPoint[] = [middle];
  for (let i = 0; i < INSIDE_GRID; i += 1) {
    for (let j = 0; j < INSIDE_GRID; j += 1) {
      candidates.push({
        x: bounds.left + halfWidth + (spanX * i) / (INSIDE_GRID - 1),
        y: bounds.top + halfHeight + (spanY * j) / (INSIDE_GRID - 1),
      });
    }
  }
  candidates.sort((a, b) => squaredDistance(a, middle) - squaredDistance(b, middle));
  for (const center of candidates) {
    const padded = boxAround(center.x, center.y, 2 * halfWidth, 2 * halfHeight);
    const corners: CssPoint[] = [
      { x: padded.left, y: padded.top },
      { x: padded.right, y: padded.top },
      { x: padded.right, y: padded.bottom },
      { x: padded.left, y: padded.bottom },
    ];
    if (!corners.every((corner) => insideConvex(polygon, corner))) continue;
    if (blockers.some((blocker) => overlaps(padded, blocker))) continue;
    return center;
  }
  return null;
}

/**
 * Counts in one block on the given side of `edgeX`: rows top to bottom in
 * the order given, each as near the height of its region nearest the block
 * as the spacing allows, and each row's counts left to right, right-justified
 * in columns the rows share. One leader per row runs level out of the
 * block's side that faces the regions, then straight to the middle of the
 * side of the row's region nearest the block that is nearest that turn; a
 * region between the turn and its count, which only a shifted block has,
 * gets a straight leader from its side facing the count. The block shifts to
 * stay on the canvas when `edgeX` is near or past the canvas edge on its side.
 */
function blockCounts(
  rows: readonly (readonly BlockCell[])[],
  scene: ZeroSetCountScene,
  side: "left" | "right",
  edgeX: number,
): PlacedZeroSetCount[] {
  const cells = rows.flat();
  if (cells.length === 0) return [];
  const columnCount = Math.max(...cells.map((cell) => cell.column)) + 1;
  const cellRights: number[] = [];
  let blockWidth = 0;
  for (let column = 0; column < columnCount; column += 1) {
    const width = Math.max(0, ...cells.filter((cell) => cell.column === column).map((cell) => cell.pending.width));
    if (width > 0) blockWidth += (blockWidth > 0 ? CELL_GAP_PX : 0) + width;
    cellRights.push(blockWidth);
  }
  const right = side === "right"
    ? Math.min((Number.isFinite(edgeX) ? edgeX + COLUMN_GAP_PX : scene.width) + blockWidth, scene.width - CANVAS_MARGIN_PX)
    : Math.max(Number.isFinite(edgeX) ? edgeX - COLUMN_GAP_PX : 0, CANVAS_MARGIN_PX + blockWidth);
  const left = right - blockWidth;
  const elbowX = side === "right" ? left - COLUMN_STUB_PX : right + COLUMN_STUB_PX;
  const lines = rows.flatMap((row) => {
    const first = row[0];
    const last = row.at(-1);
    if (first === undefined || last === undefined) return [];
    const toward = side === "right" ? last : first;
    const from = side === "right" ? first : last;
    return [{ row, toward, from, anchor: centroid(toward.pending.region.polygon) }];
  });
  const centers = stackedCenters(
    lines.map((line) => line.anchor.y),
    COLUMN_PITCH_PX,
    CANVAS_MARGIN_PX + LABEL_HEIGHT_PX / 2,
    scene.height - CANVAS_MARGIN_PX - LABEL_HEIGHT_PX / 2,
  );
  return lines.flatMap((line, rank) => {
    const y = centers[rank] ?? line.anchor.y;
    return line.row.map((cell): PlacedZeroSetCount => {
      const { pending } = cell;
      const cellRight = left + (cellRights[cell.column] ?? blockWidth);
      const label: PlacedZeroSetCount = {
        id: pending.region.target.id,
        text: pending.text,
        x: cellRight - pending.width / 2,
        y,
        width: pending.width,
        height: pending.height,
        align: "right",
        leader: null,
      };
      if (cell !== line.from) return label;
      const region = line.toward.pending.region;
      const textEnd: CssPoint = { x: side === "right" ? cellRight - pending.width : cellRight, y };
      const elbow: CssPoint = { x: elbowX, y };
      const end = nearestSideMiddle(region, elbow, scene);
      const turns = side === "right" ? end.x < elbowX : end.x > elbowX;
      return { ...label, leader: turns ? [end, elbow, textEnd] : [nearestSideMiddle(region, textEnd, scene), textEnd] };
    });
  });
}

/**
 * Centers in the given top-to-bottom order, at least `pitch` apart and inside
 * [top, bottom] when they fit, as close to `targets` as possible in the
 * least-squares sense. With zᵢ = yᵢ − i·pitch the spacing rule says z never
 * decreases, so this is isotonic regression of targetᵢ − i·pitch, solved by
 * pooling adjacent violators and then clamped to the canvas.
 */
function stackedCenters(targets: readonly number[], pitch: number, top: number, bottom: number): number[] {
  const blocks: { sum: number; count: number }[] = [];
  targets.forEach((target, i) => {
    let block = { sum: target - i * pitch, count: 1 };
    let previous = blocks.at(-1);
    while (previous !== undefined && previous.sum / previous.count > block.sum / block.count) {
      blocks.pop();
      block = { sum: previous.sum + block.sum, count: previous.count + block.count };
      previous = blocks.at(-1);
    }
    blocks.push(block);
  });
  const highest = Math.max(top, bottom - (targets.length - 1) * pitch);
  const centers: number[] = [];
  for (const block of blocks) {
    const z = clamp(block.sum / block.count, top, highest);
    for (let k = 0; k < block.count; k += 1) centers.push(z + centers.length * pitch);
  }
  return centers;
}

/**
 * A box to the right, left, above, or below the region, moved a step further
 * each round until it covers no other count. With no free spot the first
 * on-canvas spot is used; a region that leaves no room on the canvas at all
 * takes its count inside.
 */
function besideRegion(
  pending: PendingCount,
  scene: ZeroSetCountScene,
  taken: readonly Box[],
): PlacedZeroSetCount {
  const { region, text, width, height } = pending;
  const { bounds, polygon } = region;
  const own = grow(bounds, 2);
  const middleX = (bounds.left + bounds.right) / 2;
  const middleY = (bounds.top + bounds.bottom) / 2;
  const onCanvas = (box: Box): boolean =>
    box.left >= CANVAS_MARGIN_PX
    && box.top >= CANVAS_MARGIN_PX
    && box.right <= scene.width - CANVAS_MARGIN_PX
    && box.bottom <= scene.height - CANVAS_MARGIN_PX
    && !overlaps(box, own);
  let fallback: Box | null = null;
  let chosen: Box | null = null;
  for (let step = 0; step <= MAX_STACK_STEPS && chosen === null; step += 1) {
    const shifts = step === 0 ? [0] : [step, -step];
    for (const shift of shifts) {
      const along = shift * STACK_STEP_PX;
      const across = shift * (width + 4);
      const away = Math.abs(along);
      const candidates: Box[] = [
        boxAround(bounds.right + LEADER_GAP_PX + width / 2, middleY + along, width, height),
        boxAround(bounds.left - LEADER_GAP_PX - width / 2, middleY + along, width, height),
        boxAround(middleX + across, bounds.top - LEADER_GAP_PX - height / 2 - away, width, height),
        boxAround(middleX + across, bounds.bottom + LEADER_GAP_PX + height / 2 + away, width, height),
      ];
      const free = candidates.filter(onCanvas);
      fallback ??= free[0] ?? null;
      chosen = free.find((box) => !taken.some((other) => overlaps(box, other))) ?? null;
      if (chosen !== null) break;
    }
  }
  const box = chosen ?? fallback;
  if (box === null) {
    const middle = centroid(polygon);
    return { id: region.target.id, text, x: middle.x, y: middle.y, width, height, align: "center", leader: null };
  }
  const center: CssPoint = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const anchor = nearestSideMiddle(region, center, scene);
  return {
    id: region.target.id,
    text,
    x: center.x,
    y: center.y,
    width,
    height,
    align: "center",
    leader: [anchor, { x: clamp(anchor.x, box.left, box.right), y: clamp(anchor.y, box.top, box.bottom) }],
  };
}

function clipToCanvas(corners: readonly CssPoint[], width: number, height: number): CssPoint[] {
  if (!corners.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return [];
  let clipped = clipAgainst(corners, (p) => p.x >= 0, (a, b) => cutAtX(a, b, 0));
  clipped = clipAgainst(clipped, (p) => p.x <= width, (a, b) => cutAtX(a, b, width));
  clipped = clipAgainst(clipped, (p) => p.y >= 0, (a, b) => cutAtY(a, b, 0));
  return clipAgainst(clipped, (p) => p.y <= height, (a, b) => cutAtY(a, b, height));
}

/** One Sutherland–Hodgman pass: the part of a convex polygon on the kept side of a line. */
function clipAgainst(
  points: readonly CssPoint[],
  keep: (p: CssPoint) => boolean,
  cut: (a: CssPoint, b: CssPoint) => CssPoint,
): CssPoint[] {
  const out: CssPoint[] = [];
  let previous = points.at(-1);
  for (const current of points) {
    if (previous !== undefined) {
      const keepCurrent = keep(current);
      if (keepCurrent !== keep(previous)) out.push(cut(previous, current));
      if (keepCurrent) out.push(current);
    }
    previous = current;
  }
  return out;
}

function cutAtX(a: CssPoint, b: CssPoint, x: number): CssPoint {
  const u = (x - a.x) / (b.x - a.x);
  return { x, y: a.y + (b.y - a.y) * u };
}

function cutAtY(a: CssPoint, b: CssPoint, y: number): CssPoint {
  const u = (y - a.y) / (b.y - a.y);
  return { x: a.x + (b.x - a.x) * u, y };
}

/**
 * Corners relative to the first. Area and centroid are taken this way: a
 * region far thinner than a pixel hundreds of pixels from the canvas origin
 * would otherwise lose its middle, and its order in a column, to rounding.
 */
function aboutFirst(points: readonly CssPoint[]): { origin: CssPoint; local: CssPoint[] } {
  const origin = points[0] ?? { x: 0, y: 0 };
  return { origin, local: points.map((p) => ({ x: p.x - origin.x, y: p.y - origin.y })) };
}

function signedArea(points: readonly CssPoint[]): number {
  const { local } = aboutFirst(points);
  let twice = 0;
  let previous = local.at(-1);
  for (const current of local) {
    if (previous !== undefined) twice += previous.x * current.y - current.x * previous.y;
    previous = current;
  }
  return twice / 2;
}

function centroid(points: readonly CssPoint[]): CssPoint {
  const { origin, local } = aboutFirst(points);
  const area = signedArea(local);
  if (Math.abs(area) <= 1e-9) {
    const count = Math.max(1, points.length);
    return {
      x: origin.x + local.reduce((sum, p) => sum + p.x, 0) / count,
      y: origin.y + local.reduce((sum, p) => sum + p.y, 0) / count,
    };
  }
  let x = 0;
  let y = 0;
  let previous = local.at(-1);
  for (const current of local) {
    if (previous !== undefined) {
      const cross = previous.x * current.y - current.x * previous.y;
      x += (previous.x + current.x) * cross;
      y += (previous.y + current.y) * cross;
    }
    previous = current;
  }
  return { x: origin.x + x / (6 * area), y: origin.y + y / (6 * area) };
}

/** Inside or on the edge of a convex polygon of either winding. */
function insideConvex(points: readonly CssPoint[], p: CssPoint): boolean {
  let side = 0;
  let previous = points.at(-1);
  for (const current of points) {
    if (previous !== undefined) {
      const cross = (current.x - previous.x) * (p.y - previous.y) - (current.y - previous.y) * (p.x - previous.x);
      if (Math.abs(cross) > 1e-9) {
        const sign = Math.sign(cross);
        if (side === 0) side = sign;
        else if (sign !== side) return false;
      }
    }
    previous = current;
  }
  return true;
}

/**
 * Middle of the on-canvas part of the region's side whose middle is nearest
 * `from`. Only sides that `from` lies beyond count while there are any, so a
 * leader never cuts across its own region to reach a far side. The canvas
 * edges that cut a region are not its sides; when none of its sides is on
 * the canvas, the middle of the part that is.
 */
function nearestSideMiddle(region: VisibleRegion, from: CssPoint, scene: ZeroSetCountScene): CssPoint {
  const corners = region.target.corners;
  const winding = Math.sign(signedArea(corners));
  let best: CssPoint | null = null;
  let bestFaces = false;
  let bestDistance = Number.POSITIVE_INFINITY;
  let previous = corners.at(-1);
  for (const current of corners) {
    if (previous !== undefined) {
      const middle = middleOnCanvas(previous, current, scene.width, scene.height);
      const cross = (current.x - previous.x) * (from.y - previous.y) - (current.y - previous.y) * (from.x - previous.x);
      const faces = cross * winding < 0;
      if (middle !== null) {
        const distance = squaredDistance(middle, from);
        if (faces === bestFaces ? distance < bestDistance : faces) {
          best = middle;
          bestFaces = faces;
          bestDistance = distance;
        }
      }
    }
    previous = current;
  }
  return best ?? centroid(region.polygon);
}

/** Middle of the part of segment ab on the canvas, or null when none of it is (Liang–Barsky clipping). */
function middleOnCanvas(a: CssPoint, b: CssPoint, width: number, height: number): CssPoint | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let enter = 0;
  let leave = 1;
  const limits: readonly (readonly [number, number])[] = [
    [-dx, a.x],
    [dx, width - a.x],
    [-dy, a.y],
    [dy, height - a.y],
  ];
  for (const [step, room] of limits) {
    if (step === 0) {
      if (room < 0) return null;
    } else if (step < 0) {
      enter = Math.max(enter, room / step);
    } else {
      leave = Math.min(leave, room / step);
    }
  }
  if (enter >= leave) return null;
  const u = (enter + leave) / 2;
  return { x: a.x + dx * u, y: a.y + dy * u };
}

function boundsOf(points: readonly CssPoint[]): Box {
  return {
    left: Math.min(...points.map((p) => p.x)),
    top: Math.min(...points.map((p) => p.y)),
    right: Math.max(...points.map((p) => p.x)),
    bottom: Math.max(...points.map((p) => p.y)),
  };
}

function boxAround(x: number, y: number, width: number, height: number): Box {
  return { left: x - width / 2, top: y - height / 2, right: x + width / 2, bottom: y + height / 2 };
}

function boxOf(label: PlacedZeroSetCount): Box {
  return boxAround(label.x, label.y, label.width, label.height);
}

function grow(box: Box, by: number): Box {
  return { left: box.left - by, top: box.top - by, right: box.right + by, bottom: box.bottom + by };
}

function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function squaredDistance(a: CssPoint, b: CssPoint): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
