import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";
import { callSaveNow } from "../components/CloseOverlay";
import { appendTaskToHtml, waitSaved } from "./tasks";
import { resolveTaskShortcuts } from "./taskRepeat";
import { isoDate } from "./taskDates";
import type { Note } from "../types";
import type { Lang } from "../i18n";

// IA sur la note ouverte (panneau IA) : proposer des tags, extraire les tâches.
// Les propositions s'affichent d'abord ; rien n'est modifié sans validation.

/** Au-delà, le texte envoyé à l'IA est coupé (petits modèles locaux). */
const MAX_CHARS = 12000;

export function tagsPrompt(text: string, existing: string[], lang: Lang): string {
  const known = existing.slice(0, 80).join(", ");
  return lang === "en"
    ? `Suggest 3 to 6 short tags (one or two words, no #) for this note.${known ? ` Prefer these existing tags when they fit: ${known}.` : ""} Answer ONLY with the tags separated by commas.\n\nNote:\n${text.slice(0, MAX_CHARS)}`
    : `Propose 3 à 6 tags courts (un ou deux mots, sans #) pour cette note.${known ? ` Réutilise de préférence ces tags existants quand ils conviennent : ${known}.` : ""} Réponds UNIQUEMENT avec les tags séparés par des virgules.\n\nNote :\n${text.slice(0, MAX_CHARS)}`;
}

export function tasksPrompt(text: string, lang: Lang, today = new Date()): string {
  const date = isoDate(today);
  return lang === "en"
    ? `List the actions to do mentioned in this text, one per line, each starting with a verb. If a deadline is mentioned, add it at the end as @YYYY-MM-DD (today is ${date}). Answer ONLY with the list, one task per line, no numbers or bullets. If there is no task, answer NONE.\n\nText:\n${text.slice(0, MAX_CHARS)}`
    : `Liste les actions à faire mentionnées dans ce texte, une par ligne, chacune commençant par un verbe à l'infinitif. Si une échéance est mentionnée, ajoute-la à la fin au format @AAAA-MM-JJ (nous sommes le ${date}). Réponds UNIQUEMENT avec la liste, une tâche par ligne, sans numéro ni puce. S'il n'y a aucune tâche, réponds AUCUNE.\n\nTexte :\n${text.slice(0, MAX_CHARS)}`;
}

const lower = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Tags de la réponse : nettoyés, sans doublon ni tag déjà sur la note, écrits comme les tags existants. */
export function parseTags(raw: string, existing: string[], current: string[]): string[] {
  const known = new Map(existing.map((t) => [lower(t), t]));
  const have = new Set(current.map(lower));
  const out: string[] = [];
  for (const part of raw.replace(/^[^:\n]{0,20}:\s*/, "").split(/[,\n;]+/)) {
    const tag = part.replace(/^[\s\-*•\d.)#"'«]+|[\s"'».]+$/g, "").trim();
    if (!tag || tag.length > 30 || tag.split(/\s+/).length > 3) continue;
    const key = lower(tag);
    if (have.has(key) || out.some((t) => lower(t) === key)) continue;
    out.push(known.get(key) ?? tag);
    if (out.length >= 6) break;
  }
  return out;
}

/** Tâches de la réponse : une par ligne, sans puce ni numéro, échéances « @AAAA-MM-JJ » gardées. */
export function parseTasks(raw: string): string[] {
  const out: string[] = [];
  for (const line of raw.split("\n")) {
    const text = line.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ xX]?\])\s*(?:\[[ xX]?\]\s*)?/, "").trim();
    if (!text || /^(aucune|none|rien)\.?$/i.test(text) || text.endsWith(":")) continue;
    if (!out.includes(text)) out.push(text);
    if (out.length >= 25) break;
  }
  return out;
}

/** Ajoute des tags à une note (après avoir enregistré ce qui est en cours d'écriture). */
export async function addTagsToNote(noteId: string, tags: string[]): Promise<void> {
  if (!tags.length) return;
  const st = useStore.getState();
  if (st.activeNote?.id === noteId) { callSaveNow(); await waitSaved(); }
  const note = await invoke<Note>("get_note", { id: noteId });
  const merged = [...note.tags, ...tags.filter((t) => !note.tags.some((x) => lower(x) === lower(t)))];
  await useStore.getState().updateNote(note.id, note.title, note.content, merged, note.folder, "Tags IA");
}

/** Ajoute des tâches à la fin d'une note. */
export async function addTasksToNote(noteId: string, tasks: string[]): Promise<void> {
  if (!tasks.length) return;
  const st = useStore.getState();
  if (st.activeNote?.id === noteId) { callSaveNow(); await waitSaved(); }
  const note = await invoke<Note>("get_note", { id: noteId });
  const html = tasks.reduce((h, t) => appendTaskToHtml(h, resolveTaskShortcuts(t)), note.content);
  await useStore.getState().updateNote(note.id, note.title, html, note.tags, note.folder, "Tâches IA");
}
