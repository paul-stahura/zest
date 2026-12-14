import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";

import { BoundaryCurveLayer } from "@/features/zeros-of-f/layers/boundaryCurveLayer";

describe("BoundaryCurveLayer", () => {
  it("recomputes bounds after the first populate so a late-shown curve is not culled", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, () => Number.NaN, 0xff0000);
    layer.configureRange(-100, 0, 0, 4000, "T");
    const empty = parent.children[0];
    if (!(empty instanceof THREE.Line)) throw new Error("expected a Line");
    expect(empty.geometry.drawRange.count).toBe(0);

    layer.setTOfSigma((sigma) => 0.3 * (-sigma) ** 1.6);
    layer.configureRange(-100, 0, 0, 4000, "T");
    layer.setVisible(true);
    expect(empty.geometry.drawRange.count).toBeGreaterThan(10);
    const sphere = empty.geometry.boundingSphere;
    if (sphere === null) throw new Error("bounding sphere was not computed");
    expect(sphere.radius).toBeGreaterThan(1);
  });

  it("samples σ from −1500 to 1", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (sigma) => Math.abs(sigma), 0xff0000);
    layer.configureRange(-10, 0, 0, 10, "T");
    const line = parent.children[0];
    if (!(line instanceof THREE.Line)) throw new Error("expected a Line");
    const arr = line.geometry.getAttribute("position").array;
    const count = line.geometry.drawRange.count;
    expect(count).toBeGreaterThan(2);
    expect(arr[0]).toBeCloseTo(-1500, 5);
    expect(arr[(count - 1) * 3]).toBeCloseTo(1, 5);
  });

  it("redraws a pale curve for the white backdrop and keeps a later recolor themed", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (sigma) => Math.abs(sigma), 0xccff66);
    const line = parent.children[0];
    if (!(line instanceof THREE.Line) || !(line.material instanceof THREE.LineBasicMaterial)) {
      throw new Error("expected a Line with a basic material");
    }
    const material: THREE.LineBasicMaterial = line.material;
    expect(material.color.getHex()).toBe(0xccff66);

    layer.setColorTheme("white");
    expect(material.color.getHex()).toBe(0x34a400);
    layer.setColor(0xff8c00);
    expect(material.color.getHex()).toBe(0xca6f00);

    layer.setColorTheme("black");
    expect(material.color.getHex()).toBe(0xff8c00);
  });

  it("draws per-backdrop colors as given until a plain recolor", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (sigma) => Math.abs(sigma), 0xff0000);
    const line = parent.children[0];
    if (!(line instanceof THREE.Line) || !(line.material instanceof THREE.LineBasicMaterial)) {
      throw new Error("expected a Line with a basic material");
    }
    const material: THREE.LineBasicMaterial = line.material;

    layer.setThemeColors({ black: 0xffff00, white: 0xf7a600 });
    expect(material.color.getHex()).toBe(0xffff00);
    layer.setColorTheme("white");
    expect(material.color.getHex()).toBe(0xf7a600);

    layer.setColor(0x00ff33);
    expect(material.color.getHex()).toBe(0x009c1f);
  });

  it("samples a caller-supplied σ span", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (sigma) => Math.abs(sigma), 0xff0000, 1, {
      min: -15000,
      max: 1,
      samples: 64,
    });
    layer.configureRange(-10, 0, 0, 10, "T");
    const line = parent.children[0];
    if (!(line instanceof THREE.Line)) throw new Error("expected a Line");
    const arr = line.geometry.getAttribute("position").array;
    const count = line.geometry.drawRange.count;
    expect(count).toBe(64);
    expect(arr[0]).toBeCloseTo(-15000, 5);
    expect(arr[(count - 1) * 3]).toBeCloseTo(1, 5);
  });

  it("samples a σ(T) curve along T so a fold stays in index order", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (t) => -t + 8 * Math.sin(t), 0xff6688, 1, {
      min: 0,
      max: 20,
      samples: 21,
      along: "T",
    });
    layer.configureRange(-10, 0, 0, 10, "T");
    const line = parent.children[0];
    if (!(line instanceof THREE.Line)) throw new Error("expected a Line");
    const arr = line.geometry.getAttribute("position").array;
    const count = line.geometry.drawRange.count;
    expect(count).toBe(21);
    expect(arr[1]).toBeCloseTo(0, 5);
    expect(arr[(count - 1) * 3 + 1]).toBeCloseTo(20, 5);
    let folded = false;
    for (let i = 1; i < count; i++) {
      const y0 = arr[(i - 1) * 3 + 1] ?? 0;
      const y1 = arr[i * 3 + 1] ?? 0;
      expect(y1).toBeGreaterThan(y0);
      const x0 = arr[(i - 1) * 3] ?? 0;
      const x1 = arr[i * 3] ?? 0;
      if (x1 > x0) folded = true;
    }
    expect(folded).toBe(true);
    layer.configureRange(-10, 0, 0, 10, "fracT");
    expect(line.geometry.drawRange.count).toBe(0);
  });

  it("spaces a √T curve so the middle sample sits below the midpoint in T", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (t) => -t, 0x39ff14, 2, {
      min: 1,
      max: 10000,
      samples: 3,
      along: "sqrtT",
    });
    layer.configureRange(0, 1, 0, 1, "T");
    layer.setVisible(true);
    const line = parent.children[0];
    if (!(line instanceof Line2)) throw new Error("expected a Line2");
    const positions = line.geometry.getAttribute("instanceStart");
    if (positions === undefined) throw new Error("Line2 has no instanceStart");
    const arr = positions.array;
    expect(arr[1]).toBeCloseTo(1, 4);
    const midRoot = (1 + Math.sqrt(10000)) / 2;
    expect(arr[4]).toBeCloseTo(midRoot * midRoot, 3);
    expect(midRoot * midRoot).toBeLessThan(5000);
    expect(arr[10]).toBeCloseTo(10000, 2);
    expect(line.material.uniforms.linewidth?.value).toBe(2);
  });

  it("draws a width above 1px as a Line2", () => {
    const parent = new THREE.Group();
    const layer = new BoundaryCurveLayer(parent, (sigma) => Math.abs(sigma), 0xffffff, 4);
    layer.configureRange(-10, 0, 0, 10, "T");
    layer.setVisible(true);
    const line = parent.children[0];
    if (!(line instanceof Line2)) throw new Error("expected a Line2");
    expect(line.visible).toBe(true);
    expect(line.material.uniforms.linewidth?.value).toBe(4);
  });
});
