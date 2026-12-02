import { useEffect, useMemo } from "react";
import { FilePlus, FileText, History, Search } from "lucide-react";
import { useStore } from "../store";
import { useT } from "../i18n";
import { relativeDate, useMinute } from "../lib/relativeDate";
import { NatiaSymbol } from "./Brand";

const MAX_SHOWN = 5;

/** Quand aucune note n'est ouverte (au relancement, ou onglets tous fermés) : reprendre les
 *  dernières notes ou en créer une nouvelle. Entrée rouvre la dernière note. */
export default function StartScreen() {
  const t = useT();
  const now = useMinute((s) => s.now);
  const notes = useStore((s) => s.notes);
  const recentIds = useStore((s) => s.recentNoteIds);
  const openTabs = useStore((s) => s.openTabs);
  const selectNote = useStore((s) => s.selectNote);
  const createNote = useStore((s) => s.createNote);

  // Dernières notes ouvertes (la plus récente d'abord), puis les onglets restés ouverts.
  const recent = useMemo(() => {
    const byId = new Map(notes.map((n) => [n.id, n]));
    const ids = [...new Set([...recentIds, ...openTabs])];
    return ids.map((id) => byId.get(id)).filter((n): n is NonNullable<typeof n> => !!n).slice(0, MAX_SHOWN);
  }, [notes, recentIds, openTabs]);
  const last = recent[0];

  useEffect(() => {
    if (!last) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      const el = document.activeElement;
      // Entrée dans un champ ou sur un bouton : leur propre action.
      if (el && el !== document.body && el.closest("input, textarea, button, [contenteditable='true'], [role='treeitem'], [role='dialog']")) return;
      e.preventDefault();
      selectNote(last.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, selectNote]);

  return (
    <div className="flex flex-1 h-full items-center justify-center overflow-y-auto p-6">
      <div className="natia-fade-up w-full max-w-md flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <NatiaSymbol size={36} className="text-primary shrink-0" />
          <div>
            <h1 className="text-lg font-semibold text-primary">
              {last ? t("Reprendre où vous en étiez") : t("Commencez par une note")}
            </h1>
            <p className="text-xs text-muted">
              {last ? t("Rouvrez vos dernières notes ou partez d'une page blanche.") : t("Vos notes restent sur ce PC.")}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {last && (
            <button
              onClick={() => selectNote(last.id)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-accent text-white text-left hover:bg-accent-hover transition-colors"
            >
              <History size={18} className="shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium">{t("Rouvrir la dernière note")}</span>
                <span className="block text-xs opacity-80 truncate">{last.title || t("Sans titre")}</span>
              </span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 shrink-0">{t("Entrée")}</kbd>
            </button>
          )}
          <button
            onClick={() => createNote().catch(console.error)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors ${
              last ? "bg-panel border border-border text-primary hover:bg-hover" : "bg-accent text-white hover:bg-accent-hover"
            }`}
          >
            <FilePlus size={18} className="shrink-0" />
            <span className="flex-1 text-sm font-medium">{t("Nouvelle note")}</span>
            <kbd className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${last ? "bg-hover text-muted" : "bg-white/20"}`}>Ctrl+N</kbd>
          </button>
        </div>

        {recent.length > 1 && (
          <div className="flex flex-col gap-1">
            <p className="text-[11px] uppercase tracking-wider text-muted px-1 mb-1">{t("Dernières notes")}</p>
            {recent.slice(1).map((n) => (
              <button
                key={n.id}
                onClick={() => selectNote(n.id)}
                className="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-hover transition-colors"
              >
                <FileText size={14} className="text-muted group-hover:text-accent shrink-0" />
                <span className="flex-1 min-w-0 text-sm text-secondary group-hover:text-primary truncate">
                  {n.title || t("Sans titre")}
                  {n.folder && <span className="text-muted text-xs"> · {n.folder}</span>}
                </span>
                <span className="text-[11px] text-muted shrink-0">{relativeDate(n.updated_at, now)}</span>
              </button>
            ))}
          </div>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-muted px-1">
          <Search size={11} />
          {t("Ctrl+P pour retrouver n'importe quelle note ou commande")}
        </p>
      </div>
    </div>
  );
}
