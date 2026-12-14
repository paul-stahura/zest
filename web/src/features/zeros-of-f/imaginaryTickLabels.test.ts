import {
  formatScientific,
  imaginaryTickLabels,
  scientificTickLabels,
} from "@/features/zeros-of-f/imaginaryTickLabels";

describe("imaginary-units tick labels", () => {
  it("writes a value as X.XX × 10 to a superscript power", () => {
    expect(formatScientific(63461.2, 2)).toBe("6.35 × 10⁴");
    expect(formatScientific(1.2723e12, 2)).toBe("1.27 × 10¹²");
    expect(formatScientific(0.0694, 2)).toBe("6.94 × 10⁻²");
    expect(formatScientific(-63461.2, 2)).toBe("−6.35 × 10⁴");
  });

  it("carries a mantissa that rounds up to 10 into the power, and writes zero as 0", () => {
    expect(formatScientific(9.996, 2)).toBe("1.00 × 10¹");
    expect(formatScientific(0, 2)).toBe("0");
  });

  it("keeps two decimals while neighbouring ticks read differently", () => {
    const labels: string[] = scientificTickLabels([0, 1.5708e10, 6.2832e10]);
    expect(labels).toEqual(["0", "1.57 × 10¹⁰", "6.28 × 10¹⁰"]);
  });

  it("gives every tick more decimals once two neighbours would read the same", () => {
    const labels: string[] = scientificTickLabels([12724000000, 12724000056, 12724000113]);
    expect(labels).toEqual(["1.272400000 × 10¹⁰", "1.272400006 × 10¹⁰", "1.272400011 × 10¹⁰"]);
  });

  it("labels ticks at index T with t = I(T), and the T = 0 tick with 0 even when it is −0", () => {
    const labels: string[] = imaginaryTickLabels([-0, 1, 20, 100, 450000]);
    expect(labels).toEqual(["0", "1.36 × 10¹", "2.64 × 10³", "6.35 × 10⁴", "1.27 × 10¹²"]);
  });

  it("tells apart ticks 0.0001 apart in T near T = 45001", () => {
    const labels: string[] = imaginaryTickLabels([45001, 45001.0001, 45001.0002]);
    expect(labels).toEqual(["1.272429849 × 10¹⁰", "1.272429855 × 10¹⁰", "1.272429860 × 10¹⁰"]);
  });
});
