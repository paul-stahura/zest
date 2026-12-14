import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import { OverlaySetsPanel } from "@/features/zeros-of-f/controls/OverlaySetsPanel";
import { DEFAULT_STATE, type DisplayControlsState } from "@/features/zeros-of-f/types";
import {
  ABOVE_CURVE_COUNT,
  AK_FS_ZERO_ROWS,
  MAIN_ZEROS_COUNT,
  OVERLAY_ROW_IDS,
  PACKED_OVERLAY_ROW_COUNTS,
  akFsZeroPatch,
  overlayRowPatch,
} from "@/features/zeros-of-f/overlaySets";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  configurable: true,
  value: true,
});

type Rendered = { host: HTMLDivElement; root: Root };

const ALL_SETS_OFF: DisplayControlsState = {
  ...DEFAULT_STATE.display,
  showMainZeros: false,
  showAboveCurveZeros: false,
};

const ALL_SETS_ON: DisplayControlsState = {
  ...DEFAULT_STATE.display,
  showMainZeros: true,
  showAboveCurveZeros: true,
  ...OVERLAY_ROW_IDS.reduce<Partial<DisplayControlsState>>((patch, id) => ({ ...patch, ...overlayRowPatch(id, true) }), {}),
  ...AK_FS_ZERO_ROWS.reduce<Partial<DisplayControlsState>>((patch, row) => ({ ...patch, ...akFsZeroPatch(row.flag, true) }), {}),
};

async function renderPanel(
  display: DisplayControlsState,
  onDisplayChange: (patch: Partial<DisplayControlsState>) => void,
): Promise<Rendered> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <OverlaySetsPanel display={display} counts={PACKED_OVERLAY_ROW_COUNTS} onDisplayChange={onDisplayChange} />,
    );
  });
  return { host, root };
}

async function unmount({ host, root }: Rendered): Promise<void> {
  await act(async () => {
    root.unmount();
  });
  host.remove();
}

function cells(host: HTMLElement): HTMLLabelElement[] {
  return [...host.querySelectorAll<HTMLLabelElement>("label.zof-overlay-sets-cell")];
}

function sigmaText(cell: HTMLLabelElement): string {
  return cell.querySelector(".zof-overlay-sets-text")?.firstElementChild?.textContent ?? "";
}

function countOf(cell: HTMLLabelElement): number {
  const digits = (cell.querySelector(".zof-overlay-sets-count")?.textContent ?? "").replace(/\D/g, "");
  return Number.parseInt(digits, 10);
}

function cellWithSigma(host: HTMLElement, sigma: string): HTMLLabelElement | undefined {
  return cells(host).find((cell) => sigmaText(cell) === sigma);
}

/** The T range written at the start of the cell's row. */
function rowTOf(cell: HTMLLabelElement): string {
  let element: Element | null = cell.previousElementSibling;
  while (element !== null && !element.classList.contains("zof-overlay-sets-t")) {
    element = element.previousElementSibling;
  }
  return element?.textContent ?? "";
}

function checkedCount(host: HTMLElement): number {
  return cells(host).filter((cell) => cell.querySelector("input")?.checked === true).length;
}

function flagsTurnedOn(patch: Partial<DisplayControlsState>): string[] {
  return Object.entries(patch)
    .filter(([, value]) => value === true)
    .map(([flag]) => flag);
}

