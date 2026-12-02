import { afterEach, describe, expect, it } from "vitest";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { SlidingIndicator, Skeleton } from "./Motion";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom ne calcule pas de mise en page : chaque onglet est à 100 px × son index.
Object.defineProperty(HTMLElement.prototype, "offsetLeft", { configurable: true, get(this: HTMLElement) { return Number(this.dataset.i ?? 0) * 100; } });
Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 90 });

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; });

function render(node: React.ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  act(() => { root = createRoot(host!); root.render(node); });
}

let select: (i: number) => void = () => {};
function Tabs() {
  const [active, setActive] = useState(0);
  select = setActive;
  return (
    <div className="relative">
      {[0, 1, 2].map((i) => <div key={i} role="tab" data-i={i} aria-selected={active === i} />)}
      <SlidingIndicator selector='[aria-selected="true"]' />
    </div>
  );
}

describe("repère glissant", () => {
  it("se place sous l'onglet actif, sans glisser au premier affichage, puis le suit", async () => {
    render(<Tabs />);
    const ind = host!.querySelector(".natia-indicator") as HTMLElement;
    expect(ind.style.transform).toBe("translate(0px, 0px)");
    expect(ind.style.width).toBe("90px");
    expect(ind.style.opacity).toBe("1");
    expect(ind.style.transition).toBe("");          // la transition est rétablie après la 1re pose
    await act(async () => { select(2); });
    await act(async () => { await Promise.resolve(); });
    expect(ind.style.transform).toBe("translate(200px, 0px)");
  });
});

describe("squelette de chargement", () => {
  it("annonce le chargement aux lecteurs d'écran et dessine des lignes", () => {
    render(<Skeleton rows={4} />);
    const s = host!.querySelector('[role="status"]')!;
    expect(s.textContent).toMatch(/Chargement|Loading/);
    expect(s.querySelectorAll(".rounded")).toHaveLength(4);
  });
});
