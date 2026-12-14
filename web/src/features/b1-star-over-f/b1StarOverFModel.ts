import { createElement } from "react";
import * as THREE from "three";

import {
  B1_STAR_OVER_F_INDEX_MAX,
  DEFAULT_B1_STAR_OVER_F_INDEX,
  DEFAULT_B1_STAR_OVER_F_PATH_SPAN,
  DEFAULT_B1_STAR_OVER_F_SIGMA,
  buildB1StarOverFPathIndices,
  collectWindowZeroMarkers,
  computeB1StarOverFWindow,
  evalB1StarOverFAtIndex,
  formatB1StarOverFSample,
  lowerBoundFloat64,
  sampleSmoothB1StarOverFPath,
  splitB1StarOverFPath,
  type B1StarOverFSample,
  type LoadedZeroCatalog,
  type PlanePoint,
  type ZeroArgandMarker,
  type ZeroMarkerKind,
  type ZeroVisibilityFlags,
} from "@/features/b1-star-over-f/b1StarOverFMath";
import { loadB1StarOverFZeroCatalog } from "@/features/b1-star-over-f/b1StarOverFZeroCatalog";
import {
  AnimationModeAndHoldRow,
  AnimationSpeedRow,
} from "@/features/main-workspace/mainWorkspaceModel";
import {
  IndexTRow,
  IntegerPartTRow,
} from "@/features/main-workspace/spiralWorkspaceLayer";
import { imagToIndex, indexToImag } from "@/shared/math/zetaEms";
import { OrthographicPanZoomSceneController } from "@/shared/rendering/orthographicPanZoomSceneController";
import {
  ValidationError,
  boolean,
  number,
  optionalValue,
  validate,
  type Validator,
} from "@/shared/validation";
import type {
  SelectionState,
  ToolboxContext,
  ToolboxSection,
  VisualizationModel,
} from "@/shared/visualization/contracts";

const INDEX_MIN = 0.01;
const PATH_SPAN_MIN = 0;
const PATH_SPAN_MAX = 1;
const BASE_HALF_HEIGHT = 5;

const AXIS_COLOR = 0x384152;
const RE_ONE_GUIDE_COLOR = 0x475569;
const NEG_REAL_AXIS_COLOR = 0xef4444;
const ORIGIN_CROSS_COLOR = 0xf8fafc;
const PATH_COLOR = 0x60a5fa;
const CURRENT_POINT_FILL = 0x22d3ee;
const CURRENT_POINT_RING = 0x0f172a;

const PROGRADE_FILL = 0xf8fafc;
const PROGRADE_RING = 0x1e293b;
const RETROGRADE_FILL = 0xf59e0b;
const RETROGRADE_RING = 0x451a03;
const LEFT_F_FILL = 0x38bdf8;
const LEFT_F_RING = 0x082f49;
const RIGHT_F_FILL = 0x4ade80;
const RIGHT_F_RING = 0x052e16;

const ANIM_MODES = ["coarse", "fine", "fast"] as const;
type AnimMode = (typeof ANIM_MODES)[number];

export interface SerializableB1StarOverFState {
  index?: number;
  sigma?: number;
  sigmaMin?: number;
  sigmaMax?: number;
  sigmaStep?: number;
  animSpeed?: number;
  animMode?: AnimMode;
  animHold?: boolean;
  pathSpan?: number;
  pathSpanMin?: number;
  pathSpanMax?: number;
  pathSpanStep?: number;
  showProgradeZeta?: boolean;
  showRetrogradeZeta?: boolean;
  showLeftF?: boolean;
  showRightF?: boolean;
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}

const validAnimMode: Validator<AnimMode> = (data: unknown): AnimMode => {
  if (typeof data !== "string") {
    throw new ValidationError("Invalid animMode");
  }
  for (const mode of ANIM_MODES) {
    if (data === mode) {
      return mode;
    }
  }
  throw new ValidationError("Invalid animMode");
};

const optNum = optionalValue(number);
const optBool = optionalValue(boolean);
const optAnimMode = optionalValue(validAnimMode);

/**
 * Validator for persisted `B₁* / f` workspace state.
 *
 * @param data - Untrusted serialized payload
 * @returns Validated partial state object
 */
