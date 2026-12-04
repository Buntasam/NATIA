import { describe, expect, it } from "vitest";
import { generateHTML, generateJSON } from "@tiptap/core";
import { noteExtensions } from "./extensions";

// Format des notes enregistrées : relire puis réécrire une note doit donner le même HTML.
// Sert de garde-fou aux mises à jour de l'éditeur (TipTap) : toute différence se voit ici.

const RICH = [
  "<h1>Titre</h1><h2>Sous-titre</h2><h3>Section</h3>",
  '<p>Texte <strong>gras</strong> <em>italique</em> <u>souligné</u> <s>barré</s> <code>code</code> ',
  '<mark data-color="#fef08a" style="background-color: #fef08a; color: inherit">surligné</mark> ',
  '<a target="_blank" rel="noopener noreferrer nofollow" class="note-link" href="https://exemple.fr">lien</a> ',
  '<span data-wikilink="true" class="wikilink" data-note-id="abc" data-note-title="Autre">Autre</span> ',
  '<span data-attachment-id="11111111-2222-4333-8444-555555555555" data-name="devis.pdf" data-size="2048"></span></p>',
  '<ul><li><p>puce</p><ul><li><p>sous-puce</p></li></ul></li></ul>',
  '<ol><li><p>un</p></li><li><p>deux</p></li></ol>',
  '<ul data-type="taskList"><li data-checked="true" data-type="taskItem"><label><input type="checkbox" checked="checked"><span></span></label><div><p>faite 📅 2026-12-01</p></div></li>',
  '<li data-checked="false" data-type="taskItem"><label><input type="checkbox"><span></span></label><div><p>à faire 🔁 chaque lundi</p></div></li></ul>',
  "<blockquote><p>citation</p></blockquote>",
  '<div data-callout="warning"><p>attention</p></div>',
  '<pre><code class="language-rust">fn main() {}</code></pre>',
  "<table><tbody><tr><th><p>A</p></th><th><p>B</p></th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>",
  '<img src="http://natiaimg.localhost/11111111-2222-4333-8444-555555555555" alt="photo">',
  '<div data-type="postit" data-color="#fef08a"><p>post-it</p></div>',
  '<div data-type="reminder" data-due="2026-12-01T09:00" data-done="false"><p>rappel</p></div>',
  "<hr>",
  "<p>fin</p>",
].join("");

const roundTrip = (html: string) => generateHTML(generateJSON(html, noteExtensions()), noteExtensions());

describe("format des notes", () => {
  it("une note relue puis réécrite garde tout son contenu", () => {
    const once = roundTrip(RICH);
    expect(once).toMatchSnapshot();
    // Stable : une deuxième lecture ne change plus rien.
    expect(roundTrip(once)).toBe(once);
    for (const keep of [
      "data-callout", "data-wikilink", "data-attachment-id", 'data-type="postit"', 'data-type="reminder"',
      'data-type="taskList"', 'data-checked="true"', "language-rust", "natiaimg.localhost", "<table", "note-link",
      "📅 2026-12-01", "🔁 chaque lundi",
    ]) expect(once).toContain(keep);
  });

  it("formules et diagrammes : gardés, avec leur texte pour la recherche", () => {
    const html = '<p>Aire <span data-type="inline-math" data-latex="\\pi r^2">\\pi r^2</span></p>'
      + '<div data-type="block-math" data-latex="a &lt; b">a &lt; b</div>'
      + '<pre><code class="language-mermaid">flowchart LR\n  A --&gt; B</code></pre>';
    const once = roundTrip(html);
    expect(roundTrip(once)).toBe(once);
    expect(once).toContain('<span data-latex="\\pi r^2" data-type="inline-math">\\pi r^2</span>');
    expect(once).toContain('<div data-latex="a < b" data-type="block-math">a &lt; b</div>');
    expect(once).toContain('<code class="language-mermaid">flowchart LR\n  A --&gt; B</code>');
  });
});
