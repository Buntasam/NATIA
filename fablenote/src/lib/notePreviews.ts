import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";

// Aperçu (début du texte) des notes dans la barre latérale, et choix d'une liste détaillée
// (titre, aperçu, date relative) ou compacte (titre et date sur une ligne).

export const usePreviews = create<{ map: Record<string, string> }>(() => ({ map: {} }));

const STYLE_KEY = "natia_note_list";
export type NoteListStyle = "rich" | "compact";
const readStyle = (): NoteListStyle => {
  try { return localStorage.getItem(STYLE_KEY) === "compact" ? "compact" : "rich"; } catch { return "rich"; }
};
export const useNoteListStyle = create<{ style: NoteListStyle; setStyle: (s: NoteListStyle) => void }>((set) => ({
  style: readStyle(),
  setStyle: (style) => {
    try { localStorage.setItem(STYLE_KEY, style); } catch { /* stockage indisponible */ }
    set({ style });
  },
}));

let timer: ReturnType<typeof setTimeout> | null = null;
/** Relit les aperçus (le backend ne relit que les notes modifiées). */
export function refreshPreviews(delay = 600) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    if (useStore.getState().isLocked) return;
    invoke<Record<string, string>>("note_previews")
      .then((map) => usePreviews.setState({ map: map ?? {} }))
      .catch(() => { /* app verrouillée ou base indisponible : aperçus inchangés */ });
  }, delay);
}

let started = false;
/** Suit la liste des notes : ajout, suppression, enregistrement → aperçus à jour ; rien
 *  ne reste en mémoire quand l'app se verrouille. */
export function startPreviews() {
  if (started) return;
  started = true;
  useStore.subscribe((s, prev) => {
    if (s.isLocked && !prev.isLocked) { usePreviews.setState({ map: {} }); return; }
    if (s.notes !== prev.notes && !s.isLocked) refreshPreviews();
  });
  if (useStore.getState().notes.length) refreshPreviews(0);
}
