import { Fragment } from "react";

import type { DisplayControlsState } from "@/features/zeros-of-f/types";
import type { OverlayRowCounts } from "@/features/zeros-of-f/overlaySets";
import {
  ZERO_SET_GRID_SLOTS,
  zeroSetClearPatch,
  zeroSetGridRows,
  zeroSetKeyId,
  zeroSetPatch,
  type ZeroSetGridRow,
} from "@/features/zeros-of-f/zeroSetGrid";
import { ZERO_SET_REGIONS, zeroSetCount, zeroSetShown } from "@/features/zeros-of-f/zeroSetRegions";

interface OverlaySetsPanelProps {
  display: DisplayControlsState;
  counts: OverlayRowCounts;
  onDisplayChange: (patch: Partial<DisplayControlsState>) => void;
}

const ROWS: readonly ZeroSetGridRow[] = zeroSetGridRows(ZERO_SET_REGIONS);

/**
 * Every zero set laid out like the left half plane: T ranges down the left,
 * highest on top, and beside each one checkbox per σ range, most positive on
 * the right. Hovering a checkbox shows the set's full description. The button
 * above the grid turns every set off.
 */
export function OverlaySetsPanel(props: OverlaySetsPanelProps) {
  return (
    <div className="zof-overlay-sets">
      <button
        type="button"
        className="zest-button"
        onClick={() => {
          props.onDisplayChange(zeroSetClearPatch(ZERO_SET_REGIONS));
        }}
      >
        Clear all
      </button>
      <div
        className="zof-overlay-sets-grid"
        style={{ gridTemplateColumns: `max-content repeat(${String(ZERO_SET_GRID_SLOTS)}, minmax(0, 1fr))` }}
      >
        {ROWS.map((row) => (
          <Fragment key={row.tLabel}>
            <span
              className="zof-overlay-sets-t"
              style={{ gridRow: `${String(row.gridRow)} / span ${String(row.lineCount)}` }}
            >
              {row.tLabel}
            </span>
            {row.cells.map((cell) => (
              <label
                key={zeroSetKeyId(cell.region.key)}
                className="zof-overlay-sets-cell"
                style={{ gridRow: String(cell.gridRow), gridColumn: String(cell.gridColumn) }}
                title={cell.region.label}
              >
                <input
                  type="checkbox"
                  checked={zeroSetShown(props.display, cell.region.key)}
                  onChange={(event) => {
                    props.onDisplayChange(zeroSetPatch(cell.region.key, event.target.checked));
                  }}
                />
                <span className="zof-overlay-sets-text">
                  <span className={cell.region.labelTextColor === "red" ? "zof-overlay-sets-label-red" : undefined}>
                    {cell.sigmaLabel}
                  </span>
                  <span className="zof-overlay-sets-count">
                    {zeroSetCount(cell.region.key, props.counts).toLocaleString()}
                  </span>
                </span>
              </label>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