export const validB1StarOverFState: Validator<SerializableB1StarOverFState> = (
  data: unknown,
): SerializableB1StarOverFState => {
  if (!isRecord(data)) {
    throw new ValidationError("Expected B1StarOverF state object");
  }
  return {
    index: optNum(data.index),
    sigma: optNum(data.sigma),
    sigmaMin: optNum(data.sigmaMin),
    sigmaMax: optNum(data.sigmaMax),
    sigmaStep: optNum(data.sigmaStep),
    animSpeed: optNum(data.animSpeed),
    animMode: optAnimMode(data.animMode),
    animHold: optBool(data.animHold),
    pathSpan: optNum(data.pathSpan),
    pathSpanMin: optNum(data.pathSpanMin),
    pathSpanMax: optNum(data.pathSpanMax),
    pathSpanStep: optNum(data.pathSpanStep),
    showProgradeZeta: optBool(data.showProgradeZeta),
    showRetrogradeZeta: optBool(data.showRetrogradeZeta),
    showLeftF: optBool(data.showLeftF),
    showRightF: optBool(data.showRightF),
  };
};

/**
 * Immutable snapshot read by {@link B1StarOverFViewport} to render the top-left
 * HUD and screen-projected zero numbers over the WebGL Argand canvas.
 */
export interface B1StarOverFViewSnapshot {
  readonly index: number;
  readonly imag: number;
  readonly sigma: number;
  readonly pathSpan: number;
  readonly windowLo: number;
  readonly windowHi: number;
  readonly currentSample: B1StarOverFSample;
  readonly readout: string;
  readonly markers: readonly ZeroArgandMarker[];
  readonly catalogLoaded: boolean;
}

interface MarkerMeshEntry {
  group: THREE.Group;
  pixelSize: number;
}

/**
 * Model backing the `B₁* / f` Argand-plane visualization tab (interactive
 * counterpart of Appendix C.4 Figure 12, showing `Q(σ, T) = B₁*(σ + it) / f(σ + it)`
 * along `T ∈ [T₀, T₀ + ΔT]` with numbered prograde/retrograde ζ-zeros and
 * left/right Siegel `f(s)` zeros).
 */
export class B1StarOverFModel implements VisualizationModel {
  private readonly controller: OrthographicPanZoomSceneController;
  private readonly guidesGroup = new THREE.Group();
  private readonly pathGroup = new THREE.Group();
  private readonly markersGroup = new THREE.Group();
  private readonly originCrossGroup: THREE.Group;
  private readonly currentPointGroup: THREE.Group;
  private readonly negRealRayLine: THREE.Line;
  private readonly negRealRayMat: THREE.LineDashedMaterial;
  private readonly reOneGuideLine: THREE.Line;
  private readonly reOneGuideMat: THREE.LineDashedMaterial;

  private readonly unitCircleGeo = new THREE.CircleGeometry(1, 24);
  private readonly unitDiamondGeo: THREE.BufferGeometry;
  private readonly unitTriangleGeo: THREE.BufferGeometry;

  private readonly changeListeners = new Set<() => void>();
  private readonly markerEntries: MarkerMeshEntry[] = [];
  private unsubscribeFrame: (() => void) | null = null;
  private disposed = false;

  private index = DEFAULT_B1_STAR_OVER_F_INDEX;
  private sigma = DEFAULT_B1_STAR_OVER_F_SIGMA;
  private sigmaMin = 0;
  private sigmaMax = 1;
  private sigmaStep = 0.001;
  private animSpeed = 0;
  private animMode: AnimMode = "coarse";
  private animHold = false;
  private pathSpan = DEFAULT_B1_STAR_OVER_F_PATH_SPAN;
  private pathSpanMin = PATH_SPAN_MIN;
  private pathSpanMax = PATH_SPAN_MAX;
  private pathSpanStep = 0.001;

  private showProgradeZeta = true;
  private showRetrogradeZeta = true;
  private showLeftF = true;
  private showRightF = true;

  private catalog: LoadedZeroCatalog | null = null;
  private currentSample: B1StarOverFSample = {
    kind: "value",
    re: 1,
    im: 0,
    t: indexToImag(DEFAULT_B1_STAR_OVER_F_INDEX, false),
  };
  private latestPathSamples: Array<PlanePoint | null> = [];
  private activeMarkers: ZeroArgandMarker[] = [];

