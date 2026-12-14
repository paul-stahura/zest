import { useEffect, useRef, useState } from "react";

import type { SpaceMode } from "@/features/critical-strip/criticalStripTypes";
import {
  CRITICAL_STRIP_GROUPS,
  labelParts,
  POINT_SET_GROUP_ROWS,
  type PointSetGroup,
} from "@/features/critical-strip/criticalStripPointSetManifest";

type Props = {
  totalPoints: number;
  bandsVisible: boolean;
  onBandsChange: (v: boolean) => void;
  spaceMode: SpaceMode;
  onToggleSpaceMode: () => void;
  selectedSetIds: Set<string>;
  loadingIds: Set<string>;
  onToggleSet: (id: string) => void;
};

/**
 * Header bar for the critical strip panel: rows of point set dropdowns, total
 * count, toggles.
 */
export function CriticalStripHeader({
  totalPoints,
  bandsVisible,
  onBandsChange,
  spaceMode,
  onToggleSpaceMode,
  selectedSetIds,
  loadingIds,
  onToggleSet,
}: Props) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "6px 6px 4px",
        borderBottom: "1px solid var(--border)",
        background: "rgba(11, 13, 18, 0.6)",
        backdropFilter: "blur(3px)",
        flexShrink: 0,
        position: "relative",
        zIndex: 50,
      }}
    >
      <PointSetGroupDropdowns
        selectedSetIds={selectedSetIds}
        loadingIds={loadingIds}
        onToggleSet={onToggleSet}
      />

      {/* Stats + toggles row */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            color: "var(--text-dim)",
            flex: "1 1 auto",
            whiteSpace: "nowrap",
          }}
        >
          Total: {totalPoints.toLocaleString()}
        </span>

        {/* Bands toggle */}
        <label
          style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer", flexShrink: 0 }}
        >
          <input
            type="checkbox"
            checked={bandsVisible}
            onChange={(e) => onBandsChange(e.target.checked)}
            style={{ accentColor: "var(--accent)", width: 10, height: 10 }}
          />
          <span style={{ fontSize: 10, color: "var(--text-dim)", fontFamily: "var(--font-mono)" }}>
            Bands
          </span>
        </label>

        {/* Space mode toggle */}
        <button
          type="button"
          onClick={onToggleSpaceMode}
          style={{
            appearance: "none",
            border: "1px solid var(--border-hi)",
            background: "transparent",
            color: "var(--accent)",
            fontFamily: "var(--font-mono)",
            fontSize: 9,
            padding: "2px 5px",
            cursor: "pointer",
            flexShrink: 0,
            letterSpacing: "0.06em",
          }}
        >
          {spaceMode === "index" ? "T" : "t"}
        </button>
      </div>
    </div>
  );
}

// ── Point set dropdowns ─────────────────────────────────────────────────────

const GROUP_COLUMNS = Math.max(...POINT_SET_GROUP_ROWS.map((row) => row.length));

type GroupButtonProps = {
  group: PointSetGroup;
  selectedCount: number;
  isOpen: boolean;
  onClick: () => void;
};

function GroupButton({ group, selectedCount, isOpen, onClick }: GroupButtonProps) {
  const total = CRITICAL_STRIP_GROUPS[group].length;
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      title={`${group}: ${String(selectedCount)} of ${String(total)} shown`}
      onClick={onClick}
      style={{
        minWidth: 0,
        display: "flex",
        alignItems: "center",
        gap: 3,
        padding: "3px 4px",
        border: `1px solid ${isOpen ? "var(--accent)" : "var(--border-hi)"}`,
        background: "var(--surface-2)",
        cursor: "pointer",
        fontSize: 10,
        fontFamily: "var(--font-mono)",
        color: "var(--text)",
        userSelect: "none",
      }}
    >
      <span
        style={{
          flex: "1 1 auto",
          minWidth: 0,
          textAlign: "left",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {group}
      </span>
      {selectedCount > 0 && (
        <span style={{ flexShrink: 0, color: "var(--accent)" }}>{selectedCount}</span>
      )}
      <span style={{ flexShrink: 0, color: "var(--text-dim)", fontSize: 8 }}>
        {isOpen ? "▲" : "▼"}
      </span>
    </button>
  );
}

type DropdownProps = {
  selectedSetIds: Set<string>;
  loadingIds: Set<string>;
  onToggleSet: (id: string) => void;
};

function PointSetGroupDropdowns({ selectedSetIds, loadingIds, onToggleSet }: DropdownProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [openGroup, setOpenGroup] = useState<PointSetGroup | null>(null);

  // Close on click outside the dropdown root.
  useEffect(() => {
    if (openGroup === null) return;
    const onDocPointerDown = (ev: MouseEvent): void => {
      const node = rootRef.current;
      if (node === null) return;
      const target = ev.target instanceof Node ? ev.target : null;
      if (target !== null && node.contains(target)) return;
      setOpenGroup(null);
    };
    document.addEventListener("mousedown", onDocPointerDown, true);
    return () => { document.removeEventListener("mousedown", onDocPointerDown, true); };
  }, [openGroup]);

  return (
    <div ref={rootRef} style={{ position: "relative", display: "flex", flexDirection: "column", gap: 3 }}>
      {POINT_SET_GROUP_ROWS.map((row) => (
        <div
          key={row.join(" ")}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${String(GROUP_COLUMNS)}, minmax(0, 1fr))`,
            gap: 3,
          }}
        >
          {row.map((group) => (
            <GroupButton
              key={group}
              group={group}
              selectedCount={CRITICAL_STRIP_GROUPS[group].filter((entry) => selectedSetIds.has(entry.id)).length}
              isOpen={openGroup === group}
              onClick={() => setOpenGroup((current) => (current === group ? null : group))}
            />
          ))}
        </div>
      ))}

      {openGroup !== null && (
      <div
        role="group"
        aria-label={openGroup}
        onMouseDownCapture={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "100%",
          zIndex: 100,
          background: "rgba(11, 13, 18, 0.55)",
          backdropFilter: "blur(3px)",
          border: "1px solid var(--border-hi)",
          maxHeight: "min(80vh, 760px)",
          overflowY: "auto",
        }}
      >
        {CRITICAL_STRIP_GROUPS[openGroup].map((entry) => {
          const isSelected = selectedSetIds.has(entry.id);
          const isLoading = loadingIds.has(entry.id);
          return (
            <label
              key={entry.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "4px 8px",
                cursor: "pointer",
                background: isSelected ? "rgba(102,217,255,0.06)" : "transparent",
                borderBottom: "1px solid var(--border)",
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                color: entry.color,
              }}
            >
              <input
                type="checkbox"
                checked={isSelected}
                disabled={isLoading}
                onChange={() => onToggleSet(entry.id)}
                style={{ accentColor: "var(--accent)", flexShrink: 0 }}
              />
              <span
                // The bump-top formula is the whole label. Let it break after the comma
                // when the dropdown is narrow, instead of ellipsizing the Z Z'' test.
                style={
                  entry.id === "00-z-prime-bump-tops"
                    ? { flex: "1 1 auto", minWidth: 0, whiteSpace: "normal" }
                    : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
                }
              >
                {labelParts(entry.label).map((part, i) =>
                  part.subscript ? <sub key={i}>{part.text}</sub> : part.text,
                )}
              </span>
              {isLoading && (
                <span style={{ marginLeft: "auto", color: "var(--text-dim)", flexShrink: 0 }}>…</span>
              )}
            </label>
          );
        })}
      </div>
      )}
    </div>
  );
}
