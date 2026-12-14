import * as THREE from "three";

import { Theorem5PointsLayer } from "@/features/zeros-of-f/layers/theorem5PointsLayer";

describe("Theorem5PointsLayer", () => {
  it("draws both resonances through the slider N", () => {
    const parent = new THREE.Group();
    const layer = new Theorem5PointsLayer(parent);
    layer.setMaxN(100, "T");
    const group = parent.children[0];
    if (!(group instanceof THREE.Group)) throw new Error("expected a group");
    expect(group.visible).toBe(true);
    const lower = group.children[0];
    const upper = group.children[1];
    if (!(lower instanceof THREE.Points) || !(upper instanceof THREE.Points)) {
      throw new Error("expected two point clouds");
    }
    expect(lower.geometry.drawRange.count).toBe(100);
    expect(upper.geometry.drawRange.count).toBe(100);
    const lowerPos = lower.geometry.getAttribute("position").array;
    const last = 99 * 3;
    expect(lowerPos[last]).toBeCloseTo(-41.515583, 3);
    layer.setMaxN(0, "T");
    expect(group.visible).toBe(false);
    layer.dispose();
  });

  it("draws the gold vivid and the blue darker on the white backdrop", () => {
    const parent = new THREE.Group();
    const layer = new Theorem5PointsLayer(parent);
    const group = parent.children[0];
    if (!(group instanceof THREE.Group)) throw new Error("expected a group");
    const lower = group.children[0];
    const upper = group.children[1];
    if (
      !(lower instanceof THREE.Points) || !(lower.material instanceof THREE.PointsMaterial)
      || !(upper instanceof THREE.Points) || !(upper.material instanceof THREE.PointsMaterial)
    ) {
      throw new Error("expected two point clouds");
    }
    const lowerMaterial: THREE.PointsMaterial = lower.material;
    const upperMaterial: THREE.PointsMaterial = upper.material;

    layer.setColorTheme("white");
    expect(lowerMaterial.color.getHex()).toBe(0xf7a600);
    expect(upperMaterial.color.getHex()).toBe(0x388eba);

    layer.setColorTheme("black");
    expect(lowerMaterial.color.getHex()).toBe(0xffd24a);
    layer.dispose();
  });
});