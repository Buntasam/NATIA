import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useStore } from "../store";
import type { Settings } from "../types";

// Installation de l'IA intégrée en un clic (moteur llama.cpp + modèle conseillé pour ce PC),
// lancée depuis l'assistant de bienvenue ou le panneau IA. Elle continue si on change d'écran :
// l'état est gardé ici, la progression arrive par l'événement « llm-download » (llm.rs).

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

/** Installe le moteur et le modèle conseillé, puis les choisit comme IA de NATIA. */
export async function installLocalAi(): Promise<void> {
  const { phase } = useAiSetup.getState();
  if (phase === "engine" || phase === "model") return;
  useAiSetup.setState({ phase: "engine", received: 0, total: 0, error: "" });
  const unlisten = await listen<{ kind: string; received: number; total: number }>("llm-download", (e) => {
    useAiSetup.setState({ phase: e.payload.kind === "engine" ? "engine" : "model", received: e.payload.received, total: e.payload.total });
  });
  try {
    await invoke("llm_install_engine");
    const info = await getLocalAiInfo();
    const id = info.recommended;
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
