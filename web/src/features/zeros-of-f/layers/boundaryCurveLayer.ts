import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";

import { readableHex } from "@/features/zeros-of-f/colorTheme";
import type { ZerosColorTheme } from "@/features/zeros-of-f/types";

// Re-exported so existing call sites that import from this layer keep working.
export { piBoundaryT } from "@/shared/math/zerosOfF/scanFloor";
import { piBoundaryT } from "@/shared/math/zerosOfF/scanFloor";
import { sharpDataY } from "@/shared/math/zerosOfF/sharpSlice";

const SAMPLE_COUNT = 256;

/** Fixed σ span for every envelope polyline, independent of the current zoom. */
const BOUNDARY_SIGMA_MIN = -1500;
const BOUNDARY_SIGMA_MAX = 1;

function darkenedOnWhite(color: number): Record<ZerosColorTheme, number> {
  return { black: color, white: readableHex("white", color) };
}

/**
 * Renders the π-boundary curve as a single THREE.Line in the data-fit group.
 * Toggle via the workspace `display.showBoundary` flag. Re-sample on
 * `configureRange` when the scan range changes.
 */
type ThinStroke = {
  kind: "thin";
  geometry: THREE.BufferGeometry;
  material: THREE.LineBasicMaterial;
  line: THREE.Line;
};

type ThickStroke = {
  kind: "thick";
  geometry: LineGeometry;
  material: LineMaterial;
  line: Line2;
};

export class BoundaryCurveLayer {
  private readonly parent: THREE.Group;
  private readonly stroke: ThinStroke | ThickStroke;
  private tOfSigma: (sigma: number) => number;
  private wantVisible = false;
  private pointCount = 0;
  private colors: Readonly<Record<ZerosColorTheme, number>>;
  private colorTheme: ZerosColorTheme = "black";
  private readonly sigmaMin: number;
  private readonly sigmaMax: number;
  private readonly sampleCount: number;
  private readonly along: "sigma" | "T" | "sqrtT";
  /** Absolute samples from the last range. The GPU copy subtracts the close-view anchor. */
  private absolute: Float32Array | null = null;
  private sharpAnchor: number | null = null;
  private yAxisMode: "T" | "fracT" = "T";

