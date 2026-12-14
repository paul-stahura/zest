import * as THREE from "three";

import { ZeroSetRegionsLayer } from "@/features/zeros-of-f/layers/zeroSetRegionsLayer";
import { DEFAULT_STATE, type DisplayControlsState } from "@/features/zeros-of-f/types";
import { ZERO_SET_REGIONS, type ZeroSetRegion } from "@/features/zeros-of-f/zeroSetRegions";

function regionGroup(parent: THREE.Group): THREE.Group {
  const group = parent.children[0];
  if (!(group instanceof THREE.Group)) throw new Error("expected the region group");
  return group;
}

function materialHexes(parent: THREE.Group): number[] {
  const hexes = new Set<number>();
  for (const child of regionGroup(parent).children) {
    if (!(child instanceof THREE.Mesh) && !(child instanceof THREE.LineLoop)) continue;
    const material = child.material;
    if (material instanceof THREE.MeshBasicMaterial || material instanceof THREE.LineBasicMaterial) {
      hexes.add(material.color.getHex());
    }
  }
  return [...hexes];
}

function visibleFillCount(parent: THREE.Group): number {
  const group = regionGroup(parent);
  if (!group.visible) return 0;
  return group.children.filter((child) => child instanceof THREE.Mesh && child.visible).length;
}

describe("ZeroSetRegionsLayer", () => {
  it("draws a region for each unchecked set and drops it once that set is shown", () => {
    const parent = new THREE.Group();
    const layer = new ZeroSetRegionsLayer(parent, ZERO_SET_REGIONS);

    layer.sync(DEFAULT_STATE.display, true);
    expect(visibleFillCount(parent)).toBe(ZERO_SET_REGIONS.length - 1);

    const t12kShown: DisplayControlsState = { ...DEFAULT_STATE.display, showAkFsZerosT12k: true };
    layer.sync(t12kShown, true);
    expect(visibleFillCount(parent)).toBe(ZERO_SET_REGIONS.length - 2);
  });

  it("hides every region when disabled", () => {
    const parent = new THREE.Group();
    const layer = new ZeroSetRegionsLayer(parent, ZERO_SET_REGIONS);
    layer.sync(DEFAULT_STATE.display, false);
    expect(regionGroup(parent).visible).toBe(false);
  });

  it("outlines a region through its four corners, bottom edge first", () => {
    const region: ZeroSetRegion = {
      key: { kind: "aboveCurve" },
      label: "above curve",
      quad: {
        tBottom: 4000,
        tTop: 13000,
        sigmaBottomLeft: -543,
        sigmaBottomRight: -200,
        sigmaTopLeft: -1070,
        sigmaTopRight: -200,
      },
    };
    const parent = new THREE.Group();
    new ZeroSetRegionsLayer(parent, [region]);
    const outline = regionGroup(parent).children.find((child) => child instanceof THREE.LineLoop);
    if (!(outline instanceof THREE.LineLoop)) throw new Error("expected a LineLoop outline");
    const xy: number[] = [];
    const positions = outline.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 1) xy.push(positions.getX(i), positions.getY(i));
    expect(xy).toEqual([-543, 4000, -200, 4000, -200, 13000, -1070, 13000]);
  });

  it("draws the fill and outline in the theme's ink", () => {
    const parent = new THREE.Group();
    const layer = new ZeroSetRegionsLayer(parent, ZERO_SET_REGIONS);
    expect(materialHexes(parent)).toEqual([0xffffff]);
    layer.setColorTheme("white");
    expect(materialHexes(parent)).toEqual([0x111111]);
    layer.setColorTheme("black");
    expect(materialHexes(parent)).toEqual([0xffffff]);
  });

  it("paints the fill and outline before the zero clouds", () => {
    const parent = new THREE.Group();
    new ZeroSetRegionsLayer(parent, ZERO_SET_REGIONS);
    const orders: number[] = regionGroup(parent).children.map((child) => child.renderOrder);
    expect(Math.max(...orders)).toBeLessThan(0);
  });
});
