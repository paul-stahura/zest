import * as THREE from "three";

/**
 * Shared THREE.Group whose transform maps `(σ, T)` data space onto the
 * default scene viewport. Layers add objects in raw `(σ, T)` coordinates;
 * the group's position + scale handles the fit.
 *
 * Centralises the fit so the scatter layer and the boundary curve layer
 * stay aligned.
 */
export interface DataFitTransform {
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  offsetX: number;
  offsetY: number;
}

export class DataFitGroup {
  public readonly group: THREE.Group;
  private transform: DataFitTransform = { scaleX: 1, scaleY: 1, scaleZ: 1, offsetX: 0, offsetY: 0 };
  /** Close view: group Y is 0 so a large offset is not added in float32. {@link getTransform} stays logical. */
  private sharpActive = false;

  public constructor() {
    this.group = new THREE.Group();
  }

  public configureFit(
    sigmaMin: number,
    sigmaMax: number,
    tMin: number,
    tMax: number,
    scaleZ: number = 1,
  ): void {
    const sigmaSpan = Math.max(1e-6, Math.abs(sigmaMax - sigmaMin));
    const tSpan = Math.max(1e-6, Math.abs(tMax - tMin));
    const scaleX = 8 / sigmaSpan;
    const scaleY = 8 / tSpan;
    const offsetX = -((sigmaMin + sigmaMax) / 2) * scaleX;
    const offsetY = -((tMin + tMax) / 2) * scaleY;
    const z = Number.isFinite(scaleZ) && scaleZ > 0 ? scaleZ : 1;
    this.transform = { scaleX, scaleY, scaleZ: z, offsetX, offsetY };
    this.applyPosition();
  }

  /**
   * Close view drops the group's Y translation. Vertices are then stored as
   * T minus the anchor, and the camera frustum is shifted by the same world
   * amount, so nothing large is added on the GPU.
   */
  public setSharpActive(active: boolean): void {
    if (this.sharpActive === active) return;
    this.sharpActive = active;
    this.applyPosition();
  }

  private applyPosition(): void {
    const { scaleX, scaleY, scaleZ, offsetX, offsetY } = this.transform;
    this.group.position.set(offsetX, this.sharpActive ? 0 : offsetY, 0);
    this.group.scale.set(scaleX, scaleY, scaleZ);
  }

  public getTransform(): DataFitTransform {
    return { ...this.transform };
  }
}
