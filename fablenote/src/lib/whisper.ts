import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { msg } from "../i18n";

// Dictée vocale sur ce PC (whisper.cpp, src-tauri/src/whisper.rs) : l'audio enregistré est
// converti ici en WAV 16 kHz mono, puis transcrit par le moteur local. Rien n'est envoyé.

export interface WhisperModel { id: string; name: string; size: number; installed: boolean }
export interface WhisperStatus { engine_installed: boolean; engine_size: number; models: WhisperModel[]; recommended: string }

/** Description de chaque modèle, dans les listes de choix (dictée, réunion). */
export const MODEL_HINTS: Record<string, string> = {
  base: msg("Rapide · qualité correcte"),
  small: msg("Recommandé · bon en français"),
  turbo: msg("Le plus précis · plus lent sans carte graphique"),
};

export const getWhisperStatus = () => invoke<WhisperStatus>("whisper_status");

/** Modèle choisi pour la dictée (le premier installé si celui-ci a été supprimé). */
const MODEL_KEY = "natia_whisper_model";
export function chosenModel(status: WhisperStatus): WhisperModel | null {
  let saved: string | null = null;
  try { saved = localStorage.getItem(MODEL_KEY); } catch { /* stockage indisponible */ }
  const installed = status.models.filter((m) => m.installed);
  if (!status.engine_installed || installed.length === 0) return null;
  return installed.find((m) => m.id === saved) ?? installed.find((m) => m.id === status.recommended) ?? installed[0];
}
export function chooseModel(id: string) {
  try { localStorage.setItem(MODEL_KEY, id); } catch { /* stockage indisponible */ }
}

type Phase = "idle" | "running" | "done" | "error";
export const useWhisperSetup = create<{ phase: Phase; received: number; total: number; error: string }>(() => ({
  phase: "idle", received: 0, total: 0, error: "",
}));

/** Installe le moteur (si besoin) et le modèle `id` ; continue si le panneau est fermé. */
export async function installWhisper(id: string): Promise<void> {
  if (useWhisperSetup.getState().phase === "running") return;
  useWhisperSetup.setState({ phase: "running", received: 0, total: 0, error: "" });
  const unlisten = await listen<{ kind: string; received: number; total: number }>("llm-download", (e) => {
    if (e.payload.kind === "whisper") useWhisperSetup.setState({ received: e.payload.received, total: e.payload.total });
  });
  try {
    await invoke("whisper_install", { id });
    chooseModel(id);
    useWhisperSetup.setState({ phase: "done" });
  } catch (e) {
    useWhisperSetup.setState({ phase: "error", error: typeof e === "string" ? e : e instanceof Error ? e.message : String(e) });
  } finally {
    unlisten();
  }
}

/** Échantillons (mono, -1…1) → fichier WAV PCM 16 bits. */
export function encodeWav(samples: Float32Array, sampleRate: number): Uint8Array {
  const data = samples.length * 2;
  const buf = new ArrayBuffer(44 + data);
  const v = new DataView(buf);
  const ascii = (off: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  ascii(0, "RIFF"); v.setUint32(4, 36 + data, true); ascii(8, "WAVE");
  ascii(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  ascii(36, "data"); v.setUint32(40, data, true);
  for (let i = 0; i < samples.length; i++) {
    const x = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  }
  return new Uint8Array(buf);
}

/** Enregistrement du micro (webm/opus) → WAV 16 kHz mono, le format attendu par Whisper. */
export async function toWav16k(blob: Blob): Promise<Uint8Array> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const rate = 16000;
    const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start();
    const rendered = await offline.startRendering();
    return encodeWav(rendered.getChannelData(0), rate);
  } finally {
    ctx.close().catch(() => {});
  }
}

/** Transcrit un enregistrement avec le modèle `modelId`, dans la langue `lang`. */
export async function transcribe(blob: Blob, modelId: string, lang: string): Promise<string> {
  const wav = await toWav16k(blob);
  return invoke<string>("whisper_transcribe", wav, { headers: { "x-model": modelId, "x-lang": lang } });
}