describe("OverlaySetsPanel", () => {
  it("has a checkbox for every zero set of the old list, each turning on a different set", async () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const rendered: Rendered = await renderPanel(ALL_SETS_OFF, onDisplayChange);

    await act(async () => {
      for (const cell of cells(rendered.host)) cell.querySelector("input")?.click();
    });
    const turnedOn: string[] = onDisplayChange.mock.calls.flatMap(([patch]) => flagsTurnedOn(patch));
    const expected: string[] = [
      "showMainZeros",
      "showAboveCurveZeros",
      ...OVERLAY_ROW_IDS.flatMap((id) => flagsTurnedOn(overlayRowPatch(id, true))),
      ...AK_FS_ZERO_ROWS.flatMap((row) => flagsTurnedOn(akFsZeroPatch(row.flag, true))),
    ];
    expect(onDisplayChange).toHaveBeenCalledTimes(expected.length);
    expect([...turnedOn].sort()).toEqual([...expected].sort());

    await unmount(rendered);
  });

  it("shows every set's zero count, adding up to the old list's total", async () => {
    const rendered: Rendered = await renderPanel(ALL_SETS_OFF, () => undefined);

    const total: number = cells(rendered.host).reduce((sum, cell) => sum + countOf(cell), 0);
    const expected: number = MAIN_ZEROS_COUNT
      + ABOVE_CURVE_COUNT
      + OVERLAY_ROW_IDS.reduce((sum, id) => sum + PACKED_OVERLAY_ROW_COUNTS[id], 0)
      + AK_FS_ZERO_ROWS.reduce((sum, row) => sum + row.count, 0);
    expect(total).toBe(expected);

    await unmount(rendered);
  });

  it("writes bare T ranges down the left, highest first, and a σ range by each checkbox", async () => {
    const rendered: Rendered = await renderPanel(ALL_SETS_OFF, () => undefined);
    const { host } = rendered;

    const tRanges: string[] = [...host.querySelectorAll(".zof-overlay-sets-t")].map((span) => span.textContent ?? "");
    expect(tRanges[0]).toBe("434999.5-440000.5");
    expect(tRanges.at(-1)).toBe("0-398.45");
    expect(host.textContent).not.toMatch(/T=|bombus|main3|AK|t\^|sigma/);

    const found = cells(host).find((cell) => rowTOf(cell) === "44999.75-45003.5");
    expect(found === undefined ? "" : sigmaText(found)).toBe("−1 to 1");
    expect(found?.querySelector(".zof-overlay-sets-label-red")?.textContent).toBe("−1 to 1");
    const earlierMain5 = cells(host).find((cell) => rowTOf(cell) === "3949.5-3955.5");
    expect(earlierMain5?.querySelector(".zof-overlay-sets-label-red")).toBeNull();

    const t190k = cellWithSigma(host, "−5278 to −3000");
    expect(t190k === undefined ? "" : rowTOf(t190k)).toBe("189999.5-200000.5");
    expect(t190k === undefined ? 0 : countOf(t190k)).toBe(1568268);
    expect(t190k?.title).toBe("AK main3 on bombus T=189999.5 to 200000.5, σ=-1.1t^(1/3) to -3000");

    await unmount(rendered);
  });

  it("clears every checkbox from the button at the top, and checks none", async () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const rendered: Rendered = await renderPanel(ALL_SETS_ON, onDisplayChange);
    const { host, root } = rendered;

    const button = host.querySelector<HTMLButtonElement>(".zof-overlay-sets > button");
    expect(button?.textContent).toBe("Clear all");
    expect(button?.parentElement?.firstElementChild).toBe(button);
    expect(checkedCount(host)).toBe(cells(host).length);

    await act(async () => {
      button?.click();
    });
    expect(onDisplayChange).toHaveBeenCalledTimes(1);
    const patch: Partial<DisplayControlsState> = onDisplayChange.mock.calls[0]?.[0] ?? {};
    expect(flagsTurnedOn(patch)).toEqual([]);

    await act(async () => {
      root.render(
        <OverlaySetsPanel
          display={{ ...ALL_SETS_ON, ...patch }}
          counts={PACKED_OVERLAY_ROW_COUNTS}
          onDisplayChange={onDisplayChange}
        />,
      );
    });
    expect(checkedCount(host)).toBe(0);

    await unmount(rendered);
  });

  it("turns off a set that is on", async () => {
    const onDisplayChange = vi.fn<(patch: Partial<DisplayControlsState>) => void>();
    const rendered: Rendered = await renderPanel(DEFAULT_STATE.display, onDisplayChange);

    const mainZeros = cellWithSigma(rendered.host, "−543 to −50");
    expect(mainZeros === undefined ? "" : rowTOf(mainZeros)).toBe("108-4000");
    expect(mainZeros?.querySelector("input")?.checked).toBe(true);
    await act(async () => {
      mainZeros?.querySelector("input")?.click();
    });
    expect(onDisplayChange).toHaveBeenCalledWith({ showMainZeros: false });

    await unmount(rendered);
  });
});
