import type { VisualizationRouteModule } from "@/shared/visualization/contracts";

export type VisualizationDefinition = {
  id: string;
  title: string;
  routePath: string;
  load: () => Promise<{ visualizationRouteModule: VisualizationRouteModule }>;
};

/**
 * Top-level visualization registry: add a feature folder + lazy loader entry to expose a new tab.
 */
export const visualizationDefinitions: VisualizationDefinition[] = [
  {
    id: "main-workspace",
    title: "Main",
    routePath: "/",
    load: async () => import("@/features/main-workspace/mainWorkspaceRoute"),
  },
  {
    id: "links",
    title: "Links",
    routePath: "/links",
    load: async () => import("@/features/links/linksRoute"),
  },
  {
    id: "zeros-of-f",
    title: "Zeros of f",
    routePath: "/zeros-of-f",
    load: async () => import("@/features/zeros-of-f/zerosOfFRoute"),
  },
  {
    id: "joint-angles",
    title: "Joint Angles",
    routePath: "/joint-angles",
    load: async () => import("@/features/joint-angles/jointAnglesRoute"),
  },
  {
    id: "dhat-vs-frac-t",
    title: "d^ vs {T}",
    routePath: "/dhat-vs-frac-t",
    load: async () => import("@/features/dhat-vs-frac-t/dhatVsFracTRoute"),
  },
  {
    id: "b1-star-over-f",
    title: "B₁*/f",
    routePath: "/b1-star-over-f",
    load: async () => import("@/features/b1-star-over-f/b1StarOverFRoute"),
  },
  {
    id: "zeta-log-deriv",
    title: "ζ′/ζ",
    routePath: "/zeta-log-deriv",
    load: async () => import("@/features/zeta-log-deriv/zetaLogDerivRoute"),
  },
  {
    id: "quasicrystal",
    title: "quasicrystal",
    routePath: "/quasicrystal",
    load: async () => import("@/features/quasicrystal/quasicrystalRoute"),
  },
];
