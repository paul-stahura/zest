import * as THREE from "three";

import type { HoverPointFn } from "@/shared/math/zerosOfF/zeroHoverPick";
import { FRAC_T_ATTRIBUTE, type FracTPointsFilter } from "@/shared/rendering/fracTPointsFilter";

/**
 * The dots actually drawn in the close view. Positions are display-space with
 * Y measured from the window anchor. σ, T, and the source index stay full
 * precision so hover can print the original zero and still find its twin.
 */
export class SharpPointSlice {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly points: THREE.Points;
  private sigma = new Float64Array(0);
  private t = new Float64Array(0);
  private sourceIndex = new Int32Array(0);
  private count = 0;

  private readonly parent: THREE.Object3D;
  private attached = false;

  public constructor(parent: THREE.Object3D, material: THREE.Material) {
    this.parent = parent;
    this.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(0), 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(0), 3));
    this.geometry.setAttribute(FRAC_T_ATTRIBUTE, new THREE.BufferAttribute(new Float32Array(0), 1));
    this.geometry.setDrawRange(0, 0);
    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  public dispose(): void {
    this.points.removeFromParent();
    this.geometry.dispose();
  }

  public hide(): void {
    this.count = 0;
    this.points.visible = false;
    this.geometry.setDrawRange(0, 0);
    if (this.attached) {
      this.parent.remove(this.points);
      this.attached = false;
    }
  }

  /**
   * Replace the slice. `count` is the number of slots the caller will fill;
   * arrays are ready when this returns. An empty count hides the mesh.
   */
  public begin(count: number): {
    positions: Float32Array;
    colors: Float32Array;
    fracs: Float32Array;
    sigma: Float64Array;
    t: Float64Array;
    sourceIndex: Int32Array;
  } {
    if (count <= 0) {
      this.hide();
      return {
        positions: new Float32Array(0),
        colors: new Float32Array(0),
        fracs: new Float32Array(0),
        sigma: new Float64Array(0),
        t: new Float64Array(0),
        sourceIndex: new Int32Array(0),
      };
    }
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const fracs = new Float32Array(count);
    this.sigma = new Float64Array(count);
    this.t = new Float64Array(count);
    this.sourceIndex = new Int32Array(count);
    this.count = count;
    if (!this.attached) {
      this.parent.add(this.points);
      this.attached = true;
    }
    this.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.geometry.setAttribute(FRAC_T_ATTRIBUTE, new THREE.BufferAttribute(fracs, 1));
    this.geometry.setDrawRange(0, count);
    this.points.visible = true;
    return {
      positions,
      colors,
      fracs,
      sigma: this.sigma,
      t: this.t,
      sourceIndex: this.sourceIndex,
    };
  }

  /** Mark the buffers filled by {@link begin} as ready to draw. */
  public finish(): void {
    const position = this.geometry.getAttribute("position");
    const color = this.geometry.getAttribute("color");
    const frac = this.geometry.getAttribute(FRAC_T_ATTRIBUTE);
    position.needsUpdate = true;
    color.needsUpdate = true;
    frac.needsUpdate = true;
  }

  /**
   * Hover walk of the slice. The filter is the same one the shader uses, so a
   * dot the frac(T) bands hide cannot win the pick.
   */
  public visit(
    onPoint: HoverPointFn,
    keepLocal: ((x: number, y: number) => boolean) | null,
    filter: FracTPointsFilter | null,
  ): void {
    const position = this.geometry.getAttribute("position");
    const color = this.geometry.getAttribute("color");
    if (!(position instanceof THREE.BufferAttribute) || !(color instanceof THREE.BufferAttribute)) return;
    const positions = position.array;
    const colors = color.array;
    const fracs = this.geometry.getAttribute(FRAC_T_ATTRIBUTE).array;
    const inactive = filter === null || filter.isInactive();
    const dx = filter === null ? 0 : filter.getNudgeOffsetX();
    const dy = filter === null ? 0 : filter.getNudgeOffsetY();
    const n = Math.min(this.count, this.sigma.length, this.t.length);
    for (let i = 0; i < n; i++) {
      const frac = fracs[i] ?? 0;
      if (!inactive && filter !== null && !filter.keeps(frac)) continue;
      const o = i * 3;
      let x = positions[o] ?? 0;
      let y = positions[o + 1] ?? 0;
      if (!inactive && filter !== null && filter.nudges(frac)) {
        x += dx;
        y += dy;
      }
      if (keepLocal !== null && !keepLocal(x, y)) continue;
      onPoint(
        this.sigma[i] ?? 0,
        this.t[i] ?? 0,
        x,
        y,
        positions[o + 2] ?? 0,
        colors[o] ?? 1,
        colors[o + 1] ?? 1,
        colors[o + 2] ?? 1,
        this.sourceIndex[i] ?? -1,
      );
    }
  }
}
