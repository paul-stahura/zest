import {
  computeDhatCurveDataset,
  DHAT_SIGMA_DEFAULT_MAX,
  DHAT_SIGMA_DEFAULT_MIN,
  DHAT_T_MAX,
  DHAT_T_MIN,
  type DhatCurveDataset,
  type DhatSeriesVisibility,
  type DhatWindowMode,
} from "@/features/dhat-vs-frac-t/dhatVsFracTMath";
import type {
  SceneController,
  SelectionState,
  ToolboxContext,
  ToolboxSection,
  VisualizationModel,
} from "@/shared/visualization/contracts";

export type DhatVsFracTState = {
  sigma: number;
  sigmaMin: number;
  sigmaMax: number;
  sigmaStep: number;
  unitT: number;
  windowMode: DhatWindowMode;
  visible: DhatSeriesVisibility;
};

class NoopSvgSceneController implements SceneController {
  public mount(_canvas: HTMLCanvasElement): void {
    // 2D interactive SVG chart renders directly inside DhatVsFracTViewport.
  }

  public resize(_width: number, _height: number, _dpr: number): void {
    // ResizeObserver inside DhatVsFracTViewport manages SVG layout dimensions.
  }

  public frame(_time: number): void {
    // Event-driven React/SVG chart requires no animation-loop polling.
  }

  public dispose(): void {
    // Nothing to release.
  }
}

const WINDOW_OPTIONS: readonly { mode: DhatWindowMode; label: string }[] = [
  { mode: "full", label: "Full [0, 1]" },
  { mode: "q1", label: "Pole near 1/4" },
  { mode: "q3", label: "Pole near 3/4" },
];

function isWindowMode(value: unknown): value is DhatWindowMode {
  return value === "full" || value === "q1" || value === "q3";
}

function clampUnitT(value: number): number {
  if (!Number.isFinite(value)) return 6;
  return Math.max(DHAT_T_MIN, Math.min(DHAT_T_MAX, Math.round(value)));
}

function formatHeightRange(tLow: number, tHigh: number): string {
  const fmt = (v: number): string => Math.round(v).toLocaleString("en-US");
  return `${fmt(tLow)}–${fmt(tHigh)}`;
}

/**
 * State and toolbox integration for the "d^ vs {T}" interactive visualization tab.
 * Synchronizes the inline chart controls and Zest's right-hand toolbox dock.
 */
export class DhatVsFracTModel implements VisualizationModel {
  private readonly controller: SceneController = new NoopSvgSceneController();
  private readonly selection: SelectionState = { activePoint: null };
  private readonly listeners = new Set<() => void>();
  private toolboxRefresh: (() => void) | null = null;

  private sigma = -2;
  private sigmaMin = DHAT_SIGMA_DEFAULT_MIN;
  private sigmaMax = DHAT_SIGMA_DEFAULT_MAX;
  private sigmaStep = 0.05;
  private unitT = 6;
  private windowMode: DhatWindowMode = "full";
  private visible: DhatSeriesVisibility = {
    d1: true,
    d2: true,
    asymp: true,
    lim: true,
  };
  private cachedDataset: DhatCurveDataset | null = null;

  public initialize(): void {
    this.cachedDataset = computeDhatCurveDataset({
      m: this.unitT,
      sigma: this.sigma,
      windowMode: this.windowMode,
    });
  }

  public dispose(): void {
    this.listeners.clear();
    this.toolboxRefresh = null;
    this.controller.dispose();
  }

  public getSceneController(): SceneController {
    return this.controller;
  }

  public getSelectionState(): SelectionState {
    return this.selection;
  }

