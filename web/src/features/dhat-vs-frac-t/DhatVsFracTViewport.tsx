import { useEffect, useMemo, useRef, useState } from "react";
import type React from "react";

import { useVisualizationRuntime } from "@/app/visualization/VisualizationRuntimeContext";
import {
  DHAT_PINCH_POINTS,
  DHAT_T_MAX,
  DHAT_T_MIN,
  evalAsymptoticDhatPair,
  evalExactDhatPair,
  limitProfileD,
  splitSafeDhatSegments,
  type DhatSeriesVisibility,
  type DhatWindowMode,
} from "@/features/dhat-vs-frac-t/dhatVsFracTMath";
import { DhatVsFracTModel, type DhatVsFracTState } from "@/features/dhat-vs-frac-t/dhatVsFracTModel";
import { indexToImag } from "@/shared/math/zetaEms";

type HoverReadout = {
  x: number;
  T: number;
  t: number;
  cx: number;
  pointerY: number;
  d1: number;
  d2: number;
  a1: number;
  a2: number;
  lim: number;
};

const COLOR_D1 = "#ff9238";
const COLOR_D2 = "#4da3ff";
const COLOR_ASYMP = "#b58cff";
const COLOR_LIM = "#38d989";

function buildPolylinePath(
  points: readonly (readonly [number, number])[],
  xToPx: (x: number) => number,
  yToPx: (y: number) => number,
): string {
  let d = "";
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (pt === undefined) continue;
    const px = xToPx(pt[0]);
    const py = yToPx(pt[1]);
    d += `${i === 0 ? "M" : "L"}${px.toFixed(2)},${py.toFixed(2)}`;
  }
  return d;
}

function computeNiceTicks(min: number, max: number, targetCount: number): number[] {
  const span = max - min;
  if (!(span > 0) || targetCount <= 1) return [min];
  const rawStep = span / targetCount;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const mult = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;
  const step = mult * mag;
  const first = Math.ceil((min - 1e-12) / step) * step;
  const ticks: number[] = [];
  for (let v = first; v <= max + 1e-12 && ticks.length < 32; v += step) {
    const cleaned = Math.abs(v) < 1e-12 ? 0 : v;
    ticks.push(cleaned);
  }
  return ticks;
}

function formatHeightShort(v: number): string {
  return Math.round(v).toLocaleString("en-US");
}

/**
 * Interactive SVG viewport for the "d^ vs {T}" tab: compares exact fractional summand
 * weights d̂₁(T; σ) and d̂₂(T; σ) across x = {T} ∈ [0, 1] against the closed-form
 * first-order off-line pole approximation and universal limit profile d(x), with T up to 200.
 */
export function DhatVsFracTViewport() {
  const { model } = useVisualizationRuntime();
  if (!(model instanceof DhatVsFracTModel)) {
    return null;
  }
  return <DhatVsFracTChartView model={model} />;
}

