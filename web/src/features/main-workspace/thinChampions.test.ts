import { THIN_CHAMPIONS } from "@/features/main-workspace/thinChampions";
import { indexToImag } from "@/shared/math/zetaEms";

describe("THIN_CHAMPIONS", () => {
  it("puts each T at its certified t to within 1e-13 relative", () => {
    for (const { t, T } of THIN_CHAMPIONS) {
      expect(Math.abs(indexToImag(T, false) - t)).toBeLessThan(1e-13 * t);
    }
  });
});
