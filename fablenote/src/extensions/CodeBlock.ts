import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import type { Node as PMNode } from "@tiptap/pm/model";
import { tr } from "../i18n";

// Blocs de code, avec l'aperçu des diagrammes : un bloc « mermaid » (```mermaid) garde son
// code, modifiable, et le diagramme est dessiné en dessous. La note reste un simple bloc de
// code : l'export Markdown donne ```mermaid, lisible par Obsidian ou GitHub.
// Mermaid (≈ 2 Mo) n'est chargé qu'au premier diagramme affiché.

export const DIAGRAM_LANGUAGE = "mermaid";

type Mermaid = typeof import("mermaid").default;
let mermaidLoading: Promise<Mermaid> | null = null;
const loadMermaid = () => (mermaidLoading ??= import("mermaid").then((m) => m.default));

const isDarkTheme = () => {
  const c = document.documentElement.classList;
  return c.contains("dark") || ["midnight", "ink", "foret", "crepuscule", "ocean"].some((t) => c.contains(`theme-${t}`));
};

let seq = 0;
/** Diagrammes affichés, redessinés quand le thème change. */
const shown = new Map<HTMLElement, string>();

/** Dessine le diagramme `source` dans `el` (ou un message s'il est invalide). */
export async function renderDiagram(el: HTMLElement, source: string): Promise<void> {
  shown.set(el, source);
  if (!source.trim()) { el.replaceChildren(hint(tr("Écrivez le diagramme dans le bloc ci-dessus."))); return; }
  const mermaid = await loadMermaid();
  if (shown.get(el) !== source) return; // modifié entre-temps
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: isDarkTheme() ? "dark" : "default",
    fontFamily: "ui-sans-serif, system-ui, 'Segoe UI', sans-serif",
  });
  const id = `natia-diagram-${++seq}`;
  try {
    if (!(await mermaid.parse(source, { suppressErrors: true }))) throw new Error("syntax");
    const { svg } = await mermaid.render(id, source);
    if (shown.get(el) !== source) return;
    el.innerHTML = svg; // SVG nettoyé par Mermaid (securityLevel « strict » : DOMPurify)
    el.classList.remove("is-error");
  } catch {
    el.replaceChildren(hint(tr("Diagramme invalide : vérifiez la syntaxe Mermaid.")));
    el.classList.add("is-error");
  } finally {
    document.getElementById(`d${id}`)?.remove(); // brouillon laissé par Mermaid en cas d'erreur
  }
}

function hint(text: string) {
  const p = document.createElement("p");
  p.className = "natia-diagram-hint";
  p.textContent = text;
  return p;
}

if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
  let wasDark = isDarkTheme();
  new MutationObserver(() => {
    const dark = isDarkTheme();
    if (dark === wasDark) return;
    wasDark = dark;
    for (const [el, source] of shown) {
      if (el.isConnected) renderDiagram(el, source); else shown.delete(el);
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
}

export const CodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    const prefix = this.options.languageClassPrefix ?? "language-";
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = "natia-codeblock";
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      pre.append(code);
      dom.append(pre);
      const preview = document.createElement("div");
      preview.className = "natia-diagram";
      preview.contentEditable = "false";
      preview.setAttribute("role", "img");
      preview.setAttribute("aria-label", tr("Aperçu du diagramme"));

      let current: PMNode = node;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const isDiagram = () => current.attrs.language === DIAGRAM_LANGUAGE;
      const schedule = (delay: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => { renderDiagram(preview, current.textContent); }, delay);
      };
      const applyLanguage = () => {
        code.className = current.attrs.language ? `${prefix}${current.attrs.language}` : "";
        dom.classList.toggle("is-diagram", isDiagram());
        if (isDiagram()) { if (!preview.isConnected) dom.append(preview); schedule(0); }
        else { preview.remove(); shown.delete(preview); }
      };
      applyLanguage();

      return {
        dom,
        contentDOM: code,
        update(next) {
          if (next.type !== current.type) return false;
          const langChanged = next.attrs.language !== current.attrs.language;
          const textChanged = next.textContent !== current.textContent;
          current = next;
          if (langChanged) applyLanguage();
          else if (textChanged && isDiagram()) schedule(500);
          return true;
        },
        // Le dessin du diagramme ne fait pas partie du texte de la note.
        ignoreMutation(m) {
          return m.target === preview || preview.contains(m.target as globalThis.Node);
        },
        stopEvent(e) {
          return preview.contains(e.target as globalThis.Node);
        },
        destroy() { clearTimeout(timer); shown.delete(preview); },
      };
    };
  },
});
