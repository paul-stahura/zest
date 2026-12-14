import { B1StarOverFModel } from "@/features/b1-star-over-f/b1StarOverFModel";
import { B1StarOverFViewport } from "@/features/b1-star-over-f/B1StarOverFViewport";
import type { VisualizationRouteModule } from "@/shared/visualization/contracts";

/**
 * Lazy-loaded visualization route module for the `B₁* / f` Argand-plane tab.
 */
export const visualizationRouteModule: VisualizationRouteModule = {
  id: "b1-star-over-f",
  title: "B₁*/f",
  routePath: "/b1-star-over-f",
  createModel: () => new B1StarOverFModel(),
  ViewportView: B1StarOverFViewport,
  getToolSections: (ctx) => ctx.visualizationModel.getToolboxContributions?.(ctx) ?? [],
};
