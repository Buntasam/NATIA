import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NatiaSymbol, SMALL_SYMBOL_MAX } from "./Brand";

function render(node: React.ReactElement) {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(node);
  return { container };
}

/** Cercles tracés (l'anneau), par opposition au satellite qui est plein. */
const rings = (c: HTMLElement) => c.querySelectorAll('circle[fill="none"]').length;

describe("NatiaSymbol", () => {
  it("garde l'anneau en grand format", () => {
    const { container } = render(<NatiaSymbol size={64} />);
    expect(rings(container)).toBe(1);
  });

  it("retire l'anneau en petit format, en gardant lettres et satellite", () => {
    const { container } = render(<NatiaSymbol size={SMALL_SYMBOL_MAX} />);
    expect(rings(container)).toBe(0);
    expect(container.querySelectorAll("path")).toHaveLength(2);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("NATIA");
  });
});
