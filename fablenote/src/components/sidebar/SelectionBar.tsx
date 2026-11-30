import { useEffect, useState } from "react";
import { Folder, MoveRight, Pin, PinOff, Trash2, X } from "lucide-react";
import { useStore } from "../../store";
import { trashNotes } from "../../lib/undoDelete";
import { useT } from "../../i18n";
import { clearSelection, useSelection } from "./selection";

/** Actions sur les notes sélectionnées (Ctrl+clic, Maj+clic) : déplacer, épingler, supprimer. */
export function SelectionBar({ folders, onMove }: {
  folders: string[];
  onMove: (ids: string[], folder: string | null) => void;
}) {
  const t = useT();
  const ids = useSelection((s) => s.ids);
  const pinnedNoteIds = useStore((s) => s.pinnedNoteIds);
  const [moving, setMoving] = useState(false);

  // Échap vide la sélection (sauf pendant une saisie).
  useEffect(() => {
    if (ids.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "Escape" || el?.closest("input, textarea, .ProseMirror")) return;
      setMoving(false);
      clearSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ids]);

  useEffect(() => { if (ids.size === 0) setMoving(false); }, [ids]);

  if (ids.size === 0) return null;
  const list = [...ids];
  const allPinned = list.every((id) => pinnedNoteIds.includes(id));

  const togglePins = () => {
    const { togglePinNote } = useStore.getState();
    // Tout épingler, ou tout désépingler si elles le sont déjà toutes.
    list.filter((id) => pinnedNoteIds.includes(id) === allPinned).forEach(togglePinNote);
    clearSelection();
  };

  const move = (folder: string | null) => {
    onMove(list, folder);
    setMoving(false);
    clearSelection();
  };

  const iconBtn = "p-1.5 rounded text-secondary hover:text-primary hover:bg-hover transition-colors";

  return (
    <div className="relative mx-2 mb-1 rounded-lg bg-accent/10 border border-accent/30 text-xs" role="toolbar" aria-label={t("Notes sélectionnées")}>
      <div className="flex items-center gap-1 px-2 py-1.5">
        <span className="flex-1 truncate text-primary font-medium pl-1">
          {ids.size === 1 ? t("1 note sélectionnée") : t("{n} notes sélectionnées", { n: ids.size })}
        </span>
        <button onClick={() => setMoving((m) => !m)} className={iconBtn} title={t("Déplacer vers…")} aria-label={t("Déplacer vers…")} aria-expanded={moving}>
          <MoveRight size={13} />
        </button>
        <button onClick={togglePins} className={iconBtn} title={allPinned ? t("Désépingler") : t("Épingler")} aria-label={allPinned ? t("Désépingler") : t("Épingler")}>
          {allPinned ? <PinOff size={13} /> : <Pin size={13} />}
        </button>
        <button
          onClick={() => { clearSelection(); trashNotes(list).catch((e) => console.error(e)); }}
          className="p-1.5 rounded text-red-400 hover:bg-hover transition-colors"
          title={t("Supprimer")}
          aria-label={t("Supprimer")}
        >
          <Trash2 size={13} />
        </button>
        <button onClick={clearSelection} className={iconBtn} title={t("Tout désélectionner (Échap)")} aria-label={t("Tout désélectionner (Échap)")}>
          <X size={13} />
        </button>
      </div>
      {moving && (
        <div className="max-h-48 overflow-y-auto border-t border-accent/20 py-1">
          <button onClick={() => move(null)} className="w-full text-left px-3 py-1.5 text-secondary hover:text-primary hover:bg-hover">
            — {t("Racine")}
          </button>
          {folders.map((fp) => (
            <button key={fp} onClick={() => move(fp)} className="w-full flex items-center gap-2 px-3 py-1.5 text-secondary hover:text-primary hover:bg-hover">
              <Folder size={11} className="text-muted shrink-0" />
              <span className="truncate">{fp}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
