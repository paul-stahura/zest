import { MainWorkspaceModel } from "@/features/main-workspace/mainWorkspaceModel";
import type { ToolboxContext } from "@/shared/visualization/contracts";

const minimalRestore = {
  sigma: 0.5,
  index: 10,
  usePolyImag: false,
  extendSpiralCount: 0,
  spiralVisible: true,
  drawMode: "all" as const,
  showZetaEndpoint: true,
  showBisectorPoint: 1,
  zetaMethod: "ems" as const,
};

function createTestToolboxContext(model: MainWorkspaceModel): ToolboxContext {
  return {
    correlationId: "test-cid",
    visualizationId: "main-workspace",
    visualizationModel: model,
    exportContext: {
      correlationId: "test-cid",
      visualizationId: "main-workspace",
      visualizationModel: model,
      getSerializableState: () => model.getSerializableState(),
    },
    selectionState: model.getSelectionState(),
    requestToolboxRefresh: () => undefined,
  };
}

describe("MainWorkspaceModel session restore", () => {
  it("clears imported scatter when serialized state omits importedPoints", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      model.applyImportedDataset({ kind: "pointSet", label: "t", points: [{ x: 1, y: 2 }] });
      expect(model.getScatterPointsForExport()).toHaveLength(1);
      expect(model.getSelectionState().activePoint).toEqual({ x: 1, y: 2 });

      model.restoreSerializableState({
        ...minimalRestore,
      });

      expect(model.getScatterPointsForExport()).toHaveLength(0);
      expect(model.getSelectionState().activePoint).toBeNull();
    } finally {
      model.dispose();
    }
  });

  it("clears scatter when serialized state sets importedPoints to an empty array", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      model.applyImportedDataset({ kind: "pointSet", label: "t", points: [{ x: 3, y: 4 }] });
      model.restoreSerializableState({
        ...minimalRestore,
        importedPoints: [],
      });
      expect(model.getScatterPointsForExport()).toHaveLength(0);
      expect(model.getSelectionState().activePoint).toBeNull();
    } finally {
      model.dispose();
    }
  });

  it("round-trips zeta parameters via restoreSerializableState", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      model.restoreSerializableState({
        ...minimalRestore,
        sigma: 0.25,
        index: 15,
        drawMode: "bisectorLink",
        allRemaindersVisible: true,
      });
      const state = model.getSerializableState();
      expect(state.sigma).toBe(0.25);
      expect(state.index).toBe(15);
      expect(state.drawMode).toBe("bisectorLink");
      expect(state.allRemaindersVisible).toBe(true);
    } finally {
      model.dispose();
    }
  });

  it("defaults Color links to Bisector and shows the 1 − σ forward spiral only when Symmetry axis ie^{iψ/2} is on and σ ≠ 1/2", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      const initial = model.getSerializableState();
      expect(initial.colorLinks).toBe(1);
      expect(initial.showSymmetryAxis).toBe(false);
      expect(model.isSymmetricForwardDisplayed()).toBe(false);
      expect(model.isSymmetryAxisDisplayed()).toBe(false);

      // Moving off σ = 1/2 while symmetry toggle is off must NOT show the other spiral.
      model.setCriticalStripPosition(10.35, 0.3);
      expect(model.isSymmetricForwardDisplayed()).toBe(false);
      expect(model.isSymmetryAxisDisplayed()).toBe(false);
      expect(model.getBisectorPointRaysCount()).toBe(0);

      const sections = model.getToolboxContributions(createTestToolboxContext(model));
      const spiralDisplay = sections.find((s) => s.id === "zeta-display");
      expect(spiralDisplay?.title).toBe("Spiral display");
      const controls = spiralDisplay?.controls ?? [];

      const colorLinksCtrl = controls.find((c) => c.id === "color-links");
      expect(colorLinksCtrl?.kind).toBe("option-toggle");
      if (colorLinksCtrl?.kind === "option-toggle") {
        expect(colorLinksCtrl.value).toBe(1);
        expect(colorLinksCtrl.options[1]?.label).toBe("Bisector");
      }

      const symAxisCtrl = controls.find((c) => c.id === "show-symmetry-axis");
      expect(symAxisCtrl?.kind).toBe("toggle");
      if (symAxisCtrl?.kind === "toggle") {
        expect(symAxisCtrl.label).toBe("Symmetry axis ie^{iψ/2}");
        expect(symAxisCtrl.value).toBe(false);
        symAxisCtrl.onChange(true);
      }
      expect(model.isSymmetryAxisDisplayed()).toBe(true);
      expect(model.isSymmetricForwardDisplayed()).toBe(true);
      expect(model.getBisectorPointRaysCount()).toBe(2);
      expect(model.getSerializableState().showSymmetryAxis).toBe(true);

      // At σ = 1/2 with symmetry toggle on, axis stays visible while duplicate spiral hides.
      model.setCriticalStripPosition(10.35, 0.5);
      expect(model.isSymmetryAxisDisplayed()).toBe(true);
      expect(model.isSymmetricForwardDisplayed()).toBe(false);
      expect(model.getBisectorPointRaysCount()).toBe(0);

      // Turning symmetry toggle off while σ ≠ 1/2 removes both the axis and the other spiral.
      model.setCriticalStripPosition(10.35, 0.3);
      expect(model.isSymmetricForwardDisplayed()).toBe(true);
      if (symAxisCtrl?.kind === "toggle") {
        symAxisCtrl.onChange(false);
      }
      expect(model.isSymmetryAxisDisplayed()).toBe(false);
      expect(model.isSymmetricForwardDisplayed()).toBe(false);
      expect(model.getBisectorPointRaysCount()).toBe(0);
    } finally {
      model.dispose();
    }
  });

  it("exposes the Show B₁*(½+it)/f(½+it) toggle in N* Targets and round-trips its state", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      expect(model.getSerializableState().showB1StarOverF).toBe(false);

      const sections = model.getToolboxContributions(createTestToolboxContext(model));
      const nStarSection = sections.find((s) => s.id === "n-star-targets");
      expect(nStarSection?.title).toBe("N* Targets");
      const controls = nStarSection?.controls ?? [];
      const ctrl = controls.find((c) => c.id === "show-b1-star-over-f");
      expect(ctrl?.kind).toBe("toggle");
      if (ctrl?.kind === "toggle") {
        expect(ctrl.label).toBe("Show B₁*(½+it)/f(½+it)");
        expect(ctrl.value).toBe(false);
        ctrl.onChange(true);
      }
      expect(model.getSerializableState().showB1StarOverF).toBe(true);

      model.restoreSerializableState({
        ...minimalRestore,
        showB1StarOverF: false,
      });
      expect(model.getSerializableState().showB1StarOverF).toBe(false);
    } finally {
      model.dispose();
    }
  });

  it("starts Spiral display open and every other accordion closed", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      const accordions = model
        .getToolboxContributions(createTestToolboxContext(model))
        .filter((section) => section.bare !== true);
      expect(accordions.map((section) => section.id)).toContain("zeta-display");
      for (const section of accordions) {
        expect({ id: section.id, collapsed: section.defaultCollapsed === true }).toEqual({
          id: section.id,
          collapsed: section.id !== "zeta-display",
        });
      }
    } finally {
      model.dispose();
    }
  });

  it("orders the accordions with a big space between misc toggles and the rest", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      const accordions = model
        .getToolboxContributions(createTestToolboxContext(model))
        .filter((section) => section.bare !== true);
      expect(accordions.map((section) => section.title)).toEqual([
        "zeros and zeta champions",
        "Spiral display",
        "Remainders",
        "Basic Targets",
        "N* Targets",
        "yin yang",
        "misc toggles",
        "L Functions",
        "General Hurwitz machine",
        "perp through H/2",
        "hurwitz formula",
        "AK Targets",
        "Exponential-sum spirals",
        "origin plots",
        "Misc",
      ]);
      const spacedTitles = accordions
        .filter((section) => section.spaceBefore === true)
        .map((section) => section.title);
      expect(spacedTitles).toEqual(["L Functions"]);
    } finally {
      model.dispose();
    }
  });

  it("puts the zeros, thick champions and thin champions sliders in zeros and zeta champions", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      const section = model
        .getToolboxContributions(createTestToolboxContext(model))
        .find((s) => s.id === "zeros-and-champions");
      expect(section?.controls?.map((control) => control.id)).toEqual([
        "zeros-slider",
        "champions-slider",
        "thin-champions-slider",
      ]);
    } finally {
      model.dispose();
    }
  });

  it("puts the αₙ = −t ln n toggle first in misc toggles and marks the first 20 links", () => {
    const model = new MainWorkspaceModel();
    try {
      model.initialize();
      model.setCriticalStripPosition(10.35, 0.5);
      const miscToggles = model
        .getToolboxContributions(createTestToolboxContext(model))
        .find((section) => section.id === "misc-toggles");
      const toggle = miscToggles?.controls?.[0];
      expect(toggle?.kind).toBe("toggle");
      if (toggle?.kind === "toggle") {
        expect(toggle.label).toBe("αₙ = −t ln n");
        expect(toggle.value).toBe(false);
        expect(model.getLinkAngleMarkCount()).toBe(0);

        toggle.onChange(true);
        expect(model.getLinkAngleMarkCount()).toBe(20);

        // At T = 1 the forward spiral has only 4 links.
        model.setCriticalStripPosition(1, 0.5);
        expect(model.getLinkAngleMarkCount()).toBe(4);

        toggle.onChange(false);
        expect(model.getLinkAngleMarkCount()).toBe(0);
      }
    } finally {
      model.dispose();
    }
  });
});
