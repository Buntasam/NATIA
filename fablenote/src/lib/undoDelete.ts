import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";

// Notes mises à la corbeille, qu'on peut faire revenir pendant quelques secondes
// (message « Annuler » en bas de la fenêtre).

interface Trashed { ids: string[]; title: string; reopen: string | null }

export const useUndoDelete = create<{ last: Trashed | null }>(() => ({ last: null }));

export const UNDO_DELAY = 6000;
let timer: ReturnType<typeof setTimeout> | null = null;

export function dismissUndo() {
  if (timer) { clearTimeout(timer); timer = null; }
  useUndoDelete.setState({ last: null });
}

/** Met des notes à la corbeille et propose de l'annuler. */
export async function trashNotes(ids: string[]) {
  if (ids.length === 0) return;
  const st = useStore.getState();
  const active = st.activeNote?.id ?? null;
  const title = ids.length === 1 ? (st.notes.find((n) => n.id === ids[0])?.title ?? "") : "";
  const done: string[] = [];
  for (const id of ids) {
    try { await st.deleteNote(id); done.push(id); } catch (e) { console.error("delete_note:", e); }
  }
  if (done.length === 0) return;
  if (timer) clearTimeout(timer);
  useUndoDelete.setState({ last: { ids: done, title, reopen: active && done.includes(active) ? active : null } });
  timer = setTimeout(dismissUndo, UNDO_DELAY);
}

/** Sort de la corbeille les dernières notes supprimées, et rouvre celle qui était ouverte. */
export async function undoDelete() {
  const last = useUndoDelete.getState().last;
  dismissUndo();
  if (!last) return;
  for (const id of last.ids) {
    await invoke("restore_from_trash", { id, itemType: "note" }).catch((e) => console.error("restore_from_trash:", e));
  }
  const st = useStore.getState();
  await st.loadNotes();
  if (last.reopen) await st.selectNote(last.reopen);
}
