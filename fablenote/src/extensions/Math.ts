import { InputRule, mergeAttributes, Node } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";

// Formules mathématiques (LaTeX, affichées par KaTeX), dans le texte ou en bloc.
// Même format que l'extension officielle de TipTap : <span data-type="inline-math" data-latex="…">
// et <div data-type="block-math" data-latex="…">. La formule est aussi écrite en texte dans
// la balise : elle reste trouvable par la recherche et lisible dans un export.
// KaTeX (≈ 300 Ko avec ses polices) n'est chargé qu'à la première formule affichée.

type Katex = typeof import("katex").default;
let katexLoading: Promise<Katex> | null = null;

export function loadKatex(): Promise<Katex> {
  katexLoading ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([m]) => m.default);
  return katexLoading;
}

/** Affiche `latex` dans `el` ; une formule invalide reste visible en texte, soulignée. */
export function renderMath(el: HTMLElement, latex: string, displayMode: boolean) {
  el.textContent = latex || "…";
  el.classList.toggle("math-empty", !latex.trim());
  if (!latex.trim()) return;
  loadKatex().then((katex) => {
    if (el.dataset.latex !== undefined && el.dataset.latex !== latex) return; // modifiée entre-temps
    try {
      katex.render(latex, el, { displayMode, throwOnError: true, strict: "ignore", trust: false, maxExpand: 500 });
      el.classList.remove("math-error");
    } catch {
      el.textContent = latex;
      el.classList.add("math-error");
    }
  }).catch(() => { /* hors ligne en développement : la formule reste en texte */ });
}

/** Demande d'édition d'une formule (fenêtre MathEditor, dans Editor.tsx). */
export const EDIT_MATH_EVENT = "natia-edit-math";
export interface EditMathDetail { pos: number; latex: string; block: boolean }

function mathNode(name: "inlineMath" | "blockMath") {
  const block = name === "blockMath";
  const type = block ? "block-math" : "inline-math";
  const tag = block ? "div" : "span";

  return Node.create({
    name,
    group: block ? "block" : "inline",
    inline: !block,
    atom: true,
    selectable: true,
    draggable: block,

    addAttributes() {
      return {
        latex: {
          default: "",
          parseHTML: (el) => el.getAttribute("data-latex") ?? el.textContent ?? "",
          renderHTML: (attrs) => ({ "data-latex": attrs.latex }),
        },
      };
    },

    parseHTML() {
      return [{ tag: `${tag}[data-type="${type}"]` }];
    },

    renderHTML({ node, HTMLAttributes }) {
      return [tag, mergeAttributes(HTMLAttributes, { "data-type": type }), node.attrs.latex as string];
    },

    renderText({ node }) {
      return block ? `$$${node.attrs.latex}$$` : `$${node.attrs.latex}$`;
    },

    addNodeView() {
      return ({ node, getPos, editor }) => {
        const dom = document.createElement(tag);
        dom.dataset.type = type;
        dom.className = block ? "natia-math natia-math-block" : "natia-math";
        dom.contentEditable = "false";
        let current: PMNode = node;
        const paint = () => {
          dom.dataset.latex = current.attrs.latex;
          renderMath(dom, current.attrs.latex, block);
        };
        paint();
        const open = (e: Event) => {
          if (!editor.isEditable) return;
          e.preventDefault();
          const pos = getPos();
          if (typeof pos !== "number") return;
          window.dispatchEvent(new CustomEvent<EditMathDetail>(EDIT_MATH_EVENT, { detail: { pos, latex: current.attrs.latex, block } }));
        };
        dom.addEventListener("click", open);
        return {
          dom,
          update(next) {
            if (next.type !== current.type) return false;
            const changed = next.attrs.latex !== current.attrs.latex;
            current = next;
            if (changed) paint();
            return true;
          },
          destroy() { dom.removeEventListener("click", open); },
        };
      };
    },

    addInputRules() {
      // « $$x^2$$ » dans le texte → formule ; « $$$…$$$ » seul sur une ligne → formule en bloc.
      const find = block ? /^\$\$\$([^$]+)\$\$\$$/ : /(?:^|[^$])(\$\$([^$\n]+?)\$\$)$/;
      return [
        new InputRule({
          find,
          handler: ({ state, range, match }) => {
            const latex = (block ? match[1] : match[2]).trim();
            if (!latex) return;
            const start = block ? range.from : range.to - match[1].length;
            const nodeType = state.schema.nodes[name];
            if (block) {
              const $from = state.doc.resolve(range.from);
              state.tr.replaceRangeWith($from.before(), $from.after(), nodeType.create({ latex }));
            } else {
              state.tr.replaceWith(start, range.to, nodeType.create({ latex }));
            }
          },
        }),
      ];
    },
  });
}

export const InlineMath = mathNode("inlineMath");
export const BlockMath = mathNode("blockMath");