  /**
   * Subscribes a React view listener to model state mutations; returns an unsubscribe callback.
   */
  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): DhatVsFracTState {
    return {
      sigma: this.sigma,
      sigmaMin: this.sigmaMin,
      sigmaMax: this.sigmaMax,
      sigmaStep: this.sigmaStep,
      unitT: this.unitT,
      windowMode: this.windowMode,
      visible: { ...this.visible },
    };
  }

  public getDataset(): DhatCurveDataset {
    if (
      this.cachedDataset === null ||
      this.cachedDataset.m !== this.unitT ||
      this.cachedDataset.sigma !== this.sigma ||
      this.cachedDataset.windowMode !== this.windowMode
    ) {
      this.cachedDataset = computeDhatCurveDataset({
        m: this.unitT,
        sigma: this.sigma,
        windowMode: this.windowMode,
      });
    }
    return this.cachedDataset;
  }

  public setSigma(nextSigma: number): void {
    if (!Number.isFinite(nextSigma)) return;
    const clamped = Math.max(this.sigmaMin, Math.min(this.sigmaMax, nextSigma));
    if (clamped === this.sigma) return;
    this.sigma = clamped;
    this.cachedDataset = null;
    this.notifyAll();
  }

  public setSigmaRange(newMin: number, newMax: number): void {
    if (!Number.isFinite(newMin) || !Number.isFinite(newMax) || newMin >= newMax) return;
    this.sigmaMin = newMin;
    this.sigmaMax = newMax;
    if (this.sigma < newMin) {
      this.sigma = newMin;
      this.cachedDataset = null;
    } else if (this.sigma > newMax) {
      this.sigma = newMax;
      this.cachedDataset = null;
    }
    this.notifyAll();
  }

  public setSigmaStep(step: number): void {
    if (!Number.isFinite(step) || step <= 0) return;
    this.sigmaStep = step;
    this.notifyAll();
  }

  public setUnitT(nextT: number): void {
    const clamped = clampUnitT(nextT);
    if (clamped === this.unitT) return;
    this.unitT = clamped;
    this.cachedDataset = null;
    this.notifyAll();
  }

  public setWindowMode(mode: DhatWindowMode): void {
    if (mode === this.windowMode) return;
    this.windowMode = mode;
    this.cachedDataset = null;
    this.notifyAll();
  }

  public setSeriesVisible(key: keyof DhatSeriesVisibility, isVisible: boolean): void {
    if (this.visible[key] === isVisible) return;
    this.visible = { ...this.visible, [key]: isVisible };
    this.notifyAll();
  }

  public toggleSeries(key: keyof DhatSeriesVisibility): void {
    this.setSeriesVisible(key, !this.visible[key]);
  }

  public getSerializableState(): unknown {
    return {
      sigma: this.sigma,
      sigmaMin: this.sigmaMin,
      sigmaMax: this.sigmaMax,
      sigmaStep: this.sigmaStep,
      unitT: this.unitT,
      windowMode: this.windowMode,
      visible: { ...this.visible },
    };
  }

  public restoreSerializableState(value: unknown): void {
    if (typeof value !== "object" || value === null) return;
    if ("sigmaMin" in value && "sigmaMax" in value && typeof value.sigmaMin === "number" && typeof value.sigmaMax === "number") {
      if (Number.isFinite(value.sigmaMin) && Number.isFinite(value.sigmaMax) && value.sigmaMin < value.sigmaMax) {
        this.sigmaMin = value.sigmaMin;
        this.sigmaMax = value.sigmaMax;
      }
    }
    if ("sigmaStep" in value && typeof value.sigmaStep === "number" && Number.isFinite(value.sigmaStep) && value.sigmaStep > 0) {
      this.sigmaStep = value.sigmaStep;
    }
    if ("sigma" in value && typeof value.sigma === "number" && Number.isFinite(value.sigma)) {
      this.sigma = Math.max(this.sigmaMin, Math.min(this.sigmaMax, value.sigma));
    }
    if ("unitT" in value && typeof value.unitT === "number" && Number.isFinite(value.unitT)) {
      this.unitT = clampUnitT(value.unitT);
    }
    if ("windowMode" in value && isWindowMode(value.windowMode)) {
      this.windowMode = value.windowMode;
    }
    if ("visible" in value && typeof value.visible === "object" && value.visible !== null) {
      const vis = value.visible;
      this.visible = {
        d1: "d1" in vis && typeof vis.d1 === "boolean" ? vis.d1 : this.visible.d1,
        d2: "d2" in vis && typeof vis.d2 === "boolean" ? vis.d2 : this.visible.d2,
        asymp: "asymp" in vis && typeof vis.asymp === "boolean" ? vis.asymp : this.visible.asymp,
        lim: "lim" in vis && typeof vis.lim === "boolean" ? vis.lim : this.visible.lim,
      };
    }
    this.cachedDataset = null;
    this.notifyAll();
  }

  public getToolboxContributions(ctx: ToolboxContext): ToolboxSection[] {
    this.toolboxRefresh = ctx.requestToolboxRefresh;
    const dataset = this.getDataset();
    const isCriticalLine = Math.abs(this.sigma - 0.5) < 0.005;
    const winIndex = Math.max(
      0,
      WINDOW_OPTIONS.findIndex((o) => o.mode === this.windowMode),
    );

    return [
      {
        id: "dhat-controls",
        contributorId: "dhat-vs-frac-t:controls",
        title: "",
        bare: true,
        order: 1,
        controls: [
          {
            kind: "range-slider",
            id: "sigma",
            label: "σ",
            value: this.sigma,
            defaultValue: -2,
            min: this.sigmaMin,
            max: this.sigmaMax,
            step: this.sigmaStep,
            onChange: (v: number) => {
              this.setSigma(v);
            },
            onStepChange: (step: number) => {
              this.setSigmaStep(step);
            },
            onRangeChange: (newMin: number, newMax: number) => {
              this.setSigmaRange(newMin, newMax);
            },
          },
          {
            kind: "range-slider",
            id: "unit-T",
            label: "T",
            value: this.unitT,
            defaultValue: 6,
            min: DHAT_T_MIN,
            max: DHAT_T_MAX,
            step: 1,
            onChange: (v: number) => {
              this.setUnitT(v);
            },
          },
          {
            kind: "display",
            id: "height-range",
            label: "t = I(T) on [⌊T⌋, ⌊T⌋+1]",
            value: formatHeightRange(dataset.tLow, dataset.tHigh),
          },
          {
            kind: "select",
            id: "window-mode",
            label: "Window in x = {T}",
            value: WINDOW_OPTIONS[winIndex]?.mode ?? "full",
            options: WINDOW_OPTIONS.map((o) => ({ label: o.label, value: o.mode })),
            onChange: (v: string) => {
              if (isWindowMode(v)) {
                this.setWindowMode(v);
              }
            },
          },
        ],
      },
      {
        id: "dhat-series",
        contributorId: "dhat-vs-frac-t:series",
        title: "Series & Poles",
        order: 2,
        controls: [
          {
            kind: "toggle",
            id: "series-d1",
            label: "Exact d̂₁(T; σ)",
            labelColor: "#ff9238",
            value: this.visible.d1,
            onChange: (v: boolean) => {
              this.setSeriesVisible("d1", v);
            },
          },
          {
            kind: "toggle",
            id: "series-d2",
            label: "Exact d̂₂(T; σ)",
            labelColor: "#4da3ff",
            value: this.visible.d2,
            onChange: (v: boolean) => {
              this.setSeriesVisible("d2", v);
            },
          },
          {
            kind: "toggle",
            id: "series-asymp",
            label: "1st-order formula d(x) ∓ Δσ·d′/(4πb tan β_T)",
            labelColor: "#b58cff",
            value: this.visible.asymp,
            onChange: (v: boolean) => {
              this.setSeriesVisible("asymp", v);
            },
          },
          {
            kind: "toggle",
            id: "series-lim",
            label: "Limit profile d(x)",
            labelColor: "#38d989",
            value: this.visible.lim,
            onChange: (v: boolean) => {
              this.setSeriesVisible("lim", v);
            },
          },
          {
            kind: "display",
            id: "pole-1",
            label: "Pole near {T} = 1/4",
            value: isCriticalLine ? "cancels on σ = 1/2" : dataset.poles[0].toFixed(5),
          },
          {
            kind: "display",
            id: "pole-3",
            label: "Pole near {T} = 3/4",
            value: isCriticalLine ? "cancels on σ = 1/2" : dataset.poles[1].toFixed(5),
          },
          {
            kind: "display",
            id: "perturbation-ratio",
            label: "|σ − 1/2| / (⌊T⌋ + 1/2)",
            value: dataset.perturbationRatio.toFixed(4),
          },
          {
            kind: "action",
            id: "jump-critical-line",
            label: "Set σ = 0.5 (critical line)",
            run: () => {
              this.setSigma(0.5);
            },
          },
        ],
      },
    ];
  }

  private notifyAll(): void {
    for (const listener of this.listeners) {
      listener();
    }
    this.toolboxRefresh?.();
  }
}
