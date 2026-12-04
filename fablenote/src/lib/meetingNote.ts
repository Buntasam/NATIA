import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";
import { aiChat } from "./aiInvoke";
import { promptLang } from "../i18n/prompts";
import { locale, tr, trError, useLang } from "../i18n";
import { resetMeeting, useMeeting, useMeetingPanel } from "./meeting";
import {
  meetingHtml, meetingTitle, mergePrompt, parseSummary, partPrompt, splitForSummary,
  summaryPrompt, summarySystem, transcriptText, type MeetingSummary,
} from "./meetingSummary";
import type { Note, Settings } from "../types";

// Fin d'une réunion : compte rendu par l'IA choisie (si demandé), puis note créée et ouverte.

/** Attend que l'app soit déverrouillée (la note est chiffrée avec la clé de session). */
function whenUnlocked(): Promise<void> {
  if (!useStore.getState().isLocked) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useStore.subscribe((s) => { if (!s.isLocked) { stop(); resolve(); } });
  });
}

/** Compte rendu de la transcription ; les longues réunions sont résumées par parties. */
export async function summarize(transcript: string, onStep: (step: string) => void): Promise<MeetingSummary> {
  const lang = promptLang();
  // Réglages de l'utilisateur, sans la consigne de longueur (elle couperait le compte rendu).
  const settings: Settings = { ...useStore.getState().settings, prompt_intensity: "medium", temperature: 0.3 };
  const system = summarySystem(lang);
  const parts = splitForSummary(transcript);
  if (parts.length === 1) {
    onStep(tr("Rédaction du compte rendu…"));
    return parseSummary(await aiChat(settings, system, summaryPrompt(transcript, lang)));
  }
  const notes: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    onStep(tr("Lecture de la partie {i} sur {n}…", { i: i + 1, n: parts.length }));
    notes.push(await aiChat(settings, system, partPrompt(parts[i], i, parts.length, lang)));
  }
  onStep(tr("Rédaction du compte rendu…"));
  return parseSummary(await aiChat(settings, system, mergePrompt(notes, lang)));
}

/** Enregistre la réunion dans une nouvelle note (avec compte rendu si `withSummary`) et l'ouvre. */
export async function saveMeeting(withSummary: boolean): Promise<void> {
  const m = useMeeting.getState();
  if (m.phase !== "review") return;
  let summary: MeetingSummary | null = null;
  if (withSummary && m.segments.length) {
    useMeeting.setState({ phase: "summarizing", error: "", step: "" });
    try {
      summary = await summarize(transcriptText(m.segments), (step) => useMeeting.setState({ step }));
    } catch (e) {
      // La transcription n'est pas perdue : on peut réessayer ou la garder seule.
      useMeeting.setState({ phase: "review", step: "", error: tr("Compte rendu impossible : {e}", { e: trError(e) }) });
      return;
    }
  }
  await whenUnlocked();
  const title = m.title.trim() || meetingTitle(new Date(m.startedAt), locale());
  const content = meetingHtml({ duration: m.seconds, summary, segments: m.segments });
  const tag = useLang.getState().lang === "en" ? "meeting" : "réunion";
  try {
    const note = await invoke<Note>("create_note", { title, content, tags: [tag], folder: null });
    const st = useStore.getState();
    await st.loadNotes();
    await st.selectNote(note.id);
  } catch (e) {
    useMeeting.setState({ phase: "review", step: "", error: tr("Note impossible à créer : {e}", { e: trError(e) }) });
    return;
  }
  resetMeeting();
  useMeetingPanel.setState({ open: false });
}
