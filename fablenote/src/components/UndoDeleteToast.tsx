import { Trash2, Undo2, X } from "lucide-react";
import { dismissUndo, undoDelete, useUndoDelete } from "../lib/undoDelete";
import { useT } from "../i18n";

/** « Note mise à la corbeille — Annuler », quelques secondes après une suppression. */
export default function UndoDeleteToast() {
  const t = useT();
  const last = useUndoDelete((s) => s.last);
  if (!last) return null;
  const text = last.ids.length > 1
    ? t("{n} notes mises à la corbeille", { n: last.ids.length })
    : last.title
    ? t("« {title} » mise à la corbeille", { title: last.title })
    : t("Note mise à la corbeille");
  return (
    <div
      role="status"
      className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[450] flex items-center gap-3 pl-3 pr-2 py-2 rounded-lg bg-panel border border-border shadow-xl text-xs text-secondary max-w-[90vw]"
    >
      <Trash2 size={13} className="text-muted shrink-0" />
      <span className="truncate max-w-80">{text}</span>
      <button
        onClick={() => { undoDelete().catch((e) => console.error(e)); }}
        className="flex items-center gap-1 px-2 py-1 rounded text-accent hover:bg-hover font-medium shrink-0"
      >
        <Undo2 size={12} />
        {t("Annuler")}
      </button>
      <button onClick={dismissUndo} aria-label={t("Fermer")} className="p-1 rounded text-muted hover:text-primary shrink-0">
        <X size={12} />
      </button>
    </div>
  );
}