  public constructor() {
    this.controller = new OrthographicPanZoomSceneController();
    this.controller.setZoomOutFloor(0.002);
    this.controller.setZoomInCeiling(200000, 200000);
    this.controller.setPan(1.0, 0);
    this.controller.setZoom(1.2, 1.2);
    // Keep 1:1 Euclidean aspect ratio in the Argand plane so winding loops stay circular.
    this.controller.setAspectLockTargetZoomY(() => this.controller.getZoomX());

    this.unitDiamondGeo = createRegularPolygonGeometry(4, 0);
    this.unitTriangleGeo = createRegularPolygonGeometry(3, Math.PI / 2);

    this.negRealRayMat = new THREE.LineDashedMaterial({
      color: NEG_REAL_AXIS_COLOR,
      dashSize: 0.22,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.9,
    });
    this.negRealRayLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1e5, 0, 0.01),
        new THREE.Vector3(0, 0, 0.01),
      ]),
      this.negRealRayMat,
    );
    this.negRealRayLine.computeLineDistances();

    this.reOneGuideMat = new THREE.LineDashedMaterial({
      color: RE_ONE_GUIDE_COLOR,
      dashSize: 0.14,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.65,
    });
    this.reOneGuideLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(1, -1e5, 0.005),
        new THREE.Vector3(1, 1e5, 0.005),
      ]),
      this.reOneGuideMat,
    );
    this.reOneGuideLine.computeLineDistances();

    this.originCrossGroup = createOriginCrosshair();
    this.currentPointGroup = this.createLayeredBadgeMesh(
      this.unitCircleGeo,
      CURRENT_POINT_FILL,
      CURRENT_POINT_RING,
      0.08,
    );

    this.buildStaticGuides();
    this.controller
      .getFeatureRoot()
      .add(
        this.guidesGroup,
        this.pathGroup,
        this.markersGroup,
        this.originCrossGroup,
        this.currentPointGroup,
      );
  }

  /**
   * Initializes geometry, starts the frame listener for transport animation &
   * pixel-sized Argand markers, and triggers asynchronous zero-catalog loading.
   */
  public initialize(): void {
    this.rebuildSceneGeometry();
    this.unsubscribeFrame = this.controller.addFrameListener((_time, deltaMs) => {
      if (Math.abs(this.animSpeed) > 0.0001) {
        const speedPerFrame =
          ((this.animSpeed * this.animSpeed) * 0.001) / (this.index + 1);
        const step =
          speedPerFrame * Math.sign(this.animSpeed) * (deltaMs / 16.667);
        this.index = clamp(this.index + step, INDEX_MIN, B1_STAR_OVER_F_INDEX_MAX);
        this.rebuildSceneGeometry();
        this.notifyChanged();
      }
      this.syncPixelScaledOverlays();
    });
    void this.loadCatalogAsync();
  }

  /** Returns the scene controller rendered by `<ViewportCanvas />`. */
  public getSceneController(): OrthographicPanZoomSceneController {
    return this.controller;
  }

  /** Active point selection state (points current Argand quotient when finite). */
  public getSelectionState(): SelectionState {
    return {
      activePoint:
        this.currentSample.kind === "value"
          ? { x: this.currentSample.re, y: this.currentSample.im }
          : null,
    };
  }

  /** Subscribes to parameter, path, or zero-catalog changes. */
  public subscribe(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  /** Current snapshot for the React HUD and screen-space zero label overlay. */
  public getSnapshot(): B1StarOverFViewSnapshot {
    const { lo, hi } = computeB1StarOverFWindow(
      this.index,
      this.pathSpan,
      B1_STAR_OVER_F_INDEX_MAX,
      "both",
    );
    return {
      index: this.index,
      imag: indexToImag(this.index, false),
      sigma: this.sigma,
      pathSpan: this.pathSpan,
      windowLo: lo,
      windowHi: hi,
      currentSample: this.currentSample,
      readout: formatB1StarOverFSample(this.currentSample),
      markers: this.activeMarkers,
      catalogLoaded: this.catalog !== null,
    };
  }

  /** Returns the number of polyline segments currently drawn for the path. */
  public getRenderedPathSegmentCount(): number {
    return this.pathGroup.children.length;
  }

  /**
   * Injects a pre-loaded zero catalog directly (used by unit tests and offline
   * callers without waiting on `fetch`).
   */
  public setZeroCatalog(catalog: LoadedZeroCatalog): void {
    this.catalog = catalog;
    if (this.disposed) return;
    this.rebuildSceneGeometry();
    this.notifyChanged();
  }

  /** Updates spiral cutoff index `T` and rebuilds the path & zero markers. */
  public setIndex(nextIndex: number): void {
    if (!Number.isFinite(nextIndex)) return;
    this.index = clamp(nextIndex, INDEX_MIN, B1_STAR_OVER_F_INDEX_MAX);
    this.rebuildSceneGeometry();
    this.notifyChanged();
  }

  /** Updates real part `σ` and rebuilds the path & zero markers. */
  public setSigma(nextSigma: number): void {
    if (!Number.isFinite(nextSigma)) return;
    this.sigma = clamp(nextSigma, this.sigmaMin, this.sigmaMax);
    this.rebuildSceneGeometry();
    this.notifyChanged();
  }

  /** Updates forward path span `ΔT ∈ [0, 1]` (`0` draws no path; `1` draws `T → T + 1`). */
  public setPathSpan(nextSpan: number): void {
    if (!Number.isFinite(nextSpan)) return;
    this.pathSpan = clamp(nextSpan, PATH_SPAN_MIN, PATH_SPAN_MAX);
    this.rebuildSceneGeometry();
    this.notifyChanged();
  }

  /** Fits the orthographic camera around the currently drawn path and markers. */
  public fitViewToPath(): void {
    let minX = Math.min(
      0,
      1,
      this.currentSample.kind === "value" ? this.currentSample.re : 0,
    );
    let maxX = Math.max(
      0,
      1,
      this.currentSample.kind === "value" ? this.currentSample.re : 1,
    );
    let minY = Math.min(
      -0.5,
      this.currentSample.kind === "value" ? this.currentSample.im : 0,
    );
    let maxY = Math.max(
      0.5,
      this.currentSample.kind === "value" ? this.currentSample.im : 0,
    );

    for (const sample of this.latestPathSamples) {
      if (sample === null) continue;
      if (Math.hypot(sample.x, sample.y) > 250) continue;
      minX = Math.min(minX, sample.x);
      maxX = Math.max(maxX, sample.x);
      minY = Math.min(minY, sample.y);
      maxY = Math.max(maxY, sample.y);
    }
    for (const marker of this.activeMarkers) {
      if (Math.hypot(marker.re, marker.im) > 250) continue;
      minX = Math.min(minX, marker.re);
      maxX = Math.max(maxX, marker.re);
      minY = Math.min(minY, marker.im);
      maxY = Math.max(maxY, marker.im);
    }

    const { width, height } = this.controller.getCanvasSize();
    const aspect = Math.max(1, width) / Math.max(1, height);
    const spanX = Math.max(0.4, maxX - minX) * 1.18;
    const spanY = Math.max(0.4, maxY - minY) * 1.18;
    const zoomXFit = (2 * BASE_HALF_HEIGHT * aspect) / spanX;
    const zoomYFit = (2 * BASE_HALF_HEIGHT) / spanY;
    const uniformZoom = clamp(Math.min(zoomXFit, zoomYFit), 0.002, 200000);

    this.controller.setPan(0.5 * (minX + maxX), 0.5 * (minY + maxY));
    this.controller.setZoom(uniformZoom, uniformZoom);
    this.syncPixelScaledOverlays();
    this.controller.requestRender();
    this.notifyChanged();
  }

  /** Resets the camera to the Figure 12b core neighborhood around `(0, 0)` and `(+1, 0)`. */
  public zoomToCoreNeighborhood(): void {
    this.controller.setPan(1.0, 0);
    this.controller.setZoom(1.05, 1.05);
    this.syncPixelScaledOverlays();
    this.controller.requestRender();
    this.notifyChanged();
  }

  /**
   * Builds the right-hand toolbox:
   * 1. Exact Main-tab top inputs (`IndexTRow`, `σ`, `⌊T⌋`, `Fractional part of T`,
   *    `AnimationSpeedRow`, `AnimationModeAndHoldRow`), followed immediately by
   *    the `0..1` path slider (`defaultValue: 0.1`).
   * 2. Toggles for the 4 numbered zero families + framing buttons.
   */
  public getToolboxContributions(ctx: ToolboxContext): ToolboxSection[] {
    const refresh = (): void => {
      ctx.requestToolboxRefresh();
    };
    const animRange =
      this.animMode === "fine" ? 0.1 : this.animMode === "fast" ? 8 : 3;

    const topControls: ToolboxSection = {
      id: "top-controls",
      contributorId: "b1-star-over-f:top",
      title: "",
      bare: true,
      order: 1,
      controls: [
        {
          kind: "custom",
          id: "index-T-and-t",
          render: () =>
            createElement(IndexTRow, {
              indexValue: this.index,
              tValue: indexToImag(this.index, false),
              onTChange: (v: number) => {
                this.setIndex(v);
                refresh();
              },
              onTFromtChange: (tIn: number) => {
                this.setIndex(imagToIndex(Math.max(0, tIn), false));
                refresh();
              },
            }),
        },
        {
          kind: "range-slider",
          id: "sigma",
          label: "σ",
          value: this.sigma,
          defaultValue: DEFAULT_B1_STAR_OVER_F_SIGMA,
          min: this.sigmaMin,
          max: this.sigmaMax,
          step: this.sigmaStep,
          onChange: (next: number) => {
            this.sigma = next;
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
          onStepChange: (step: number) => {
            this.sigmaStep = step;
            refresh();
          },
          onRangeChange: (newMin: number, newMax: number) => {
            this.sigmaMin = newMin;
            this.sigmaMax = newMax;
            this.sigma = clamp(this.sigma, newMin, newMax);
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
        },
        {
          kind: "custom",
          id: "index-int",
          render: () =>
            createElement(IntegerPartTRow, {
              intValue: Math.trunc(this.index),
              onChange: (value: number) => {
                const clampedInt = Math.max(0, Math.min(9999, value));
                const frac = this.index - Math.trunc(this.index);
                this.setIndex(clampedInt + frac);
                refresh();
              },
            }),
        },
        {
          kind: "number",
          id: "index-frac",
          label: "Fractional part of T",
          value: Number.parseFloat(
            (this.index - Math.trunc(this.index)).toFixed(6),
          ),
          min: 0,
          max: 0.999999,
          step: 0.000001,
          onChange: (value: number) => {
            const frac = clamp(value, 0, 0.999999);
            this.setIndex(Math.trunc(this.index) + frac);
            refresh();
          },
        },
        {
          kind: "custom",
          id: "anim-speed",
          render: () =>
            createElement(AnimationSpeedRow, {
              value: this.animSpeed,
              range: animRange,
              hold: this.animHold,
              onChange: (v: number) => {
                this.animSpeed = clamp(v, -animRange, animRange);
                refresh();
              },
            }),
        },
        {
          kind: "custom",
          id: "anim-mode-and-hold",
          render: () =>
            createElement(AnimationModeAndHoldRow, {
              mode: this.animMode,
              hold: this.animHold,
              onModeChange: (nextMode: AnimMode) => {
                this.animMode = nextMode;
                const cap =
                  nextMode === "fine" ? 0.1 : nextMode === "fast" ? 8 : 3;
                this.animSpeed = clamp(this.animSpeed, -cap, cap);
                refresh();
              },
              onHoldChange: (nextHold: boolean) => {
                this.animHold = nextHold;
                if (!nextHold) {
                  this.animSpeed = 0;
                }
                refresh();
              },
            }),
        },
        {
          kind: "range-slider",
          id: "path-span",
          label: "±ΔT",
          value: this.pathSpan,
          defaultValue: DEFAULT_B1_STAR_OVER_F_PATH_SPAN,
          min: this.pathSpanMin,
          max: this.pathSpanMax,
          step: this.pathSpanStep,
          onChange: (next: number) => {
            this.setPathSpan(next);
            refresh();
          },
          onStepChange: (step: number) => {
            this.pathSpanStep = Math.max(0.00001, step);
            refresh();
          },
          onRangeChange: (newMin: number, newMax: number) => {
            const clampedMin = clamp(newMin, PATH_SPAN_MIN, PATH_SPAN_MAX);
            const clampedMax = clamp(
              Math.max(clampedMin + 0.001, newMax),
              PATH_SPAN_MIN,
              PATH_SPAN_MAX,
            );
            this.pathSpanMin = clampedMin;
            this.pathSpanMax = clampedMax;
            this.setPathSpan(clamp(this.pathSpan, clampedMin, clampedMax));
            refresh();
          },
        },
      ],
    };

    const zeroMarkersSection: ToolboxSection = {
      id: "zero-markers",
      contributorId: "b1-star-over-f:zeros",
      title: "Zero Markers (Fig. 12)",
      defaultCollapsed: false,
      order: 2,
      controls: [
        {
          kind: "toggle",
          id: "show-prograde-zeta",
          label: "prograde ζ-zeros (γₙ)",
          labelColor: "#e2e8f0",
          value: this.showProgradeZeta,
          onChange: (next: boolean) => {
            this.showProgradeZeta = next;
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
        },
        {
          kind: "toggle",
          id: "show-retrograde-zeta",
          label: "retrograde ζ-zeros (#k)",
          labelColor: "#fbbf24",
          value: this.showRetrogradeZeta,
          onChange: (next: boolean) => {
            this.showRetrogradeZeta = next;
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
        },
        {
          kind: "toggle",
          id: "show-left-f-zeros",
          label: "f(s) zeros left of ½ (f−#j)",
          labelColor: "#7dd3fc",
          value: this.showLeftF,
          onChange: (next: boolean) => {
            this.showLeftF = next;
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
        },
        {
          kind: "toggle",
          id: "show-right-f-zeros",
          label: "f(s) zeros right of ½ (f+#k)",
          labelColor: "#86efac",
          value: this.showRightF,
          onChange: (next: boolean) => {
            this.showRightF = next;
            this.rebuildSceneGeometry();
            this.notifyChanged();
            refresh();
          },
        },
        {
          kind: "action",
          id: "fit-view-to-path",
          label: "Fit view to path",
          run: () => {
            this.fitViewToPath();
          },
        },
        {
          kind: "action",
          id: "zoom-core-fig12b",
          label: "Core view (0 & +1, Fig. 12b)",
          run: () => {
            this.zoomToCoreNeighborhood();
          },
        },
      ],
    };

    return [topControls, zeroMarkersSection];
  }

  /** Serializes user-adjustable parameters for workspace state persistence. */
  public getSerializableState(): SerializableB1StarOverFState {
    return {
      index: this.index,
      sigma: this.sigma,
      sigmaMin: this.sigmaMin,
      sigmaMax: this.sigmaMax,
      sigmaStep: this.sigmaStep,
      animSpeed: this.animSpeed,
      animMode: this.animMode,
      animHold: this.animHold,
      pathSpan: this.pathSpan,
      pathSpanMin: this.pathSpanMin,
      pathSpanMax: this.pathSpanMax,
      pathSpanStep: this.pathSpanStep,
      showProgradeZeta: this.showProgradeZeta,
      showRetrogradeZeta: this.showRetrogradeZeta,
      showLeftF: this.showLeftF,
      showRightF: this.showRightF,
    };
  }

  /** Validates and restores persisted workspace parameters. */
  public restoreSerializableState(raw: unknown): void {
    let parsed: SerializableB1StarOverFState;
    try {
      parsed = validate(raw, validB1StarOverFState);
    } catch {
      return;
    }
    if (parsed.index !== undefined) {
      this.index = clamp(parsed.index, INDEX_MIN, B1_STAR_OVER_F_INDEX_MAX);
    }
    if (parsed.sigmaMin !== undefined) {
      this.sigmaMin = parsed.sigmaMin;
    }
    if (parsed.sigmaMax !== undefined && parsed.sigmaMax > this.sigmaMin) {
      this.sigmaMax = parsed.sigmaMax;
    }
    if (parsed.sigmaStep !== undefined && parsed.sigmaStep > 0) {
      this.sigmaStep = parsed.sigmaStep;
    }
    if (parsed.sigma !== undefined) {
      this.sigma = clamp(parsed.sigma, this.sigmaMin, this.sigmaMax);
    }
    if (parsed.animMode !== undefined) {
      this.animMode = parsed.animMode;
    }
    if (parsed.animHold !== undefined) {
      this.animHold = parsed.animHold;
    }
    if (parsed.animSpeed !== undefined) {
      const cap =
        this.animMode === "fine" ? 0.1 : this.animMode === "fast" ? 8 : 3;
      this.animSpeed = clamp(parsed.animSpeed, -cap, cap);
    }
    if (parsed.pathSpanMin !== undefined) {
      this.pathSpanMin = clamp(parsed.pathSpanMin, PATH_SPAN_MIN, PATH_SPAN_MAX);
    }
    if (parsed.pathSpanMax !== undefined && parsed.pathSpanMax > this.pathSpanMin) {
      this.pathSpanMax = clamp(parsed.pathSpanMax, PATH_SPAN_MIN, PATH_SPAN_MAX);
    }
    if (parsed.pathSpanStep !== undefined && parsed.pathSpanStep > 0) {
      this.pathSpanStep = parsed.pathSpanStep;
    }
    if (parsed.pathSpan !== undefined) {
      this.pathSpan = clamp(parsed.pathSpan, PATH_SPAN_MIN, PATH_SPAN_MAX);
    }
    if (parsed.showProgradeZeta !== undefined) {
      this.showProgradeZeta = parsed.showProgradeZeta;
    }
    if (parsed.showRetrogradeZeta !== undefined) {
      this.showRetrogradeZeta = parsed.showRetrogradeZeta;
    }
    if (parsed.showLeftF !== undefined) {
      this.showLeftF = parsed.showLeftF;
    }
    if (parsed.showRightF !== undefined) {
      this.showRightF = parsed.showRightF;
    }
    this.rebuildSceneGeometry();
    this.notifyChanged();
  }

  /** Releases WebGL geometries/materials and scene controller resources. */
  public dispose(): void {
    this.disposed = true;
    this.unsubscribeFrame?.();
    this.unsubscribeFrame = null;
    this.changeListeners.clear();
    disposeObjectTree(this.pathGroup);
    this.clearMarkerMeshes();
    disposeObjectTree(this.guidesGroup);
    disposeObjectTree(this.originCrossGroup);
    disposeObjectTree(this.currentPointGroup);
    this.unitCircleGeo.dispose();
    this.unitDiamondGeo.dispose();
    this.unitTriangleGeo.dispose();
    this.controller.dispose();
  }

  private async loadCatalogAsync(): Promise<void> {
    try {
      const loaded = await loadB1StarOverFZeroCatalog();
      if (this.disposed) return;
      this.catalog = loaded;
      this.rebuildSceneGeometry();
      this.notifyChanged();
    } catch {
      // Offline / headless test runs without static public files still render the path cleanly.
    }
  }

  private buildStaticGuides(): void {
    const axisMat = new THREE.LineBasicMaterial({ color: AXIS_COLOR });
    const xAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1e5, 0, 0),
      ]),
      axisMat,
    );
    const yAxis = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -1e5, 0),
        new THREE.Vector3(0, 1e5, 0),
      ]),
      axisMat.clone(),
    );
    this.guidesGroup.add(xAxis, yAxis, this.negRealRayLine, this.reOneGuideLine);
  }

  private rebuildSceneGeometry(): void {
    this.currentSample = evalB1StarOverFAtIndex(this.sigma, this.index);
    if (this.currentSample.kind === "value") {
      this.currentPointGroup.visible = true;
      this.currentPointGroup.position.set(
        this.currentSample.re,
        this.currentSample.im,
        0.09,
      );
    } else {
      this.currentPointGroup.visible = false;
    }

    const visibility: ZeroVisibilityFlags = {
      showProgradeZeta: this.showProgradeZeta,
      showRetrogradeZeta: this.showRetrogradeZeta,
      showLeftF: this.showLeftF,
      showRightF: this.showRightF,
    };

    this.activeMarkers = collectWindowZeroMarkers({
      startIndex: this.index,
      pathSpan: this.pathSpan,
      sigma: this.sigma,
      direction: "both",
      visibility,
      catalog: this.catalog,
    });

    disposeObjectTree(this.pathGroup);
    if (this.pathSpan <= 0) {
      this.latestPathSamples = [];
    } else {
      const { lo, hi } = computeB1StarOverFWindow(
        this.index,
        this.pathSpan,
        B1_STAR_OVER_F_INDEX_MAX,
        "both",
      );
      const pinnedOrdinates = this.collectPinnedOrdinatesInWindow(lo, hi);
      const grid = buildB1StarOverFPathIndices(
        this.index,
        this.pathSpan,
        B1_STAR_OVER_F_INDEX_MAX,
        pinnedOrdinates,
        "both",
      );
      this.latestPathSamples = sampleSmoothB1StarOverFPath(this.sigma, grid, false);
      const segments = splitB1StarOverFPath(this.latestPathSamples);
      for (const seg of segments) {
        const positions = new Float32Array(seg.length * 3);
        for (let i = 0; i < seg.length; i += 1) {
          const pt = seg[i]!;
          positions[3 * i] = pt.x;
          positions[3 * i + 1] = pt.y;
          positions[3 * i + 2] = 0.03;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.LineBasicMaterial({
          color: PATH_COLOR,
          transparent: true,
          opacity: 0.92,
        });
        this.pathGroup.add(new THREE.Line(geo, mat));
      }
    }

    this.rebuildMarkerMeshes();
    this.syncPixelScaledOverlays();
    this.controller.requestRender();
  }

  private collectPinnedOrdinatesInWindow(startT: number, endT: number): number[] {
    if (this.catalog === null || endT <= startT) {
      return [];
    }
    const pinned: number[] = [];
    const pushRange = (arr: Float64Array): void => {
      const i0 = lowerBoundFloat64(arr, startT);
      for (let i = i0; i < arr.length && arr[i]! <= endT; i += 1) {
        pinned.push(arr[i]!);
      }
    };
    pushRange(this.catalog.zetaZerosT);
    pushRange(this.catalog.leftFZeros.indexT);
    pushRange(this.catalog.rightFZeros.indexT);
    return pinned;
  }

  private rebuildMarkerMeshes(): void {
    this.clearMarkerMeshes();
    for (const marker of this.activeMarkers) {
      const style = markerMeshConfig(
        marker.kind,
        this.unitCircleGeo,
        this.unitDiamondGeo,
        this.unitTriangleGeo,
      );
      const group = this.createLayeredBadgeMesh(
        style.geo,
        style.fill,
        style.ring,
        style.z,
      );
      group.position.set(marker.re, marker.im, style.z);
      this.markersGroup.add(group);
      this.markerEntries.push({
        group,
        pixelSize: style.pixelSize,
      });
    }
  }

  private clearMarkerMeshes(): void {
    for (const entry of this.markerEntries) {
      for (const child of entry.group.children) {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
          child.material.dispose();
        }
      }
      this.markersGroup.remove(entry.group);
    }
    this.markerEntries.length = 0;
  }

  private createLayeredBadgeMesh(
    sharedGeo: THREE.BufferGeometry,
    fillHex: number,
    ringHex: number,
    z: number,
  ): THREE.Group {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(
      sharedGeo,
      new THREE.MeshBasicMaterial({ color: ringHex }),
    );
    outer.position.set(0, 0, 0);
    const inner = new THREE.Mesh(
      sharedGeo,
      new THREE.MeshBasicMaterial({ color: fillHex }),
    );
    inner.scale.set(0.72, 0.72, 1);
    inner.position.set(0, 0, 0.002);
    group.add(outer, inner);
    group.position.set(0, 0, z);
    return group;
  }

  private syncPixelScaledOverlays(): void {
    const { width, height } = this.controller.getCanvasSize();
    if (width <= 0 || height <= 0) return;
    const bounds = this.controller.getCameraBounds();
    const worldPerPxX = (bounds.right - bounds.left) / width;
    const worldPerPxY = (bounds.top - bounds.bottom) / height;

    this.originCrossGroup.scale.set(7 * worldPerPxX, 7 * worldPerPxY, 1);
    this.currentPointGroup.scale.set(6.5 * worldPerPxX, 6.5 * worldPerPxY, 1);

    for (const entry of this.markerEntries) {
      entry.group.scale.set(
        entry.pixelSize * worldPerPxX,
        entry.pixelSize * worldPerPxY,
        1,
      );
    }

    const dashScale = Math.max(1e-5, worldPerPxX);
    if (
      Math.abs(this.negRealRayMat.dashSize - 8 * dashScale) >
      0.15 * this.negRealRayMat.dashSize
    ) {
      this.negRealRayMat.dashSize = 8 * dashScale;
      this.negRealRayMat.gapSize = 5 * dashScale;
      this.negRealRayMat.needsUpdate = true;
      this.reOneGuideMat.dashSize = 5 * dashScale;
      this.reOneGuideMat.gapSize = 5 * dashScale;
      this.reOneGuideMat.needsUpdate = true;
    }
  }

  private notifyChanged(): void {
    for (const listener of this.changeListeners) {
      listener();
    }
  }
}

