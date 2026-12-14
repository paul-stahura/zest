import { DhatVsFracTModel } from "@/features/dhat-vs-frac-t/dhatVsFracTModel";
import { DhatVsFracTViewport } from "@/features/dhat-vs-frac-t/DhatVsFracTViewport";
import type { VisualizationRouteModule } from "@/shared/visualization/contracts";

export const visualizationRouteModule: VisualizationRouteModule = {
  id: "dhat-vs-frac-t",
  title: "d^ vs {T}",
  routePath: "/dhat-vs-frac-t",
  createModel: () => new DhatVsFracTModel(),
  ViewportView: DhatVsFracTViewport,
  getToolSections: (ctx) => ctx.visualizationModel.getToolboxContributions?.(ctx) ?? [],
};
