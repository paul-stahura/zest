import { B1StarOverFModel } from "@/features/b1-star-over-f/b1StarOverFModel";
import type { LoadedZeroCatalog } from "@/features/b1-star-over-f/b1StarOverFMath";
import {
  parseZetaZerosIndexText,
  partitionAkZerosByCriticalLine,
} from "@/features/b1-star-over-f/b1StarOverFZeroCatalog";
import { visualizationDefinitions } from "@/registry/visualizationRegistry";
import type { ToolboxContext } from "@/shared/visualization/contracts";

function createTestToolboxContext(model: B1StarOverFModel): ToolboxContext {
  return {
    correlationId: "test-corr",
    visualizationId: "b1-star-over-f",
    visualizationModel: model,
    exportContext: {
      correlationId: "test-corr",
      visualizationId: "b1-star-over-f",
      visualizationModel: model,
      getSerializableState: () => model.getSerializableState(),
    },
    selectionState: model.getSelectionState(),
    requestToolboxRefresh: () => undefined,
  };
}

describe("B1StarOverFModel and registry placement", () => {
  it("registers B₁*/f immediately after d^ vs {T}", () => {
    const ids = visualizationDefinitions.map((d) => d.id);
    const dhatIdx = ids.indexOf("dhat-vs-frac-t");
    const b1Idx = ids.indexOf("b1-star-over-f");
    expect(dhatIdx).toBeGreaterThanOrEqual(0);
    expect(b1Idx).toBe(dhatIdx + 1);
  });

  it("exposes Main-tab top inputs followed by the 0..1 path slider (default 0.1) and 4 zero toggles", () => {
    const model = new B1StarOverFModel();
    model.initialize();

    const snap0 = model.getSnapshot();
    expect(snap0.pathSpan).toBeCloseTo(0.1, 9);
    expect(snap0.windowLo).toBeCloseTo(snap0.index - 0.1, 9);
    expect(snap0.windowHi).toBeCloseTo(snap0.index + 0.1, 9);
    expect(snap0.sigma).toBeCloseTo(0.5, 9);
    expect(model.getRenderedPathSegmentCount()).toBeGreaterThan(0);

    const sections = model.getToolboxContributions(createTestToolboxContext(model));
    expect(sections).toHaveLength(2);

    const topIds = sections[0]!.controls?.map((c) => c.id) ?? [];
    expect(topIds).toEqual([
      "index-T-and-t",
      "sigma",
      "index-int",
      "index-frac",
      "anim-speed",
      "anim-mode-and-hold",
      "path-span",
    ]);

    const pathControl = sections[0]!.controls?.find((c) => c.id === "path-span");
    expect(pathControl).toMatchObject({
      kind: "range-slider",
      label: "±ΔT",
      min: 0,
      max: 1,
      defaultValue: 0.1,
      value: 0.1,
    });

    const toggleIds =
      sections[1]!.controls?.filter((c) => c.kind === "toggle").map((c) => c.id) ?? [];
    expect(toggleIds).toEqual([
      "show-prograde-zeta",
      "show-retrograde-zeta",
      "show-left-f-zeros",
      "show-right-f-zeros",
    ]);

    // Slider = 0 draws no path; slider = 1 draws T -> T + 1.
    model.setPathSpan(0);
    expect(model.getRenderedPathSegmentCount()).toBe(0);
    expect(model.getSnapshot().markers).toHaveLength(0);

    model.setPathSpan(1);
    expect(model.getSnapshot().pathSpan).toBe(1);
    expect(model.getRenderedPathSegmentCount()).toBeGreaterThan(0);

    model.dispose();
  });

  it("validates serialized state and partitions catalog zeros cleanly", () => {
    const zetaArr = parseZetaZerosIndexText("# comment\n6.25\n6.10\n\ninvalid\n");
    expect(Array.from(zetaArr)).toEqual([6.1, 6.25]);

    const partitioned = partitionAkZerosByCriticalLine({
      sigma: new Float64Array([0.62, 0.37, 0.53]),
      t: new Float64Array([6.4, 6.57, 6.19]),
    });
    expect(Array.from(partitioned.rightFZeros.indexT)).toEqual([6.19, 6.4]);
    expect(Array.from(partitioned.leftFZeros.indexT)).toEqual([6.57]);

    const model = new B1StarOverFModel();
    model.initialize();
    const catalog: LoadedZeroCatalog = {
      zetaZerosT: zetaArr,
      leftFZeros: partitioned.leftFZeros,
      rightFZeros: partitioned.rightFZeros,
    };
    model.setZeroCatalog(catalog);

    model.restoreSerializableState({
      index: 6.15,
      sigma: 0.48,
      pathSpan: 0.5,
      showProgradeZeta: false,
      showRetrogradeZeta: true,
      showLeftF: true,
      showRightF: true,
    });
    const saved = model.getSerializableState();
    expect(saved.index).toBeCloseTo(6.15, 9);
    expect(saved.sigma).toBeCloseTo(0.48, 9);
    expect(saved.pathSpan).toBeCloseTo(0.5, 9);
    expect(saved.showProgradeZeta).toBe(false);

    // Malformed state is rejected without corrupting live parameters.
    model.restoreSerializableState("not-an-object");
    expect(model.getSnapshot().index).toBeCloseTo(6.15, 9);

    model.dispose();
  });
});
