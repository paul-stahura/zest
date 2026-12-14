import { ZeroSetRegionPopup } from "@/features/zeros-of-f/layers/zeroSetRegionPopup";

function canvasInPage(width: number, height: number): HTMLCanvasElement {
  const parent = document.createElement("div");
  const canvas = document.createElement("canvas");
  Object.defineProperty(canvas, "clientWidth", { value: width });
  Object.defineProperty(canvas, "clientHeight", { value: height });
  parent.appendChild(canvas);
  document.body.appendChild(parent);
  return canvas;
}

function popupElement(canvas: HTMLCanvasElement): HTMLDivElement {
  const element = canvas.parentElement?.querySelector("div");
  if (!(element instanceof HTMLDivElement)) throw new Error("popup was not added beside the canvas");
  return element;
}

describe("ZeroSetRegionPopup", () => {
  it("shows the checkbox label and zero count below and right of the cursor", () => {
    const canvas = canvasInPage(800, 600);
    const popup = new ZeroSetRegionPopup();
    popup.show(canvas, 100, 80, "AK zeros T=19999.5 to 25000.5", 169162);
    const element = popupElement(canvas);
    expect(element.textContent).toBe("AK zeros T=19999.5 to 25000.5\n169,162 zeros");
    expect(element.style.display).toBe("block");
    expect(element.style.left).toBe("114px");
    expect(element.style.top).toBe("94px");
    expect(element.style.transform).toBe("translate(0, 0)");
    popup.dispose();
  });

  it("flips above and left of the cursor past the middle of the canvas", () => {
    const canvas = canvasInPage(800, 600);
    const popup = new ZeroSetRegionPopup();
    popup.show(canvas, 700, 500, "main zeros", 204243);
    const element = popupElement(canvas);
    expect(element.style.left).toBe("686px");
    expect(element.style.top).toBe("486px");
    expect(element.style.transform).toBe("translate(-100%, -100%)");
    popup.dispose();
  });

  it("hides without removing, and dispose removes it", () => {
    const canvas = canvasInPage(800, 600);
    const popup = new ZeroSetRegionPopup();
    popup.show(canvas, 10, 10, "main zeros", 204243);
    popup.hide();
    expect(popupElement(canvas).style.display).toBe("none");
    popup.dispose();
    expect(canvas.parentElement?.querySelector("div")).toBeNull();
  });
});
