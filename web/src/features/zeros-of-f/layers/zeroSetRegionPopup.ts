import { backdropCss, inkCss } from "@/features/zeros-of-f/colorTheme";

/** Gap between the cursor and the popup's nearest corner, in CSS pixels. */
const CURSOR_GAP_PX = 14;

/**
 * Checkbox label and zero count of the unchecked set under the cursor.
 * A DOM node beside the canvas, like the zero hover label, so the text
 * stays one size while σ and T zoom.
 */
export class ZeroSetRegionPopup {
  private element: HTMLDivElement | null = null;

  /**
   * Show the label next to the cursor, on whichever side of it faces the
   * middle of the canvas so the text is not cut off at an edge.
   */
  public show(
    canvas: HTMLCanvasElement,
    cssX: number,
    cssY: number,
    label: string,
    count: number,
  ): void {
    const element = this.ensureElement(canvas);
    if (element === null) return;
    element.textContent = `${label}\n${count.toLocaleString()} zeros`;
    const flipX = cssX > canvas.clientWidth / 2;
    const flipY = cssY > canvas.clientHeight / 2;
    element.style.left = `${cssX + (flipX ? -CURSOR_GAP_PX : CURSOR_GAP_PX)}px`;
    element.style.top = `${cssY + (flipY ? -CURSOR_GAP_PX : CURSOR_GAP_PX)}px`;
    element.style.transform = `translate(${flipX ? "-100%" : "0"}, ${flipY ? "-100%" : "0"})`;
    element.style.display = "block";
  }

  public hide(): void {
    if (this.element !== null) this.element.style.display = "none";
  }

  public dispose(): void {
    this.element?.remove();
    this.element = null;
  }

  private ensureElement(canvas: HTMLCanvasElement): HTMLDivElement | null {
    if (this.element !== null) return this.element;
    const parent = canvas.parentElement;
    if (parent === null) return null;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    const element = document.createElement("div");
    element.style.position = "absolute";
    element.style.pointerEvents = "none";
    element.style.whiteSpace = "pre";
    element.style.font = "12px/1.4 system-ui, sans-serif";
    element.style.color = inkCss(1);
    element.style.background = backdropCss(0.92, "11, 13, 18");
    element.style.border = `1px solid ${inkCss(0.6)}`;
    element.style.borderRadius = "3px";
    element.style.padding = "4px 7px";
    element.style.display = "none";
    element.style.zIndex = "3";
    parent.appendChild(element);
    this.element = element;
    return element;
  }
}
