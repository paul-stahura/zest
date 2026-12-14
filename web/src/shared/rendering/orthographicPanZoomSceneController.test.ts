import {
  OrthographicPanZoomSceneController,
  resolveWheelZoomAxes,
} from "@/shared/rendering/orthographicPanZoomSceneController";

describe("resolveWheelZoomAxes", () => {
  it("zooms both axes on a plain wheel in both-mode", () => {
    expect(resolveWheelZoomAxes("both", false, false)).toEqual({ xOnly: false, yOnly: false });
  });

  it("zooms only T on a plain wheel in y-mode", () => {
    expect(resolveWheelZoomAxes("y", false, false)).toEqual({ xOnly: false, yOnly: true });
  });

  it("lets Shift zoom σ even in y-mode", () => {
    expect(resolveWheelZoomAxes("y", true, false)).toEqual({ xOnly: true, yOnly: false });
  });
});

describe("render origin", () => {
  it("keeps reported bounds absolute while the GPU frustum sits on the anchor", () => {
    const controller = new OrthographicPanZoomSceneController();
    controller.setPan(0, 100);
    const logical = controller.getCameraBounds();
    controller.setRenderOriginY(100);
    expect(controller.getCameraBounds()).toEqual(logical);
    expect(controller.getPanY()).toBe(100);
    const center = controller.projectWorldToCss(0, 0, 0);
    expect(center.x).toBeCloseTo(0.5, 5);
    expect(center.y).toBeCloseTo(0.5, 5);
    controller.dispose();
  });
});