  /**
   * @param tOfSigma maps σ → boundary T (defaults to the π-boundary). A sample
   *   whose T is non-finite (e.g. the Arias boundary at σ > 0) is skipped, so a
   *   formula can be domain-restricted. When `span.along` is `"T"`, this
   *   function is σ(T) instead, and the polyline is sampled in increasing T
   *   so a fold in σ stays in order. `along: "sqrtT"` spaces those samples
   *   evenly in √T, which keeps a wobble of period ∝ √T resolved at small T.
   * @param color line color (default the π-boundary pink-red).
   * @param pixelWidth screen-pixel thickness. WebGL ignores `linewidth` on
   *   THREE.Line, so a width above 1 is drawn as a Line2.
   * @param span sample interval and count. Omitted curves use σ ∈ [−1500, 1]
   *   with 256 samples. A curve whose |σ| at the heights on screen is past
   *   −1500 (the main3 window at T ≈ 400000 sits near σ = −5000 to −9000)
   *   passes its own span, or the polyline never reaches that view. `along: "T"`
   *   reads `min` and `max` as an index interval.
   */
  public constructor(
    parent: THREE.Group,
    tOfSigma: (sigma: number) => number = piBoundaryT,
    color = 0xff5577,
    pixelWidth = 1,
    span?: { min: number; max: number; samples?: number; along?: "sigma" | "T" | "sqrtT" },
  ) {
    this.parent = parent;
    this.tOfSigma = tOfSigma;
    this.colors = darkenedOnWhite(color);
    this.sigmaMin = span?.min ?? BOUNDARY_SIGMA_MIN;
    this.sigmaMax = span?.max ?? BOUNDARY_SIGMA_MAX;
    this.sampleCount = span?.samples ?? SAMPLE_COUNT;
    this.along = span?.along ?? "sigma";
    if (pixelWidth > 1) {
      const geometry = new LineGeometry();
      const material = new LineMaterial({ color });
      // The linewidth getter exists at runtime but is missing from the type
      // declaration, so write the uniform the shader actually reads.
      const widthUniform = material.uniforms.linewidth;
      if (widthUniform === undefined) {
        throw new Error("LineMaterial is missing its linewidth uniform");
      }
      widthUniform.value = pixelWidth;
      const line = new Line2(geometry, material);
      line.visible = false;
      this.stroke = { kind: "thick", geometry, material, line };
    } else {
      const positions = new Float32Array(this.sampleCount * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setDrawRange(0, 0);
      const material = new THREE.LineBasicMaterial({ color, linewidth: 1 });
      const line = new THREE.Line(geometry, material);
      line.visible = false;
      this.stroke = { kind: "thin", geometry, material, line };
    }
    this.parent.add(this.stroke.line);
  }

  public dispose(): void {
    this.parent.remove(this.stroke.line);
    this.stroke.geometry.dispose();
    this.stroke.material.dispose();
  }

  public setVisible(visible: boolean): void {
    this.wantVisible = visible;
    this.applyVisibility();
  }

  /** Swap the σ → T formula (used when the exact-{T} slider picks a new slice). */
  public setTOfSigma(tOfSigma: (sigma: number) => number): void {
    this.tOfSigma = tOfSigma;
  }

  /** Color on the black backdrop. The white backdrop darkens it if it is pale. */
  public setColor(color: number): void {
    this.setThemeColors(darkenedOnWhite(color));
  }

  /** A color for each backdrop, drawn as given, e.g. the two spectrum palettes. */
  public setThemeColors(colors: Readonly<Record<ZerosColorTheme, number>>): void {
    this.colors = colors;
    this.applyColor();
  }

  public setColorTheme(theme: ZerosColorTheme): void {
    this.colorTheme = theme;
    this.applyColor();
  }

  private applyColor(): void {
    this.stroke.material.color.setHex(this.colors[this.colorTheme]);
  }

  private applyVisibility(): void {
    const hasStroke = this.stroke.kind === "thin" || this.pointCount >= 2;
    this.stroke.line.visible = this.wantVisible && hasStroke;
  }

  /**
   * Re-sample the curve on its fixed σ span. Viewport arguments are ignored so
   * zoom/fit cannot shorten the polyline.
   */
  public configureRange(
    _sigmaMin: number,
    _sigmaMax: number,
    _tMin: number,
    _tMax: number,
    yAxisMode: "T" | "fracT" = "T",
  ): void {
    const sLo = this.sigmaMin;
    const sHi = this.sigmaMax;
    const sampled = new Float32Array(this.sampleCount * 3);
    let drawn = 0;
    // A σ(T) curve folded into {T} connects across every integer wrap. The
    // braid is a path in T, so leave it undrawn on the fractional axis.
    const alongIndex = this.along === "T" || this.along === "sqrtT";
    const skipFrac = alongIndex && yAxisMode === "fracT";
    if (!skipFrac) {
      const rootLo = this.along === "sqrtT" ? Math.sqrt(sLo) : 0;
      const rootHi = this.along === "sqrtT" ? Math.sqrt(sHi) : 0;
      for (let i = 0; i < this.sampleCount; i++) {
        const f = i / (this.sampleCount - 1);
        const root = rootLo + f * (rootHi - rootLo);
        const at = this.along === "sqrtT" ? root * root : sLo + f * (sHi - sLo);
        const sampledValue = this.tOfSigma(at);
        if (!Number.isFinite(sampledValue)) continue;
        if (alongIndex) {
          sampled[drawn * 3 + 0] = sampledValue;
          sampled[drawn * 3 + 1] = at;
        } else {
          sampled[drawn * 3 + 0] = at;
          sampled[drawn * 3 + 1] = yAxisMode === "fracT" ? sampledValue % 1 : sampledValue;
        }
        sampled[drawn * 3 + 2] = 0;
        drawn++;
      }
    }
    this.pointCount = drawn;
    this.yAxisMode = yAxisMode;
    this.absolute = sampled;
    this.flush();
  }

  /**
   * Close view measures curve Y from `anchor` so a strand through high T stays
   * on the shifted camera. Null restores absolute index T.
   */
  public setSharpAnchor(anchor: number | null): void {
    if (this.sharpAnchor === anchor) return;
    this.sharpAnchor = anchor;
    this.flush();
  }

  private flush(): void {
    const sampled = this.absolute;
    const drawn = this.pointCount;
    if (sampled === null) return;
    const shifted = new Float32Array(drawn * 3);
    for (let i = 0; i < drawn; i++) {
      shifted[i * 3] = sampled[i * 3] ?? 0;
      shifted[i * 3 + 1] = sharpDataY(sampled[i * 3 + 1] ?? 0, this.yAxisMode, this.sharpAnchor);
      shifted[i * 3 + 2] = sampled[i * 3 + 2] ?? 0;
    }
    if (this.stroke.kind === "thin") {
      const positions = this.stroke.geometry.getAttribute("position");
      const arr = positions.array;
      for (let i = 0; i < drawn * 3; i++) arr[i] = shifted[i] ?? 0;
      this.stroke.geometry.setDrawRange(0, drawn);
      positions.needsUpdate = true;
      // First paint can run while the line is still empty (toggle off). Three.js
      // then caches a zero-radius sphere at the origin and frustum-culls later
      // updates unless we recompute after filling positions.
      this.stroke.geometry.computeBoundingSphere();
      this.stroke.geometry.computeBoundingBox();
    } else if (drawn >= 2) {
      this.stroke.geometry.setPositions(shifted.subarray(0, drawn * 3));
      this.stroke.geometry.computeBoundingSphere();
      this.stroke.geometry.computeBoundingBox();
    }
    this.applyVisibility();
  }
}
