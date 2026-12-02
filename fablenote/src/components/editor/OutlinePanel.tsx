import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import { Heading, ListTree, X } from "lucide-react";
import EmptyState from "../EmptyState";
import { OutlineItem, OutlineNode, currentIndex, outlineOf } from "../../lib/outline";
import { useT } from "../../i18n";

/** Ouvre ou ferme le sommaire (palette de commandes). */
export const OUTLINE_EVENT = "natia:toggle-outline";

/** Panneau « Sommaire » : les titres de la note ; un clic y amène. */
export function OutlinePanel({ editor, onClose }: { editor: Editor | null; onClose: () => void }) {
  const t = useT();
  const [items, setItems] = useState<OutlineItem[]>([]);
  const [current, setCurrent] = useState(-1);

  useEffect(() => {
    if (!editor) return;
    let list: OutlineItem[] = [];
    const refresh = () => {
      list = outlineOf(editor.state.doc as unknown as OutlineNode);
      setItems(list);
      setCurrent(currentIndex(list, editor.state.selection.from));
    };
    const follow = () => setCurrent(currentIndex(list, editor.state.selection.from));
    refresh();
    editor.on("update", refresh);
    editor.on("selectionUpdate", follow);
    return () => { editor.off("update", refresh); editor.off("selectionUpdate", follow); };
  }, [editor]);

  const go = (item: OutlineItem) => {
    if (!editor) return;
    const pos = Math.min(item.pos + 1, editor.state.doc.content.size);
    editor.chain().focus().setTextSelection(pos).run();
    const dom = editor.view.nodeDOM(item.pos) as HTMLElement | null;
    dom?.scrollIntoView?.({ block: "start", behavior: "smooth" });
  };

  const minLevel = items.reduce((m, i) => Math.min(m, i.level), 3);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-2 border-b border-border shrink-0">
        <ListTree size={13} className="text-muted" />
        <span className="text-xs font-semibold text-secondary flex-1">{t("Sommaire")}</span>
        <button onClick={onClose} aria-label={t("Fermer")} className="p-0.5 rounded text-muted hover:text-primary">
          <X size={13} />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto py-1.5" aria-label={t("Sommaire")}>
        {items.length === 0 ? (
          <EmptyState compact icon={Heading} title={t("Pas encore de titre dans cette note.")} hint={t("Tapez # (ou /titre) en début de ligne pour en ajouter.")} />
        ) : items.map((item, i) => (
          <button
            key={`${item.pos}-${i}`}
            onClick={() => go(item)}
            aria-current={i === current ? "location" : undefined}
            className={`w-full text-left pr-3 py-1 text-xs truncate transition-colors border-l-2 ${
              i === current
                ? "border-accent text-primary bg-hover/60"
                : "border-transparent text-secondary hover:text-primary hover:bg-hover"
            } ${item.level === minLevel ? "font-medium" : ""}`}
            style={{ paddingLeft: 10 + (item.level - minLevel) * 12 }}
            title={item.text}
          >
            {item.text}
          </button>
        ))}
      </nav>
    </div>
  );
}
