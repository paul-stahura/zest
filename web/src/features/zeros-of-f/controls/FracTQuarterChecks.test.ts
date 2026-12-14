import { fracTQuarterLabelColor } from "@/features/zeros-of-f/controls/FracTQuarterChecks";

describe("fracTQuarterLabelColor", () => {
  it("uses each quarter's primary color on the black backdrop", () => {
    expect(fracTQuarterLabelColor(0.125, "stark", "black")).toBe("#ff0000");
    expect(fracTQuarterLabelColor(0.375, "stark", "black")).toBe("#ffff00");
    expect(fracTQuarterLabelColor(0.625, "stark", "black")).toBe("#0080ff");
    expect(fracTQuarterLabelColor(0.875, "stark", "black")).toBe("#00ff33");
  });

  it("uses each quarter's primary color on the white backdrop", () => {
    expect(fracTQuarterLabelColor(0.125, "stark", "white")).toBe("#f0141e");
    expect(fracTQuarterLabelColor(0.375, "stark", "white")).toBe("#f7a600");
    expect(fracTQuarterLabelColor(0.625, "stark", "white")).toBe("#0066ff");
    expect(fracTQuarterLabelColor(0.875, "stark", "white")).toBe("#00b140");
  });

  it("uses the fade color on each quarter's lower mark, made readable on white", () => {
    expect(fracTQuarterLabelColor(0.125, "fade", "black")).toBe("#0040ff");
    expect(fracTQuarterLabelColor(0.375, "fade", "black")).toBe("#ff0000");
    expect(fracTQuarterLabelColor(0.625, "fade", "black")).toBe("#ffff00");
    expect(fracTQuarterLabelColor(0.875, "fade", "black")).toBe("#00ff00");
    expect(fracTQuarterLabelColor(0.625, "fade", "white")).toBe("#f7a600");
    expect(fracTQuarterLabelColor(0.875, "fade", "white")).toBe("#009d00");
  });
});
