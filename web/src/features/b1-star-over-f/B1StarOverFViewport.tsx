import React, { useEffect, useMemo, useRef, useState } from "react";

import { useVisualizationRuntime } from "@/app/visualization/VisualizationRuntimeContext";
import {
  projectAndCullZeroLabels,
  type ScreenProjectedLabel,
  type ZeroMarkerKind,
} from "@/features/b1-star-over-f/b1StarOverFMath";
import {
  B1StarOverFModel,
  type B1StarOverFViewSnapshot,
} from "@/features/b1-star-over-f/b1StarOverFModel";
import { ViewportCanvas } from "@/shared/rendering/ViewportCanvas";

interface CameraProjectionState {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

const LABEL_COLORS: Record<
  ZeroMarkerKind,
  { fg: string; bg: string; border: string }
> = {
  progradeZeta: {
    fg: "#e2e8f0",
    bg: "rgba(15, 23, 42, 0.82)",
    border: "rgba(148, 163, 184, 0.45)",
  },
  retrogradeZeta: {
    fg: "#fbbf24",
    bg: "rgba(43, 21, 4, 0.88)",
    border: "rgba(245, 158, 11, 0.75)",
  },
  leftF: {
    fg: "#7dd3fc",
    bg: "rgba(8, 47, 73, 0.86)",
    border: "rgba(56, 189, 248, 0.65)",
  },
  rightF: {
    fg: "#86efac",
    bg: "rgba(5, 46, 22, 0.86)",
    border: "rgba(74, 222, 128, 0.65)",
  },
};

/**
 * Interactive Argand-plane viewport for `Q(σ, T) = B₁*(σ + it) / f(σ + it)`,
 * pairing the WebGL trajectory/marker canvas with 60fps screen-projected
 * zero numbering (Appendix C.4, Figure 12).
 */
export function B1StarOverFViewport(): React.ReactElement | null {
  const { model } = useVisualizationRuntime();
  if (!(model instanceof B1StarOverFModel)) return null;
  return <B1StarOverFViewportInner model={model} />;
}

function B1StarOverFViewportInner(props: {
  model: B1StarOverFModel;
}): React.ReactElement {
  const { model } = props;
  const [snapshot, setSnapshot] = useState<B1StarOverFViewSnapshot>(() =>
    model.getSnapshot(),
  );
  const [camState, setCamState] = useState<CameraProjectionState>(() =>
    readCameraProjectionState(model),
  );
  const prevCamRef = useRef<CameraProjectionState>(camState);

  useEffect(() => {
    setSnapshot(model.getSnapshot());
    const initialCam = readCameraProjectionState(model);
    prevCamRef.current = initialCam;
    setCamState(initialCam);

    const unsubModel = model.subscribe(() => {
      setSnapshot(model.getSnapshot());
    });

    const controller = model.getSceneController();
    const unsubFrame = controller.addFrameListener(() => {
      const next = readCameraProjectionState(model);
      const prev = prevCamRef.current;
      if (
        next.left !== prev.left ||
        next.right !== prev.right ||
        next.top !== prev.top ||
        next.bottom !== prev.bottom ||
        next.width !== prev.width ||
        next.height !== prev.height
      ) {
        prevCamRef.current = next;
        setCamState(next);
      }
    });

    return () => {
      unsubModel();
      unsubFrame();
    };
  }, [model]);

  const projectedLabels = useMemo<ScreenProjectedLabel[]>(() => {
    return projectAndCullZeroLabels(
      snapshot.markers,
      {
        left: camState.left,
        right: camState.right,
        top: camState.top,
        bottom: camState.bottom,
      },
      {
        width: camState.width,
        height: camState.height,
      },
    );
  }, [snapshot.markers, camState]);

  const anchorLabels = useMemo(() => {
    return projectReferenceAnchors(camState);
  }, [camState]);

  const counts = useMemo(() => {
    let prograde = 0;
    let retrograde = 0;
    let leftF = 0;
    let rightF = 0;
    for (const m of snapshot.markers) {
      if (m.kind === "progradeZeta") prograde += 1;
      else if (m.kind === "retrogradeZeta") retrograde += 1;
      else if (m.kind === "leftF") leftF += 1;
      else rightF += 1;
    }
    return { prograde, retrograde, leftF, rightF };
  }, [snapshot.markers]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      <ViewportCanvas controller={model.getSceneController()} />

      {/* Reference coordinate tags at (0,0) and (+1,0) */}
      {anchorLabels.map((anchor) => (
        <div
          key={anchor.key}
          style={{
            position: "absolute",
            left: anchor.x + anchor.dx,
            top: anchor.y + anchor.dy,
            pointerEvents: "none",
            fontFamily: "var(--font-mono, ui-monospace, Menlo, monospace)",
            fontSize: 10,
            color: anchor.color,
            textShadow: "0 1px 3px rgba(0, 0, 0, 0.95)",
            whiteSpace: "nowrap",
            userSelect: "none",
          }}
        >
          {anchor.text}
        </div>
      ))}

      {/* Numbered zero markers in the Argand plane */}
      {projectedLabels.map((pl) => {
        const palette = LABEL_COLORS[pl.kind];
        return (
          <div
            key={pl.key}
            style={{
              position: "absolute",
              left: pl.left,
              top: pl.top,
              pointerEvents: "none",
              fontFamily: "var(--font-mono, ui-monospace, Menlo, monospace)",
              fontSize: pl.kind === "retrogradeZeta" ? 11 : 10,
              fontWeight: pl.kind === "retrogradeZeta" ? 700 : 600,
              lineHeight: 1.15,
              padding: "1px 4px",
              borderRadius: 3,
              color: palette.fg,
              background: palette.bg,
              border: `1px solid ${palette.border}`,
              whiteSpace: "nowrap",
              userSelect: "none",
            }}
          >
            {pl.label}
          </div>
        );
      })}

      {/* Top-left Argand HUD */}
      <div
        style={{
          position: "absolute",
          top: 10,
          left: 12,
          pointerEvents: "none",
          fontFamily: "var(--font-mono, ui-monospace, Menlo, monospace)",
          fontSize: 12,
          lineHeight: 1.45,
          color: "#dbe4f0",
          background: "rgba(11, 14, 20, 0.82)",
          border: "1px solid rgba(100, 116, 139, 0.35)",
          padding: "7px 11px",
          borderRadius: 5,
          userSelect: "none",
        }}
      >
        <div style={{ fontWeight: 600, color: "#93c5fd" }}>
          B₁*(s) / f(s) = {snapshot.readout}
        </div>
        <div style={{ color: "#94a3b8", fontSize: 11 }}>
          σ = {snapshot.sigma.toFixed(4)} ·{" "}
          {snapshot.pathSpan > 0
            ? `T = ${snapshot.index.toFixed(4)} ± ${snapshot.pathSpan.toFixed(3)} ([${snapshot.windowLo.toFixed(4)}, ${snapshot.windowHi.toFixed(4)}])`
            : `T = ${snapshot.index.toFixed(4)} (no path)`}{" "}
          · t = {snapshot.imag.toFixed(2)}
        </div>
        {snapshot.pathSpan > 0 && snapshot.catalogLoaded && (
          <div
            style={{
              display: "flex",
              gap: 10,
              marginTop: 3,
              fontSize: 10.5,
              flexWrap: "wrap",
            }}
          >
            <span style={{ color: "#e2e8f0" }}>◆ prograde ζ: {counts.prograde}</span>
            <span style={{ color: "#fbbf24" }}>◆ retrograde ζ: {counts.retrograde}</span>
            <span style={{ color: "#7dd3fc" }}>▲ left f: {counts.leftF}</span>
            <span style={{ color: "#86efac" }}>● right f: {counts.rightF}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function readCameraProjectionState(model: B1StarOverFModel): CameraProjectionState {
  const ctrl = model.getSceneController();
  const bounds = ctrl.getCameraBounds();
  const size = ctrl.getCanvasSize();
  return {
    left: bounds.left,
    right: bounds.right,
    top: bounds.top,
    bottom: bounds.bottom,
    width: size.width,
    height: size.height,
  };
}

function projectReferenceAnchors(cam: CameraProjectionState): Array<{
  key: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  text: string;
  color: string;
}> {
  if (cam.width <= 0 || cam.height <= 0) return [];
  const spanX = cam.right - cam.left;
  const spanY = cam.top - cam.bottom;
  if (spanX <= 0 || spanY <= 0) return [];

  const anchors = [
    {
      key: "origin",
      wx: 0,
      wy: 0,
      dx: 6,
      dy: 6,
      text: "(0, 0)",
      color: "rgba(248, 250, 252, 0.72)",
    },
    {
      key: "plus-one",
      wx: 1,
      wy: 0,
      dx: 6,
      dy: 6,
      text: "(+1, 0)",
      color: "rgba(148, 163, 184, 0.72)",
    },
  ];

  const out: Array<{
    key: string;
    x: number;
    y: number;
    dx: number;
    dy: number;
    text: string;
    color: string;
  }> = [];
  for (const a of anchors) {
    const sx = ((a.wx - cam.left) / spanX) * cam.width;
    const sy = ((cam.top - a.wy) / spanY) * cam.height;
    if (sx >= 16 && sx <= cam.width - 52 && sy >= 16 && sy <= cam.height - 22) {
      out.push({
        key: a.key,
        x: sx,
        y: sy,
        dx: a.dx,
        dy: a.dy,
        text: a.text,
        color: a.color,
      });
    }
  }
  return out;
}
