import * as THREE from "three";

import { inkHex } from "@/features/zeros-of-f/colorTheme";
import type { DisplayControlsState, ZerosColorTheme } from "@/features/zeros-of-f/types";
import {
  zeroSetRegionsLargestFirst,
  zeroSetShown,
  type ZeroSetKey,
  type ZeroSetQuad,
  type ZeroSetRegion,
} from "@/features/zeros-of-f/zeroSetRegions";
import { sharpDataY } from "@/shared/math/zerosOfF/sharpSlice";

/** Ink this faint reads as a lighter black on the black backdrop and a darker white on the white one. */
const FILL_OPACITY = 0.07;
const OUTLINE_OPACITY = 0.8;
/** Painted before every zero cloud and curve, so their dots stay on top. */
const REGION_RENDER_ORDER = -10;
/** Behind the z = 0 plane the 2D views draw on, so opaque curves are not tinted. */
const REGION_Z = -0.5;

type RegionObjects = {
  key: ZeroSetKey;
  quad: ZeroSetQuad;
  fill: THREE.Mesh;
  outline: THREE.LineLoop;
};

function writeQuad(
  positions: { [index: number]: number },
  quad: ZeroSetQuad,
  anchor: number | null,
): void {
  const bottom = sharpDataY(quad.tBottom, "T", anchor);
  const top = sharpDataY(quad.tTop, "T", anchor);
  positions[0] = quad.sigmaBottomLeft;
  positions[1] = bottom;
  positions[2] = REGION_Z;
  positions[3] = quad.sigmaBottomRight;
  positions[4] = bottom;
  positions[5] = REGION_Z;
  positions[6] = quad.sigmaTopRight;
  positions[7] = top;
  positions[8] = REGION_Z;
  positions[9] = quad.sigmaTopLeft;
  positions[10] = top;
  positions[11] = REGION_Z;
}

function cornerGeometry(quad: ZeroSetQuad): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    quad.sigmaBottomLeft, quad.tBottom, REGION_Z,
    quad.sigmaBottomRight, quad.tBottom, REGION_Z,
    quad.sigmaTopRight, quad.tTop, REGION_Z,
    quad.sigmaTopLeft, quad.tTop, REGION_Z,
  ]), 3));
  return geometry;
}

/**
 * A faint quadrilateral with a thin outline, both in the ink color, wherever
 * an unchecked zero set's zeros would appear. Lives in (σ, T) data space
 * under the fit group like the zero clouds, so pan and zoom carry it.
 */
export class ZeroSetRegionsLayer {
  private readonly group = new THREE.Group();
  private readonly fillMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: FILL_OPACITY,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private readonly outlineMaterial = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: OUTLINE_OPACITY,
    depthWrite: false,
  });
  private readonly objects: RegionObjects[];
  private sharpAnchor: number | null = null;

  public constructor(parent: THREE.Object3D, regions: readonly ZeroSetRegion[]) {
    this.objects = zeroSetRegionsLargestFirst(regions).map((region) => {
      const fillGeometry = cornerGeometry(region.quad);
      fillGeometry.setIndex([0, 1, 2, 0, 2, 3]);
      const fill = new THREE.Mesh(fillGeometry, this.fillMaterial);
      const outline = new THREE.LineLoop(cornerGeometry(region.quad), this.outlineMaterial);
      fill.renderOrder = REGION_RENDER_ORDER;
      outline.renderOrder = REGION_RENDER_ORDER;
      this.group.add(fill, outline);
      return { key: region.key, quad: region.quad, fill, outline };
    });
    this.group.visible = false;
    parent.add(this.group);
  }

  /**
   * Close view measures region T from `anchor` so an outline at high T stays
   * with the shifted camera. Null restores absolute index T.
   */
  public setSharpAnchor(anchor: number | null): void {
    if (this.sharpAnchor === anchor) return;
    this.sharpAnchor = anchor;
    for (const item of this.objects) this.place(item);
  }

  /**
   * Draw the region of every unchecked set; `enabled` false hides them all.
   */
  public sync(display: DisplayControlsState, enabled: boolean): void {
    this.group.visible = enabled;
    for (const { key, fill, outline } of this.objects) {
      const hidden = !zeroSetShown(display, key);
      fill.visible = hidden;
      outline.visible = hidden;
    }
  }

  private place(item: RegionObjects): void {
    for (const geometry of [item.fill.geometry, item.outline.geometry]) {
      const attr = geometry.getAttribute("position");
      if (!(attr instanceof THREE.BufferAttribute)) continue;
      writeQuad(attr.array, item.quad, this.sharpAnchor);
      attr.needsUpdate = true;
      geometry.computeBoundingSphere();
    }
  }

  public setColorTheme(theme: ZerosColorTheme): void {
    this.fillMaterial.color.setHex(inkHex(theme));
    this.outlineMaterial.color.setHex(inkHex(theme));
  }

  public dispose(): void {
    this.group.removeFromParent();
    for (const { fill, outline } of this.objects) {
      fill.geometry.dispose();
      outline.geometry.dispose();
    }
    this.fillMaterial.dispose();
    this.outlineMaterial.dispose();
  }
}