function DhatVsFracTChartView(props: { model: DhatVsFracTModel }) {
  const { model } = props;
  const [state, setState] = useState<DhatVsFracTState>(() => model.getState());
  const [hover, setHover] = useState<HoverReadout | null>(null);
  const plotWrapRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>({ width: 880, height: 520 });

  useEffect(() => {
    setState(model.getState());
    return model.subscribe(() => {
      setState(model.getState());
    });
  }, [model]);

  useEffect(() => {
    const el = plotWrapRef.current;
    if (el === null) return;
    const updateSize = (): void => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 20 && rect.height > 20) {
        setSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(() => {
      updateSize();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
    };
  }, []);

  const dataset = useMemo(
    () => model.getDataset(),
    [model, state.unitT, state.sigma, state.windowMode],
  );

  const narrow = size.width < 520;
  const padLeft = 58;
  const padRight = 22;
  const padTop = 18;
  const padBottom = 44;
  const x0Px = padLeft;
  const x1Px = Math.max(padLeft + 40, size.width - padRight);
  const y0Px = padTop;
  const y1Px = Math.max(padTop + 40, size.height - padBottom);
  const plotWidth = x1Px - x0Px;
  const plotHeight = y1Px - y0Px;

  const [xMin, xMax] = dataset.xDom;
  const [yMin, yMax] = dataset.yDom;
  const xSpan = Math.max(1e-9, xMax - xMin);
  const ySpan = Math.max(1e-9, yMax - yMin);

  const xToPx = (x: number): number => x0Px + ((x - xMin) / xSpan) * plotWidth;
  const yToPx = (y: number): number => y1Px - ((y - yMin) / ySpan) * plotHeight;
  const pxToX = (px: number): number => xMin + ((px - x0Px) / plotWidth) * xSpan;

  const xTicks = useMemo(() => {
    if (state.windowMode === "full") {
      return narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
    }
    return computeNiceTicks(xMin, xMax, narrow ? 4 : 6);
  }, [state.windowMode, narrow, xMin, xMax]);

  const yTicks = useMemo(() => computeNiceTicks(yMin, yMax, 6), [yMin, yMax]);

  const paths = useMemo(() => {
    const toPaths = (pick: (r: (typeof dataset.rows)[number]) => number): string[] =>
      splitSafeDhatSegments(dataset.rows, dataset.poles, dataset.yDom, pick).map((seg) =>
        buildPolylinePath(seg, xToPx, yToPx),
      );
    return {
      lim: state.visible.lim ? toPaths((r) => r.lim) : [],
      a1: state.visible.asymp ? toPaths((r) => r.a1) : [],
      a2: state.visible.asymp ? toPaths((r) => r.a2) : [],
      d2: state.visible.d2 ? toPaths((r) => r.d2) : [],
      d1: state.visible.d1 ? toPaths((r) => r.d1) : [],
    };
  }, [dataset, state.visible, plotWidth, plotHeight]);

  const isCriticalLine = Math.abs(state.sigma - 0.5) < 0.005;
  const subtitle = isCriticalLine
    ? `Critical line σ = 0.50 on ${dataset.m} < T < ${dataset.m + 1} · poles cancel identically (d̂₁ = d̂₂ = θ)`
    : `Unit ${dataset.m} < T < ${dataset.m + 1} at σ = ${state.sigma.toFixed(2)} (|σ − 1/2|/(T + 1/2) ≈ ${dataset.perturbationRatio.toFixed(3)}) · poles at x ≈ ${dataset.poles[0].toFixed(4)}, ${dataset.poles[1].toFixed(4)}`;

  const handlePointerMove = (e: React.PointerEvent<SVGRectElement>): void => {
    const svgEl = e.currentTarget.ownerSVGElement;
    if (svgEl === null) return;
    const rect = svgEl.getBoundingClientRect();
    const rawX = e.clientX - rect.left;
    const rawY = e.clientY - rect.top;
    const cx = Math.max(x0Px, Math.min(x1Px, rawX));
    const xv = Math.max(0.0001, Math.min(0.9999, pxToX(cx)));
    const ex = evalExactDhatPair(dataset.m, xv, state.sigma);
    const asy = evalAsymptoticDhatPair(dataset.m, xv, state.sigma);
    const T = dataset.m + xv;
    setHover({
      x: xv,
      T,
      t: indexToImag(T, false),
      cx,
      pointerY: rawY,
      d1: ex.d1,
      d2: ex.d2,
      a1: asy.a1,
      a2: asy.a2,
      lim: asy.lim,
    });
  };

  const legendItems: readonly {
    key: keyof DhatSeriesVisibility;
    label: string;
    color: string;
    dashed?: string;
  }[] = [
    { key: "d1", label: "Exact d̂₁", color: COLOR_D1 },
    { key: "d2", label: "Exact d̂₂", color: COLOR_D2 },
    { key: "asymp", label: "1st-order formula d(x) ∓ Δσ·d′/(4πb tan β_T)", color: COLOR_ASYMP, dashed: "dashed" },
    { key: "lim", label: "Limit d(x)", color: COLOR_LIM, dashed: "dotted" },
  ];

  const windowModes: readonly { mode: DhatWindowMode; label: string }[] = [
    { mode: "full", label: "Full [0, 1]" },
    { mode: "q1", label: "Pole near 1/4" },
    { mode: "q3", label: "Pole near 3/4" },
  ];

  const tooltipWidth = 236;
  const tooltipLeft =
    hover === null
      ? 0
      : hover.cx + 16 + tooltipWidth > size.width
        ? Math.max(8, hover.cx - tooltipWidth - 16)
        : hover.cx + 16;
  const tooltipTop =
    hover === null ? 0 : Math.max(y0Px + 8, Math.min(y1Px - 118, hover.pointerY - 24));

  return (
    <div
      style={{
        height: "100%",
        width: "100%",
        minHeight: 0,
        display: "grid",
        gridTemplateRows: "auto auto 1fr",
        gap: "10px",
        padding: "14px 18px 14px 18px",
        boxSizing: "border-box",
        background: "var(--bg)",
        color: "var(--text)",
        overflow: "hidden",
      }}
    >
      {/* Top interactive controls bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(180px, 1fr) minmax(210px, 1.15fr) auto",
          gap: "16px",
          alignItems: "end",
          padding: "10px 14px",
          background: "var(--surface-1)",
          border: "1px solid var(--border)",
        }}
      >
        <label style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
            <span style={{ fontSize: "11px", color: "var(--text-dim)" }}>Real part σ</span>
            <output
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                color: "var(--accent)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {state.sigma.toFixed(2)}
            </output>
          </div>
          <input
            type="range"
            aria-label="Real part σ"
            min={state.sigmaMin}
            max={state.sigmaMax}
            step={state.sigmaStep}
            value={state.sigma}
            onChange={(e) => {
              const parsed = Number.parseFloat(e.target.value);
              if (Number.isFinite(parsed)) {
                model.setSigma(parsed);
              }
            }}
          />
        </label>

        <label style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
            <span style={{ fontSize: "11px", color: "var(--text-dim)" }}>Cutoff T (unit ⌊T⌋)</span>
            <output
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                color: "var(--accent)",
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
              }}
            >
              {`${state.unitT} (t ≈ ${formatHeightShort(dataset.tLow)}–${formatHeightShort(dataset.tHigh)})`}
            </output>
          </div>
          <input
            type="range"
            aria-label="Cutoff T"
            min={DHAT_T_MIN}
            max={DHAT_T_MAX}
            step={1}
            value={state.unitT}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              if (Number.isFinite(parsed)) {
                model.setUnitT(parsed);
              }
            }}
          />
        </label>

        <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
          <span style={{ fontSize: "11px", color: "var(--text-dim)" }}>Window in x = {"{T}"}</span>
          <div role="group" aria-label="Window in fractional index x" style={{ display: "flex", gap: "4px" }}>
            {windowModes.map((wm) => {
              const active = state.windowMode === wm.mode;
              return (
                <button
                  key={wm.mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    model.setWindowMode(wm.mode);
                  }}
                  style={{
                    appearance: "none",
                    border: `1px solid ${active ? "var(--accent)" : "var(--border-hi)"}`,
                    background: active ? "var(--accent-glow)" : "var(--surface-2)",
                    color: active ? "var(--accent)" : "var(--text)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "10px",
                    padding: "4px 8px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {wm.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chart title + interactive series legend */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px 16px",
          padding: "2px 2px",
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--text)", letterSpacing: "0.01em" }}>
            {`Fractional weights d̂₁(T; σ), d̂₂(T; σ) across ${state.sigmaMin} ≤ σ ≤ ${state.sigmaMax}`}
          </div>
          <div
            style={{
              marginTop: "2px",
              fontSize: "11px",
              fontFamily: "var(--font-mono)",
              color: "var(--text-dim)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {subtitle}
          </div>
        </div>

        <div role="group" aria-label="Toggle data series" style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {legendItems.map((item) => {
            const active = state.visible[item.key];
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  model.toggleSeries(item.key);
                }}
                style={{
                  appearance: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 8px",
                  border: `1px solid ${active ? "var(--border-hi)" : "var(--border)"}`,
                  background: active ? "var(--surface-1)" : "transparent",
                  color: active ? "var(--text)" : "var(--text-dim)",
                  opacity: active ? 1 : 0.5,
                  fontSize: "11px",
                  cursor: "pointer",
                }}
              >
                <span
                  style={{
                    width: "14px",
                    height: "0px",
                    borderTop: `2.5px ${item.dashed ?? "solid"} ${item.color}`,
                    display: "inline-block",
                  }}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive SVG chart + hover tooltip */}
      <div
        ref={plotWrapRef}
        style={{
          position: "relative",
          minHeight: 0,
          minWidth: 0,
          width: "100%",
          height: "100%",
          background: "var(--surface-1)",
          border: "1px solid var(--border)",
          overflow: "hidden",
        }}
      >
        <svg
          width={size.width}
          height={size.height}
          role="img"
          aria-label="Plot of exact fractional weights d-hat 1 and d-hat 2 versus x = {T}, overlaid with the first-order off-line pole formula and the limit profile d(x)"
          style={{ display: "block", width: "100%", height: "100%", userSelect: "none" }}
        >
          <defs>
            <clipPath id="dhat-vs-frac-t-clip">
              <rect x={x0Px} y={y0Px} width={plotWidth} height={plotHeight} />
            </clipPath>
          </defs>

          {/* Gridlines */}
          {xTicks.map((xv) => {
            const px = xToPx(xv);
            return (
              <line
                key={`xg-${xv}`}
                x1={px}
                x2={px}
                y1={y0Px}
                y2={y1Px}
                stroke="var(--border)"
                strokeWidth={1}
              />
            );
          })}
          {yTicks.map((yv) => {
            const py = yToPx(yv);
            return (
              <line
                key={`yg-${yv}`}
                x1={x0Px}
                x2={x1Px}
                y1={py}
                y2={py}
                stroke="var(--border)"
                strokeWidth={1}
              />
            );
          })}

          <g clipPath="url(#dhat-vs-frac-t-clip)">
            {/* Horizontal reference guides at y = 0, 0.5, 1 */}
            {[0, 0.5, 1].map((refY) =>
              refY >= yMin && refY <= yMax ? (
                <line
                  key={`refy-${refY}`}
                  x1={x0Px}
                  x2={x1Px}
                  y1={yToPx(refY)}
                  y2={yToPx(refY)}
                  stroke="var(--border-hi)"
                  strokeDasharray="4,4"
                  strokeWidth={1}
                />
              ) : null,
            )}

            {/* Vertical pole asymptote guides when σ ≠ 1/2 */}
            {!isCriticalLine &&
              dataset.poles.map((pxVal, idx) =>
                pxVal >= xMin && pxVal <= xMax ? (
                  <line
                    key={`pole-${idx}`}
                    x1={xToPx(pxVal)}
                    x2={xToPx(pxVal)}
                    y1={y0Px}
                    y2={y1Px}
                    stroke="rgba(181, 140, 255, 0.36)"
                    strokeDasharray="5,4"
                    strokeWidth={1.15}
                  />
                ) : null,
              )}

            {/* Limit d(x) */}
            {paths.lim.map((d, idx) => (
              <path
                key={`lim-${idx}`}
                d={d}
                fill="none"
                stroke={COLOR_LIM}
                strokeWidth={1.8}
                strokeDasharray="3,3"
              />
            ))}

            {/* 1st-order pole approximation branches */}
            {paths.a1.map((d, idx) => (
              <path
                key={`a1-${idx}`}
                d={d}
                fill="none"
                stroke={COLOR_ASYMP}
                strokeWidth={1.65}
                strokeDasharray="6,3"
              />
            ))}
            {paths.a2.map((d, idx) => (
              <path
                key={`a2-${idx}`}
                d={d}
                fill="none"
                stroke={COLOR_ASYMP}
                strokeOpacity={0.78}
                strokeWidth={1.65}
                strokeDasharray="6,3"
              />
            ))}

            {/* Exact d̂₂ and d̂₁ */}
            {paths.d2.map((d, idx) => (
              <path key={`d2-${idx}`} d={d} fill="none" stroke={COLOR_D2} strokeWidth={2.15} />
            ))}
            {paths.d1.map((d, idx) => (
              <path key={`d1-${idx}`} d={d} fill="none" stroke={COLOR_D1} strokeWidth={2.15} />
            ))}

            {/* Universal pinch-point markers on Full [0, 1] */}
            {state.windowMode === "full" &&
              !narrow &&
              DHAT_PINCH_POINTS.map((pxVal, idx) => {
                const pyVal = limitProfileD(pxVal);
                return (
                  <circle
                    key={`pinch-dot-${idx}`}
                    cx={xToPx(pxVal)}
                    cy={yToPx(pyVal)}
                    r={4}
                    fill={COLOR_LIM}
                    stroke="var(--bg)"
                    strokeWidth={1.2}
                    pointerEvents="none"
                  />
                );
              })}
          </g>

          {/* Pinch-point text annotations */}
          {state.windowMode === "full" &&
            !narrow &&
            DHAT_PINCH_POINTS.map((pxVal, idx) => {
              const pyVal = limitProfileD(pxVal);
              const dy = idx === 0 ? 16 : -10;
              return (
                <text
                  key={`pinch-lbl-${idx}`}
                  x={xToPx(pxVal)}
                  y={yToPx(pyVal) + dy}
                  textAnchor="middle"
                  fill="var(--text-dim)"
                  fontSize={10.5}
                  fontFamily="var(--font-mono)"
                  pointerEvents="none"
                >
                  pinch (d′ = 0)
                </text>
              );
            })}

          {/* Plot frame border */}
          <rect
            x={x0Px}
            y={y0Px}
            width={plotWidth}
            height={plotHeight}
            fill="none"
            stroke="var(--border-hi)"
            strokeWidth={1}
          />

          {/* X-axis tick labels & caption */}
          {xTicks.map((xv) => {
            const px = xToPx(xv);
            const label =
              state.windowMode === "full"
                ? xv.toFixed(2).replace(/\.00$/, "")
                : xv.toFixed(3);
            return (
              <g key={`xt-${xv}`} transform={`translate(${px}, ${y1Px})`}>
                <line y2={5} stroke="var(--border-hi)" />
                <text
                  y={17}
                  textAnchor="middle"
                  fill="var(--text-dim)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {label}
                </text>
              </g>
            );
          })}
          <text
            x={x0Px + 0.5 * plotWidth}
            y={size.height - 8}
            textAnchor="middle"
            fill="var(--text)"
            fontSize={11.5}
          >
            {"fractional index x = {T}"}
          </text>

          {/* Y-axis tick labels & caption */}
          {yTicks.map((yv) => {
            const py = yToPx(yv);
            return (
              <g key={`yt-${yv}`} transform={`translate(${x0Px}, ${py})`}>
                <line x2={-5} stroke="var(--border-hi)" />
                <text
                  x={-9}
                  dy="0.34em"
                  textAnchor="end"
                  fill="var(--text-dim)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {yv.toFixed(2)}
                </text>
              </g>
            );
          })}
          <text
            transform={`translate(15, ${y0Px + 0.5 * plotHeight}) rotate(-90)`}
            textAnchor="middle"
            fill="var(--text)"
            fontSize={11.5}
          >
            normalized weight d̂
          </text>

          {/* Crosshair hover guide + on-curve markers */}
          {hover !== null && (
            <g pointerEvents="none">
              <line
                x1={hover.cx}
                x2={hover.cx}
                y1={y0Px}
                y2={y1Px}
                stroke="var(--accent)"
                strokeOpacity={0.5}
                strokeDasharray="3,3"
              />
              {state.visible.lim &&
                Number.isFinite(hover.lim) &&
                hover.lim >= yMin &&
                hover.lim <= yMax && (
                  <circle cx={hover.cx} cy={yToPx(hover.lim)} r={4} fill={COLOR_LIM} />
                )}
              {state.visible.d2 &&
                Number.isFinite(hover.d2) &&
                hover.d2 >= yMin &&
                hover.d2 <= yMax && (
                  <circle cx={hover.cx} cy={yToPx(hover.d2)} r={4.5} fill={COLOR_D2} />
                )}
              {state.visible.d1 &&
                Number.isFinite(hover.d1) &&
                hover.d1 >= yMin &&
                hover.d1 <= yMax && (
                  <circle cx={hover.cx} cy={yToPx(hover.d1)} r={4.5} fill={COLOR_D1} />
                )}
            </g>
          )}

          {/* Pointer capture overlay */}
          <rect
            x={x0Px}
            y={y0Px}
            width={plotWidth}
            height={plotHeight}
            fill="transparent"
            style={{ cursor: "crosshair" }}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => {
              setHover(null);
            }}
          />
        </svg>

        {/* Floating crosshair readout tooltip */}
        {hover !== null && (
          <div
            style={{
              position: "absolute",
              left: `${Math.round(tooltipLeft)}px`,
              top: `${Math.round(tooltipTop)}px`,
              width: `${tooltipWidth}px`,
              pointerEvents: "none",
              padding: "8px 10px",
              background: "rgba(11, 14, 24, 0.94)",
              border: "1px solid var(--border-hi)",
              boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
              fontFamily: "var(--font-mono)",
              fontSize: "11px",
              color: "#e6edf8",
              display: "grid",
              gap: "4px",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            <div style={{ color: "var(--accent)", borderBottom: "1px solid var(--border)", paddingBottom: "3px" }}>
              {`x = ${hover.x.toFixed(4)}  (T = ${hover.T.toFixed(4)})`}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", color: "rgba(230,237,248,0.68)", fontSize: "10px" }}>
              <span>t = I(T)</span>
              <span>{hover.t.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            {state.visible.d1 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: COLOR_D1 }}>Exact d̂₁</span>
                <span>{Number.isFinite(hover.d1) ? hover.d1.toFixed(4) : "pole"}</span>
              </div>
            )}
            {state.visible.d2 && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: COLOR_D2 }}>Exact d̂₂</span>
                <span>{Number.isFinite(hover.d2) ? hover.d2.toFixed(4) : "pole"}</span>
              </div>
            )}
            {state.visible.asymp && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: "6px" }}>
                <span style={{ color: COLOR_ASYMP }}>1st-order</span>
                <span>
                  {Number.isFinite(hover.a1) && Number.isFinite(hover.a2)
                    ? `${hover.a1.toFixed(4)}, ${hover.a2.toFixed(4)}`
                    : "pole"}
                </span>
              </div>
            )}
            {state.visible.lim && (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: COLOR_LIM }}>Limit d(x)</span>
                <span>{hover.lim.toFixed(4)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
