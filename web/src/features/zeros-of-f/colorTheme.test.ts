import {
  applyPageColorTheme,
  backdropCss,
  backdropHex,
  inkCss,
  inkHex,
  inkRgb,
  readableChannels,
  readableCss,
  readableHex,
  readableRgb,
} from "@/features/zeros-of-f/colorTheme";

describe("colorTheme", () => {
  it("keeps the near-black backdrop and white ink for black", () => {
    expect(backdropHex("black")).toBe(0x0b0d12);
    expect(inkHex("black")).toBe(0xffffff);
    expect(inkRgb("black")).toEqual([1, 1, 1]);
  });

  it("uses the light chrome's off-white surface and text color for white", () => {
    expect(backdropHex("white")).toBe(0xf4f6fa);
    expect(inkHex("white")).toBe(0x111111);
    expect(inkRgb("white")).toEqual([17 / 255, 17 / 255, 17 / 255]);
  });

  it("leaves every color alone on the black backdrop", () => {
    expect(readableHex("black", 0xffff00)).toBe(0xffff00);
    expect(readableHex("black", 0xffd24a)).toBe(0xffd24a);
    expect(readableRgb("black", 0x5aa0ff)).toEqual([90 / 255, 160 / 255, 1]);
    expect(readableCss("black", 0x00ff33)).toBe("#00ff33");
    expect(readableChannels("black", [1, 0.85, 0.2])).toEqual([1, 0.85, 0.2]);
  });

  it("darkens pale colors on the white backdrop, keeping their hue", () => {
    expect(readableHex("white", 0x00ff33)).toBe(0x009c1f);
    expect(readableHex("white", 0xff8c00)).toBe(0xca6f00);
    expect(readableHex("white", 0x00ffff)).toBe(0x009595);
    expect(readableRgb("white", 0x00ff33)).toEqual([0, 0x9c / 255, 0x1f / 255]);
    expect(readableCss("white", 0xff8c00)).toBe("#ca6f00");
    expect(readableChannels("white", [0, 1, 1])).toEqual([0, 0x95 / 255, 0x95 / 255]);
  });

  it("draws the pale golds, yellow, and lime as vivid gold and green on the white backdrop", () => {
    expect(readableHex("white", 0xffd24a)).toBe(0xf7a600);
    expect(readableHex("white", 0xf0c14b)).toBe(0xf7a600);
    expect(readableHex("white", 0xffff00)).toBe(0xf7a600);
    expect(readableChannels("white", [1, 0.85, 0.2])).toEqual([0xf7 / 255, 0xa6 / 255, 0]);
    expect(readableCss("white", 0xccff66)).toBe("#34a400");
  });

  it("keeps colors that already read on the white backdrop", () => {
    expect(readableChannels("white", [1, 0, 0])).toEqual([1, 0, 0]);
    expect(readableHex("white", 0xff0000)).toBe(0xff0000);
    expect(readableHex("white", 0x0080ff)).toBe(0x0080ff);
    expect(readableHex("white", 0x555555)).toBe(0x555555);
    expect(readableHex("white", 0x111111)).toBe(0x111111);
  });

  it("falls back to the black theme's color while no theme variable is set", () => {
    expect(inkCss(0.6)).toBe("rgba(var(--zof-ink-rgb, 255, 255, 255), 0.6)");
    expect(inkCss(1, "221, 221, 221")).toBe("rgba(var(--zof-ink-rgb, 221, 221, 221), 1)");
    expect(backdropCss(0.92, "11, 13, 18")).toBe("rgba(var(--zof-backdrop-rgb, 11, 13, 18), 0.92)");
  });

  it("turns on the light chrome and the theme variables for white, and removes them for black", () => {
    const root = document.documentElement;
    try {
      applyPageColorTheme("white");
      expect(root.classList.contains("light-theme")).toBe(true);
      expect(root.style.getPropertyValue("--zof-ink-rgb")).toBe("17, 17, 17");
      expect(root.style.getPropertyValue("--zof-backdrop-rgb")).toBe("244, 246, 250");

      applyPageColorTheme("black");
      expect(root.classList.contains("light-theme")).toBe(false);
      expect(root.style.getPropertyValue("--zof-ink-rgb")).toBe("");
      expect(root.style.getPropertyValue("--zof-backdrop-rgb")).toBe("");
    } finally {
      applyPageColorTheme("black");
    }
  });
});
