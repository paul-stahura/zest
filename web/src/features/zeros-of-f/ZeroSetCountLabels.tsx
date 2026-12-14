import { useEffect, useRef, useState } from "react";

import { backdropCss, inkCss } from "@/features/zeros-of-f/colorTheme";
import {
  ZERO_SET_COUNT_FONT_PX,
  placeZeroSetCounts,
  type CssPoint,
  type PlacedZeroSetCount,
  type ZeroSetCountScene,
} from "@/features/zeros-of-f/zeroSetCountPlacement";

// Inline styles rather than SVG fill / stroke attributes, which do not reliably resolve var().
const TEXT_FILL = inkCss(0.9);
const HALO_STROKE = backdropCss(0.85, "11, 13, 18");
const LEADER_STROKE = inkCss(0.55);

interface ZeroSetCountLabelsProps {
  getScene: () => ZeroSetCountScene;
}

interface Snapshot {
  width: number;
  height: number;
  labels: PlacedZeroSetCount[];
}

/** Changes exactly when a region moves, a set is ticked, a count changes, or the canvas resizes. */
function sceneKey(scene: ZeroSetCountScene): string {
  const parts: string[] = [String(scene.width), String(scene.height), scene.columnLeft.toFixed(1)];
  for (const target of scene.targets) {
    parts.push(
      target.id,
      String(target.count),
      target.shown ? "1" : "0",
      target.column ?? "",
      target.slot === null
        ? ""
        : `${target.slot.stack.id}:${target.slot.stack.side}:${String(target.slot.row)}:${String(target.slot.column)}`,
    );
    for (const corner of target.corners) parts.push(corner.x.toFixed(1), corner.y.toFixed(1));
  }
  return parts.join("|");
}

function polylinePoints(points: readonly CssPoint[]): string {
  return points.map((point) => `${String(point.x)},${String(point.y)}`).join(" ");
}

/**
 * Each Zero-sets region's zero count over the canvas, with a leader line for
 * every count placed outside its region. Polls the model every frame like
 * the axes overlay and re-places the labels only when the scene changed.
 */
export function ZeroSetCountLabels({ getScene }: ZeroSetCountLabelsProps) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const lastKeyRef = useRef<string>("");

  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const scene = getScene();
      const key = sceneKey(scene);
      if (key !== lastKeyRef.current) {
        lastKeyRef.current = key;
        setSnap({ width: scene.width, height: scene.height, labels: placeZeroSetCounts(scene) });
      }
      raf = window.requestAnimationFrame(tick);
    };
    tick();
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [getScene]);

  if (snap === null || snap.labels.length === 0) return null;

  return (
    <svg
      width={snap.width}
      height={snap.height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}
    >
      {snap.labels.map((label) => (
        <g key={label.id}>
          {label.leader === null || label.leader[0] === undefined ? null : (
            <>
              <polyline
                points={polylinePoints(label.leader)}
                style={{ fill: "none", stroke: LEADER_STROKE }}
                strokeWidth={1}
              />
              <circle cx={label.leader[0].x} cy={label.leader[0].y} r={1.5} style={{ fill: LEADER_STROKE }} />
            </>
          )}
          <text
            x={label.align === "right" ? label.x + label.width / 2 : label.x}
            y={label.y}
            textAnchor={label.align === "right" ? "end" : "middle"}
            dominantBaseline="central"
            style={{
              fill: TEXT_FILL,
              stroke: HALO_STROKE,
              strokeWidth: 3,
              strokeLinejoin: "round",
              paintOrder: "stroke",
              fontFamily: "var(--font-mono)",
              fontSize: ZERO_SET_COUNT_FONT_PX,
            }}
          >
            {label.text}
          </text>
        </g>
      ))}
    </svg>
  );
}
