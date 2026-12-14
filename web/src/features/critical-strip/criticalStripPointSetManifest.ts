export type ManifestEntry = {
  id: string;
  filename: string;
  /** Checkbox text. `_{...}` marks a subscript, as in LaTeX; see `labelParts`. */
  label: string;
  /**
   * Checkbox text color. Must equal the `#@color` header of `filename`, which is
   * what the strip draws the dots with, so the label matches its dots.
   */
  color: string;
};

/** A run of checkbox label text, drawn as a subscript when `subscript` is true. */
export type LabelPart = { text: string; subscript: boolean };

/**
 * Splits a checkbox label into plain and subscript runs, so "Σ_{1}+R_{1ps}"
 * is drawn as Σ with subscript 1 and R with subscript 1ps. Only the braced form
 * is markup: a bare underscore, as in "f_L", stays literal text.
 */
export function labelParts(label: string): LabelPart[] {
  return label
    .split(/_\{([^}]*)\}/)
    .map((text, i) => ({ text, subscript: i % 2 === 1 }))
    .filter((part) => part.text !== "");
}

/** The strip panel's point-set dropdowns, one inner array per row, left to right. */
export const POINT_SET_GROUP_ROWS = [
  ["zeros", "loci", "angles"],
  ["champs", "misc"],
] as const;
export type PointSetGroup = (typeof POINT_SET_GROUP_ROWS)[number][number];
export const POINT_SET_GROUPS: PointSetGroup[] = POINT_SET_GROUP_ROWS.flat();

