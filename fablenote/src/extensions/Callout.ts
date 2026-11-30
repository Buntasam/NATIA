import { Node, mergeAttributes } from "@tiptap/core";
import { tr } from "../i18n";

// Encadrés colorés (« Info », « Astuce », « Attention », « Danger ») : <div data-callout="…">.
// Compatibles avec les callouts d'Obsidian (« > [!note] ») à l'import et à l'export Markdown.

export const CALLOUT_TYPES = ["info", "tip", "warning", "danger"] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

const ICONS: Record<CalloutType, string> = { info: "ℹ️", tip: "💡", warning: "⚠️", danger: "⛔" };

/** Type d'encadré d'un nom Obsidian ou GitHub (« note », « caution »…). */
export function calloutType(name: string | null | undefined): CalloutType {
  const n = (name ?? "").toLowerCase();
  if ((CALLOUT_TYPES as readonly string[]).includes(n)) return n as CalloutType;
  if (["hint", "important", "success", "check", "done"].includes(n)) return "tip";
  if (["caution", "attention"].includes(n)) return "warning";
  if (["error", "failure", "fail", "missing", "bug"].includes(n)) return "danger";
  return "info";
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      /** Encadre la sélection, ou change le type de l'encadré où se trouve le curseur. */
      setCallout: (type: CalloutType) => ReturnType;
      unsetCallout: () => ReturnType;
    };
  }
}

export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      type: {
        default: "info",
        parseHTML: (el) => calloutType(el.getAttribute("data-callout")),
        renderHTML: (attrs) => ({ "data-callout": attrs.type }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "callout" }, HTMLAttributes), 0];
  },

  addCommands() {
    return {
      setCallout: (type) => ({ editor, commands }) =>
        editor.isActive(this.name)
          ? commands.updateAttributes(this.name, { type })
          : commands.wrapIn(this.name, { type }),
      unsetCallout: () => ({ commands }) => commands.lift(this.name),
    };
  },

  // L'icône en haut à gauche change le type d'un clic (info → astuce → attention → danger).
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement("div");
      const icon = document.createElement("button");
      const content = document.createElement("div");
      dom.className = "callout";
      icon.type = "button";
      icon.className = "callout-icon";
      icon.contentEditable = "false";
      content.className = "callout-content";
      dom.append(icon, content);

      let current = node;
      const paint = () => {
        const type = calloutType(current.attrs.type);
        dom.setAttribute("data-callout", type);
        icon.textContent = ICONS[type];
        icon.title = tr("Changer le type d'encadré");
        icon.setAttribute("aria-label", tr("Changer le type d'encadré"));
      };
      paint();

      icon.addEventListener("mousedown", (e) => e.preventDefault());
      icon.addEventListener("click", () => {
        if (!editor.isEditable || typeof getPos !== "function") return;
        const pos = getPos();
        if (typeof pos !== "number") return;
        const i = CALLOUT_TYPES.indexOf(calloutType(current.attrs.type));
        const next = CALLOUT_TYPES[(i + 1) % CALLOUT_TYPES.length];
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...current.attrs, type: next }));
      });

      return {
        dom,
        contentDOM: content,
        update: (updated) => {
          if (updated.type.name !== "callout") return false;
          current = updated;
          paint();
          return true;
        },
        ignoreMutation: (m) => m.target === icon || icon.contains(m.target as globalThis.Node),
      };
    };
  },
});
