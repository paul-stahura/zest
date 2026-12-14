import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

import { ZeroSetCountLabels } from "@/features/zeros-of-f/ZeroSetCountLabels";
import type { ZeroSetCountScene } from "@/features/zeros-of-f/zeroSetCountPlacement";

Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  configurable: true,
  value: true,
});

type Rendered = { host: HTMLDivElement; root: Root };

const GREY_DRAWN_AND_LOW: ZeroSetCountScene = {
  width: 800,
  height: 600,
  columnLeft: 700,
  targets: [
    {
      id: "grey",
      count: 12345,
      shown: false,
      column: null,
      slot: null,
      corners: [{ x: 100, y: 400 }, { x: 500, y: 400 }, { x: 500, y: 100 }, { x: 100, y: 100 }],
    },
    {
      id: "drawn",
      count: 678,
      shown: true,
      column: null,
      slot: null,
      corners: [{ x: 600, y: 310 }, { x: 610, y: 310 }, { x: 610, y: 300 }, { x: 600, y: 300 }],
    },
    {
      id: "low",
      count: 1999,
      shown: false,
      column: "right",
      slot: null,
      corners: [{ x: 200, y: 504 }, { x: 204, y: 504 }, { x: 204, y: 500 }, { x: 200, y: 500 }],
    },
  ],
};

async function renderLabels(scene: ZeroSetCountScene): Promise<Rendered> {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<ZeroSetCountLabels getScene={() => scene} />);
  });
  return { host, root };
}

async function unmount({ host, root }: Rendered): Promise<void> {
  await act(async () => {
    root.unmount();
  });
  host.remove();
}

function anchorOf(rendered: Rendered, text: string): string | null {
  const match = [...rendered.host.querySelectorAll("text")].find((item) => item.textContent === text);
  return match?.getAttribute("text-anchor") ?? null;
}

describe("ZeroSetCountLabels", () => {
  it("draws every count, with a leader line only for the counts outside their region", async () => {
    const rendered: Rendered = await renderLabels(GREY_DRAWN_AND_LOW);

    const texts: string[] = [...rendered.host.querySelectorAll("text")].map((text) => text.textContent ?? "");
    const expected: string[] = [(12345).toLocaleString(), (678).toLocaleString(), (1999).toLocaleString()];
    expect([...texts].sort()).toEqual([...expected].sort());
    expect(rendered.host.querySelectorAll("polyline")).toHaveLength(2);

    await unmount(rendered);
  });

  it("right-aligns the counts in the column and centers the rest", async () => {
    const rendered: Rendered = await renderLabels(GREY_DRAWN_AND_LOW);

    expect(anchorOf(rendered, (1999).toLocaleString())).toBe("end");
    expect(anchorOf(rendered, (12345).toLocaleString())).toBe("middle");
    expect(anchorOf(rendered, (678).toLocaleString())).toBe("middle");

    await unmount(rendered);
  });

  it("draws nothing while the scene has no regions", async () => {
    const rendered: Rendered = await renderLabels({ width: 800, height: 600, columnLeft: Number.NaN, targets: [] });

    expect(rendered.host.querySelector("svg")).toBeNull();

    await unmount(rendered);
  });
});
