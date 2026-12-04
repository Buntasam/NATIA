import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useStore } from "../store";
import { msg } from "../i18n";
import type { Settings } from "../types";

// Installation de l'IA intégrée (moteur llama.cpp + le modèle choisi par l'utilisateur ; rien
// n'est téléchargé sans ce choix), lancée depuis l'assistant de bienvenue ou le panneau IA.
// Elle continue si on change d'écran : l'état est gardé ici, la progression arrive par
// l'événement « llm-download » (llm.rs).

/** À quel PC convient chaque modèle (le badge « Recommandé » vient de llm_status). */
export const MODEL_DESC: Record<string, string> = {
  "gemma3-1b": msg("Léger · PC modeste (8 Go de RAM)"),
  "gemma3-4b": msg("Équilibré · 16 Go de RAM ou petite carte graphique"),
  "phi4-mini": msg("Alternative à Gemma 3 4B · licence MIT"),
  "mistral-7b": msg("Puissant · carte graphique de 6 Go ou plus"),
  "gemma3-12b": msg("Très puissant · carte graphique de 10 Go ou plus"),
};

export interface LocalAiInfo {
  engine_installed: boolean;
  engine_size: number;
  recommended: string;
  ram_gb: number;
  gpu: { name: string; vram_mib: number } | null;
  models: { id: string; name: string; size: number; installed: boolean }[];
}

type Phase = "idle" | "engine" | "model" | "done" | "error";

export const useAiSetup = create<{ phase: Phase; received: number; total: number; error: string; model: string }>(() => ({
  phase: "idle", received: 0, total: 0, error: "", model: "",
}));

export const getLocalAiInfo = () => invoke<LocalAiInfo>("llm_status");

/** L'IA choisie est-elle prête à répondre ? */
export function aiReady(s: Settings): boolean {
  switch (s.ai_provider) {
    case "local": return !!s.local_model;
    case "claude": return !!s.claude_api_key;
    case "openai": return !!s.openai_api_key;
    case "gemini": return !!s.gemini_api_key;
    case "mistral": return !!s.mistral_api_key;
    case "claude_cli": return true;
    case "ollama": return !!s.default_model;
    default: return false;
  }
}

/** Installe le moteur (s'il manque) et le modèle choisi, puis en fait l'IA de NATIA. */
export async function installLocalAi(id: string): Promise<void> {
  const { phase } = useAiSetup.getState();
  if (phase === "engine" || phase === "model") return;
  useAiSetup.setState({ phase: "engine", received: 0, total: 0, error: "", model: id });
  const unlisten = await listen<{ kind: string; received: number; total: number }>("llm-download", (e) => {
    useAiSetup.setState({ phase: e.payload.kind === "engine" ? "engine" : "model", received: e.payload.received, total: e.payload.total });
  });
  try {
    await invoke("llm_install_engine");   // sans effet s'il est déjà là
    const info = await getLocalAiInfo();
    useAiSetup.setState({ phase: "model", received: 0, total: info.models.find((m) => m.id === id)?.size ?? 0, model: id });
    await invoke("llm_download_model", { id });
    const st = useStore.getState();
    await st.saveSettings({ ...st.settings, ai_provider: "local", local_model: id });
    useAiSetup.setState({ phase: "done" });
  } catch (e) {
    useAiSetup.setState({ phase: "error", error: typeof e === "string" ? e : e instanceof Error ? e.message : String(e) });
  } finally {
    unlisten();
  }
}
