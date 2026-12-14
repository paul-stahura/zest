import { DHAT_T_MAX, DHAT_T_MIN } from "@/features/dhat-vs-frac-t/dhatVsFracTMath";
import { DhatVsFracTModel } from "@/features/dhat-vs-frac-t/dhatVsFracTModel";
import { visualizationDefinitions } from "@/registry/visualizationRegistry";
import type { ToolboxContext } from "@/shared/visualization/contracts";

describe("DhatVsFracTModel and registry placement", () => {
  it("registers 'd^ vs {T}' immediately after 'joint-angles'", () => {
    const jointIdx = visualizationDefinitions.findIndex((d) => d.id === "joint-angles");
    expect(jointIdx).toBeGreaterThanOrEqual(0);
    const nextTab = visualizationDefinitions[jointIdx + 1];
    expect(nextTab).toBeDefined();
    expect(nextTab?.id).toBe("dhat-vs-frac-t");
    expect(nextTab?.title).toBe("d^ vs {T}");
  });

  it("supports T up to 200, labels real-part control with Greek σ, and round-trips serializable state", () => {
    const model = new DhatVsFracTModel();
    model.initialize();

    let notifications = 0;
    const unsubscribe = model.subscribe(() => {
      notifications += 1;
    });

    expect(DHAT_T_MIN).toBe(1);
    expect(DHAT_T_MAX).toBe(200);

    model.setUnitT(200);
    expect(model.getState().unitT).toBe(200);

    model.setUnitT(999);
    expect(model.getState().unitT).toBe(200);

    model.setSigma(-7.25);
    model.setWindowMode("q1");
    model.toggleSeries("asymp");
    expect(notifications).toBeGreaterThanOrEqual(4);

    const saved = model.getSerializableState();
    const restored = new DhatVsFracTModel();
    restored.initialize();
    restored.restoreSerializableState(saved);
    expect(restored.getState()).toEqual({
      sigma: -7.25,
      sigmaMin: -10,
      sigmaMax: 1,
      sigmaStep: 0.05,
      unitT: 200,
      windowMode: "q1",
      visible: { d1: true, d2: true, asymp: false, lim: true },
    });

    // Malformed payloads are ignored safely without corrupting state.
    restored.restoreSerializableState({ unitT: Number.NaN, windowMode: "invalid", sigma: "bad" });
    expect(restored.getState().unitT).toBe(200);
    expect(restored.getState().windowMode).toBe("q1");

    const ctx: ToolboxContext = {
      correlationId: "test-corr",
      visualizationId: "dhat-vs-frac-t",
      visualizationModel: restored,
      exportContext: {
        correlationId: "test-corr",
        visualizationId: "dhat-vs-frac-t",
        visualizationModel: restored,
        getSerializableState: () => restored.getSerializableState(),
      },
      selectionState: restored.getSelectionState(),
      requestToolboxRefresh: () => undefined,
    };
    const sections = restored.getToolboxContributions(ctx);
    const controls = sections[0]?.controls ?? [];
    const sigmaControl = controls.find((c) => c.id === "sigma");
    const tControl = controls.find((c) => c.id === "unit-T");
    expect(sigmaControl?.kind).toBe("range-slider");
    if (sigmaControl?.kind === "range-slider") {
      expect(sigmaControl.label).toBe("σ");
    }
    expect(tControl?.kind).toBe("range-slider");
    if (tControl?.kind === "range-slider") {
      expect(tControl.max).toBe(200);
    }

    unsubscribe();
    model.dispose();
    restored.dispose();
  });
});
