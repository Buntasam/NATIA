import { describe, expect, it } from "vitest";
import { markdownToHtml } from "./markdown";

describe("markdownToHtml", () => {
  it("titres, listes et mise en forme", () => {
    const html = markdownToHtml("# Titre\n- **un**\n- *deux*\n\n1. premier");
    expect(html).toContain("<h1>Titre</h1>");
    expect(html).toContain("<ul><li><p><strong>un</strong></p></li><li><p><em>deux</em></p></li></ul>");
    expect(html).toContain("<ol><li><p>premier</p></li></ol>");
  });
  it("bloc de code gardé tel quel", () => {
    expect(markdownToHtml("```\n# pas un titre\n```")).toBe("<pre><code># pas un titre</code></pre>");
  });
  it("formules LaTeX et langage des blocs de code", () => {
    expect(markdownToHtml("Aire $\\pi r^2$ et 5 $ ou 10 $")).toBe(
      '<p>Aire <span data-type="inline-math" data-latex="\\pi r^2">\\pi r^2</span> et 5 $ ou 10 $</p>');
    expect(markdownToHtml("Produit $a*b*c$")).toContain('data-latex="a*b*c"');
    expect(markdownToHtml("$$\na < b\n$$")).toBe('<div data-type="block-math" data-latex="a &lt; b">a &lt; b</div>');
    expect(markdownToHtml("$$x^2$$")).toBe('<div data-type="block-math" data-latex="x^2">x^2</div>');
    expect(markdownToHtml("```mermaid\nA --> B\n```")).toBe('<pre><code class="language-mermaid">A --&gt; B</code></pre>');
  });
});
