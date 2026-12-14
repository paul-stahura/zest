import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import { CriticalStripHeader } from "@/features/critical-strip/CriticalStripHeader";
import { CRITICAL_STRIP_GROUPS, labelParts } from "@/features/critical-strip/criticalStripPointSetManifest";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  configurable: true,
  value: true,
});

type Rendered = { host: HTMLDivElement; root: Root };

async function renderHeader(
  selectedSetIds: Set<string>,
  onToggleSet: (id: string) => void,
): Promise<Rendered> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <CriticalStripHeader
        totalPoints={0}
        bandsVisible={false}
        onBandsChange={() => undefined}
        spaceMode="index"
        onToggleSpaceMode={() => undefined}
        selectedSetIds={selectedSetIds}
        loadingIds={new Set()}
        onToggleSet={onToggleSet}
      />,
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

function groupButton(host: HTMLElement, group: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")]
    .find((button) => button.textContent?.startsWith(group) === true);
}

function openLists(host: HTMLElement): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>("[role='group']")];
}

function plainText(label: string): string {
  return labelParts(label).map((part) => part.text).join("");
}

function labelColor(host: HTMLElement, text: string): string | undefined {
  return [...host.querySelectorAll<HTMLLabelElement>("label")]
    .find((label) => label.textContent === text)
    ?.style.color;
}

describe("CriticalStripHeader point set dropdowns", () => {
  it("puts zeros, loci and angles on the first row and champs and misc on the second", async () => {
    const rendered: Rendered = await renderHeader(new Set(), () => undefined);

    const buttons: HTMLButtonElement[] = [
      ...rendered.host.querySelectorAll<HTMLButtonElement>("button[aria-expanded]"),
    ];
    const rows: string[][] = [...new Set(buttons.map((button) => button.parentElement))].map((row) =>
      [...(row?.querySelectorAll("button") ?? [])].map((button) => button.firstElementChild?.textContent ?? ""),
    );
    expect(rows).toEqual([["zeros", "loci", "angles"], ["champs", "misc"]]);

    await unmount(rendered);
  });

  it("opens one dropdown at a time, listing only that group's checkboxes", async () => {
    const rendered: Rendered = await renderHeader(new Set(), () => undefined);
    const { host } = rendered;

    await act(async () => {
      groupButton(host, "loci")?.click();
    });
    expect(openLists(host).map((list) => list.getAttribute("aria-label"))).toEqual(["loci"]);
    expect(openLists(host)[0]?.textContent).toBe(CRITICAL_STRIP_GROUPS.loci.map((m) => plainText(m.label)).join(""));

    await act(async () => {
      groupButton(host, "angles")?.click();
    });
    expect(openLists(host).map((list) => list.getAttribute("aria-label"))).toEqual(["angles"]);

    await act(async () => {
      document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    });
    expect(openLists(host)).toEqual([]);

    await unmount(rendered);
  });

  it("shows each group's selected count and toggles a set from its dropdown", async () => {
    const onToggleSet = vi.fn<(id: string) => void>();
    const rendered: Rendered = await renderHeader(new Set(["00-zeta-zeros", "01a-champions"]), onToggleSet);
    const { host } = rendered;

    expect(groupButton(host, "zeros")?.textContent).toBe("zeros1▼");
    expect(groupButton(host, "champs")?.textContent).toBe("champs1▼");
    expect(groupButton(host, "loci")?.textContent).toBe("loci▼");

    await act(async () => {
      groupButton(host, "loci")?.click();
    });
    const b1StarLoci = [...host.querySelectorAll("label")]
      .find((label) => label.textContent === "B1* aka Levinson's G")
      ?.querySelector("input");
    await act(async () => {
      b1StarLoci?.click();
    });
    expect(onToggleSet).toHaveBeenCalledWith("01b-b1-star-loci");

    await unmount(rendered);
  });

  it("draws the _{...} parts of a label as subscripts", async () => {
    const rendered: Rendered = await renderHeader(new Set(), () => undefined);
    const { host } = rendered;

    await act(async () => {
      groupButton(host, "loci")?.click();
    });
    const zpsEqualLegs = [...host.querySelectorAll("label")]
      .find((label) => label.textContent === "B1=Σ1+R1ps equal legs")
      ?.querySelector("span");
    expect(zpsEqualLegs?.innerHTML).toBe("B<sub>1</sub>=Σ<sub>1</sub>+R<sub>1ps</sub> equal legs");

    await unmount(rendered);
  });

  it("lets the bump-top formula wrap onto a second line", async () => {
    const rendered: Rendered = await renderHeader(new Set(), () => undefined);
    const { host } = rendered;

    await act(async () => {
      groupButton(host, "misc")?.click();
    });
    const formula = [...host.querySelectorAll("label")].find(
      (label) => label.textContent === "Z′(I(T))=0, Z(I(T))Z″(I(T))<0",
    );
    expect(formula?.querySelector("span")?.style.whiteSpace).toBe("normal");

    await unmount(rendered);
  });

  it("writes each label in the color of its dots, checked or not", async () => {
    const rendered: Rendered = await renderHeader(new Set(["00-zeta-zeros"]), () => undefined);
    const { host } = rendered;

    await act(async () => {
      groupButton(host, "zeros")?.click();
    });
    expect(labelColor(host, "ζ(s)")).toBe("rgb(255, 0, 255)");
    expect(labelColor(host, "B1=Σ1+R1ps = 0")).toBe("rgb(0, 229, 255)");

    await unmount(rendered);
  });
});