function markerMeshConfig(
  kind: ZeroMarkerKind,
  circleGeo: THREE.BufferGeometry,
  diamondGeo: THREE.BufferGeometry,
  triangleGeo: THREE.BufferGeometry,
): {
  geo: THREE.BufferGeometry;
  fill: number;
  ring: number;
  pixelSize: number;
  z: number;
} {
  switch (kind) {
    case "progradeZeta":
      return {
        geo: diamondGeo,
        fill: PROGRADE_FILL,
        ring: PROGRADE_RING,
        pixelSize: 5.4,
        z: 0.055,
      };
    case "retrogradeZeta":
      return {
        geo: diamondGeo,
        fill: RETROGRADE_FILL,
        ring: RETROGRADE_RING,
        pixelSize: 7.0,
        z: 0.075,
      };
    case "leftF":
      return {
        geo: triangleGeo,
        fill: LEFT_F_FILL,
        ring: LEFT_F_RING,
        pixelSize: 6.4,
        z: 0.068,
      };
    case "rightF":
      return {
        geo: circleGeo,
        fill: RIGHT_F_FILL,
        ring: RIGHT_F_RING,
        pixelSize: 5.8,
        z: 0.065,
      };
  }
}

function createRegularPolygonGeometry(
  sides: number,
  angleOffset: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < sides; i += 1) {
    const theta = angleOffset + (2 * Math.PI * i) / sides;
    const x = Math.cos(theta);
    const y = Math.sin(theta);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function createOriginCrosshair(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: ORIGIN_CROSS_COLOR });
  const horiz = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, 0, 0.085),
      new THREE.Vector3(1, 0, 0.085),
    ]),
    mat,
  );
  const vert = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -1, 0.085),
      new THREE.Vector3(0, 1, 0.085),
    ]),
    mat.clone(),
  );
  group.add(horiz, vert);
  return group;
}

function disposeObjectTree(group: THREE.Group): void {
  for (const child of [...group.children]) {
    if (child instanceof THREE.Line || child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (child.material instanceof THREE.Material) {
        child.material.dispose();
      }
    }
    group.remove(child);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