/** The checkboxes in each dropdown, top to bottom. */
export const CRITICAL_STRIP_GROUPS: Record<PointSetGroup, ManifestEntry[]> = {
  zeros: [
    { id: "00-zeta-zeros",         filename: "00 Zeta Zeros.csv",                              label: "ζ(s)",                                         color: "#FF00FF" },
    { id: "02-rps1-zeros-full",    filename: "02 Rps1 Zeros [T0-40 σ-9to10].csv",             label: "B_{1}=Σ_{1}+R_{1ps} = 0",                       color: "#00e5ff" },
    { id: "02-rps1-zetas-full",    filename: "02 Rps1 Zetas [T0-40 σ-9to10].csv",             label: "B_{1}=Σ_{1}+R_{1ps} = ζ(s)",                    color: "#ff0000" },
    { id: "02-rak1-zeros-full",    filename: "02 Rak1 Zeros [T0-40 σ-9to10].csv",             label: "f(s)=Σ_{1}+R_{1ak} = 0",                        color: "#ffffff" },
    { id: "02-rak1-zetas-full",    filename: "02 Rak1 Zetas [T0-40 σ-9to10].csv",             label: "f(s)=Σ_{1}+R_{1ak} = ζ(s)",                     color: "#ff0000" },
    { id: "96-fl-zeros",           filename: "96 zeros of f_L(s).csv",                        label: "f_{L}(s)",                                      color: "#e6b84d" },
  ],
  loci: [
    { id: "01b-b1-star-loci",      filename: "01b B1star (G) Loci [T0-20].csv",                label: "B1* aka Levinson's G",                         color: "#0aa6a6" },
    { id: "10-zps-equal-legs",     filename: "10 Zps Equal Leg Lengths [1-20].csv",           label: "B_{1}=Σ_{1}+R_{1ps} equal legs",                color: "#FF8800" },
    { id: "11-zps-equal-025-075",  filename: "11 Zps Equal Leg Length at 0.25 0.75 [1-20].csv", label: "Σ_{1}+R_{1ps} equal legs poles at 1/4, 3/4",  color: "#ff5100" },
    { id: "90-r-equal-legs",       filename: "90 R Equal Legs.csv",                           label: "Σ_{1}+R/2 equal legs",                          color: "#FAF60C" },
    { id: "91-rak-equal-legs",     filename: "91 Rak Equal Legs.csv",                         label: "f(s)=Σ_{1}+R_{1ak} equal legs",                 color: "#D154FA" },
    { id: "92-sums-equal-legs",    filename: "92 Sums Equal Legs.csv",                        label: "Σ_{1} and Σ_{2} equal legs",                    color: "#9FD5FA" },
    { id: "93-rps-to-rak",         filename: "93 RpsToRak Equal Legs.csv",                    label: "RpsToRak Equal Legs",                           color: "#802EF0" },
  ],
  angles: [
    { id: "04-zak-leg-angle-pi",   filename: "04 Zak Leg Angle = PI [σ5].csv",                label: "Zak Leg Angle = PI [σ5]",                       color: "#b65dd9" },
    { id: "05-zak-leg-angle-zero", filename: "05 Zak Leg Angle = Zero [σ5].csv",              label: "Zak Leg Angle = Zero [σ5]",                     color: "#5F94DE" },
    { id: "12-zps-leg-angle-pi",   filename: "12 Zps Leg Angle = PI [1-20].csv",              label: "Zps Leg Angle = PI [1-20]",                     color: "#0D7A16" },
    { id: "13-zps-leg-angle-zero", filename: "13 Zps Leg Angle = Zero [1-11].csv",            label: "Zps Leg Angle = Zero [1-11]",                   color: "#955DE0" },
    { id: "50-theta2-05",          filename: "50 Theta2 σ = 0.5.csv",                         label: "θ_{2} σ = 0.5",                                 color: "rgba(255, 0, 0, 0.5)" },
    { id: "51-theta2-05-minmax",   filename: "51 Theta2 σ = 0.5, Local Min and Max.csv",      label: "θ_{2} σ = 0.5 Local Min/Max",                   color: "#8800FF" },
    { id: "58-theta2-b1star-05",   filename: "58 Theta2 B1star σ = 0.5.csv",                  label: "θ_{2} B_{1}* σ = 1/2",                          color: "#a6e22e" },
    { id: "52-theta2-025",         filename: "52 Theta2 σ = 0.25.csv",                        label: "θ_{2} σ = 0.25",                                color: "#5700FF" },
    { id: "53-theta2-0125",        filename: "53 Theta2 σ = 0.125.csv",                       label: "θ_{2} σ = 0.125",                               color: "#004FFF" },
    { id: "54-theta2-0375",        filename: "54 Theta2 σ = 0.375.csv",                       label: "θ_{2} σ = 0.375",                               color: "#AC00FF" },
    { id: "56-theta2-0-or-1",      filename: "56 Theta2 σ = 0 or 1.csv",                      label: "θ_{2} σ = 0 or 1",                              color: "#00FFFF" },
    { id: "57-theta1-05",          filename: "57 Theta1 σ = 0.5.csv",                         label: "θ_{1} σ = 0.5",                                 color: "rgba(80, 140, 255, 0.5)" },
  ],
  champs: [
    { id: "01a-champions",         filename: "champions_149_with_precise_T.csv",               label: "Thick Zeta Champions",                         color: "#ff5252" },
    { id: "01a-thin-champions",    filename: "thin_champions_38_with_precise_T.csv",           label: "Thin Zeta Champions",                          color: "#00ff66" },
    { id: "01b-gram-champions",    filename: "01b Gram Champions.csv",                         label: "Gram Champions",                               color: "#ffd700" },
  ],
  misc: [
    { id: "00-z-prime-bump-tops",  filename: "03 Z prime bump tops [T0-100].csv",             label: "Z′(I(T))=0, Z(I(T))Z″(I(T))<0",               color: "#5ce1ff" },
    { id: "01-gram-points",        filename: "01 Gram Points.csv",                             label: "Gram Points",                                  color: "#ff78b7" },
    { id: "01b-diophantine-grid",  filename: "02 Diophantine Grid.csv",                        label: "Diophantine Grid p=2",                         color: "#ffd166" },
    { id: "01c-diophantine-2-3",   filename: "02b Diophantine Grid p2-3.csv",                  label: "Diophantine Grid p=2,3",                       color: "#9b59ff" },
    { id: "01d-diophantine-2-3-5", filename: "02c Diophantine Grid p2-3-5.csv",                label: "Diophantine Grid p=2,3,5",                     color: "#3df0c5" },
    { id: "01e-diophantine-2-3-5-7-11", filename: "02d Diophantine Grid p2-3-5-7-11.csv",      label: "Diophantine Grid p=2,3,5,7,11",                color: "#ffa050" },
  ],
};

export const CRITICAL_STRIP_MANIFEST: ManifestEntry[] = POINT_SET_GROUPS.flatMap(
  group => CRITICAL_STRIP_GROUPS[group],
);
