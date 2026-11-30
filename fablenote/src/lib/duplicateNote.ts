import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";
import { tr } from "../i18n";
import { migrateImages } from "./images";
import { Note } from "../types";

/** Titre de la copie : « Titre (copie) », « Titre (copie 2) »… sans doublon. */
export function copyTitle(title: string, existing: string[]): string {
  const word = tr("copie");
  // Copier une copie donne « Titre (copie 2) », pas « Titre (copie) (copie) ».
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const base = title.replace(new RegExp(` \\(${escaped}(?: \\d+)?\\)$`), "") || title;
  const taken = new Set(existing);
  let candidate = `${base} (${word})`;
  for (let n = 2; taken.has(candidate); n++) candidate = `${base} (${word} ${n})`;
  return candidate;
}

/** Copie une note (contenu, tags, dossier) et ouvre la copie. */
export async function duplicateNote(id: string): Promise<void> {
  const st = useStore.getState();
  // Contenu à jour : la note ouverte peut avoir des modifications pas encore enregistrées.
  const source = await invoke<Note>("get_note", { id });
  const title = copyTitle(source.title, st.notes.map((n) => n.title));
  const copy = await invoke<Note>("create_note", {
    title,
    content: source.content,
    tags: source.tags,
    folder: source.folder,
  });
  // Images de la note d'origine : recopiées dans la copie, qui ne dépend plus de l'original.
  await migrateImages();
  await st.loadNotes();
  await st.selectNote(copy.id);
}
