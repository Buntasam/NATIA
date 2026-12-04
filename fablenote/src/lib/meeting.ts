import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { encodeWav } from "./whisper";
import { cleanSegment, type Segment } from "./meetingSummary";

// Mode réunion : le micro est enregistré en 16 kHz mono et découpé en morceaux d'environ
// 30 secondes, coupés dans un silence. Chaque morceau est transcrit sur ce PC (Whisper)
// pendant que la réunion continue : à la fin, il ne reste presque rien à attendre.
//
// Tout vit ici, hors de React : l'enregistrement continue si l'app se verrouille
// (l'interface est alors démontée). L'audio n'est jamais écrit dans une note ;
// chaque morceau n'existe sur le disque que le temps de sa transcription (whisper.rs).

export const RATE = 16000;
/** Un morceau est coupé entre MIN_CUT et MAX_CUT secondes, au moment le plus calme. */
const MIN_CUT = 20;
const MAX_CUT = 30;
/** Fenêtre d'analyse du volume, en échantillons (100 ms). */
const WINDOW = RATE / 10;
/** En dessous de ce volume (RMS), un morceau entier est considéré comme silencieux. */
const SILENCE_RMS = 0.006;

export type MeetingPhase = "idle" | "recording" | "paused" | "finishing" | "review" | "summarizing" | "error";

interface MeetingState {
  phase: MeetingPhase;
  /** Début de la réunion (pour le titre de la note). */
  startedAt: number;
  /** Secondes enregistrées (hors pauses). */
  seconds: number;
  segments: Segment[];
  /** Morceaux en attente de transcription. */
  pending: number;
  /** Volume actuel du micro, 0…1, pour l'indicateur. */
  level: number;
  error: string;
  title: string;
  /** Étape du compte rendu en cours (« Partie 2 sur 4 »…). */
  step: string;
}

const initial: MeetingState = {
  phase: "idle", startedAt: 0, seconds: 0, segments: [], pending: 0, level: 0, error: "", title: "", step: "",
};

export const useMeeting = create<MeetingState>(() => ({ ...initial }));

/** Le panneau de réunion est-il ouvert (même avant le premier enregistrement) ? */
export const useMeetingPanel = create<{ open: boolean }>(() => ({ open: false }));
export const openMeetingPanel = () => useMeetingPanel.setState({ open: true });

/** Une réunion est-elle en cours (enregistrement ou transcription) ? Empêche le verrouillage pour inactivité. */
export function meetingBusy(): boolean {
  const p = useMeeting.getState().phase;
  return p === "recording" || p === "paused" || p === "finishing" || p === "summarizing";
}

// ─── Découpe ──────────────────────────────────────────────────────────────────

export function rms(samples: Float32Array, from = 0, to = samples.length): number {
  let sum = 0;
  const end = Math.min(to, samples.length);
  for (let i = from; i < end; i++) sum += samples[i] * samples[i];
  return end > from ? Math.sqrt(sum / (end - from)) : 0;
}

/**
 * Où couper le tampon : null tant qu'il fait moins de MAX_CUT secondes, sinon
 * l'indice de la fenêtre la plus calme entre MIN_CUT et MAX_CUT secondes.
 */
export function findCut(buf: Float32Array, rate = RATE): number | null {
  if (buf.length < MAX_CUT * rate) return null;
  const win = rate / 10;
  let best = MAX_CUT * rate;
  let bestLevel = Infinity;
  for (let i = MIN_CUT * rate; i + win <= MAX_CUT * rate; i += win) {
    const level = rms(buf, i, i + win);
    if (level < bestLevel) { bestLevel = level; best = i + win / 2; }
  }
  return Math.floor(best);
}

// ─── Enregistrement ───────────────────────────────────────────────────────────

let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let node: ScriptProcessorNode | null = null;
/** Échantillons pas encore envoyés en transcription. */
let buffer = new Float32Array(0);
/** Position (en secondes de réunion) du début du tampon. */
let bufferStart = 0;
/** Échantillons reçus depuis le début (hors pauses). */
let total = 0;
let queue: Promise<void> = Promise.resolve();
let modelId = "";
/** Numéro de la réunion : une transcription d'une réunion abandonnée est ignorée. */
let session = 0;
let lang = "fr";

function append(chunk: Float32Array) {
  const next = new Float32Array(buffer.length + chunk.length);
  next.set(buffer);
  next.set(chunk, buffer.length);
  buffer = next;
}

/** Envoie le début du tampon (jusqu'à `end`) en transcription. */
function flush(end = buffer.length) {
  if (end <= 0) return;
  const piece = buffer.slice(0, end);
  const start = bufferStart;
  buffer = buffer.slice(end);
  bufferStart += end / RATE;
  if (rms(piece) < SILENCE_RMS) return; // silence : Whisper y « entendrait » des phrases
  const id = session;
  useMeeting.setState((s) => ({ pending: s.pending + 1 }));
  queue = queue.then(async () => {
    if (id !== session) return;
    try {
      const wav = encodeWav(piece, RATE);
      const raw = await invoke<string>("whisper_transcribe", wav, { headers: { "x-model": modelId, "x-lang": lang } });
      const text = cleanSegment(raw);
      if (id !== session) return;
      if (text) useMeeting.setState((s) => ({ segments: [...s.segments, { t: start, text }].sort((a, b) => a.t - b.t) }));
    } catch (e) {
      console.error("[réunion] transcription", e);
      if (id === session) useMeeting.setState({ error: typeof e === "string" ? e : e instanceof Error ? e.message : String(e) });
    } finally {
      if (id === session) useMeeting.setState((s) => ({ pending: s.pending - 1 }));
    }
  });
}

function onAudio(e: AudioProcessingEvent) {
  const phase = useMeeting.getState().phase;
  const data = e.inputBuffer.getChannelData(0);
  const level = Math.min(1, rms(data) * 8);
  if (phase !== "recording") { useMeeting.setState({ level: 0 }); return; }
  append(new Float32Array(data));
  total += data.length;
  const seconds = Math.floor(total / RATE);
  if (seconds !== useMeeting.getState().seconds || Math.abs(level - useMeeting.getState().level) > 0.05) {
    useMeeting.setState({ seconds, level });
  }
  const cut = findCut(buffer);
  if (cut !== null) flush(cut);
}

function release() {
  node?.disconnect();
  node = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  ctx?.close().catch(() => {});
  ctx = null;
}

/** Démarre l'enregistrement avec le modèle Whisper `model`, dans la langue `language`. */
export async function startMeeting(model: string, language: string, title = ""): Promise<void> {
  if (meetingBusy()) return;
  session++;
  modelId = model;
  lang = language;
  buffer = new Float32Array(0);
  bufferStart = 0;
  total = 0;
  queue = Promise.resolve();
  useMeeting.setState({ ...initial, phase: "recording", startedAt: Date.now(), title });
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    // Le navigateur rééchantillonne le micro en 16 kHz : le format attendu par Whisper.
    ctx = new AudioContext({ sampleRate: RATE });
    const source = ctx.createMediaStreamSource(stream);
    node = ctx.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = onAudio;
    source.connect(node);
    // Le nœud doit être relié à la sortie pour recevoir le son ; il n'écrit que du silence.
    node.connect(ctx.destination);
  } catch (e) {
    release();
    const err = e instanceof Error && e.name === "NotAllowedError"
      ? "Micro refusé : autorisez l'accès au micro dans les paramètres de confidentialité de Windows"
      : e instanceof Error ? e.message : String(e);
    useMeeting.setState({ phase: "error", error: err });
  }
}

export function pauseMeeting() {
  if (useMeeting.getState().phase !== "recording") return;
  flush(); // ce qui a été dit avant la pause est transcrit tout de suite
  useMeeting.setState({ phase: "paused", level: 0 });
}

export function resumeMeeting() {
  if (useMeeting.getState().phase === "paused") useMeeting.setState({ phase: "recording" });
}

/** Arrête l'enregistrement et attend la fin des transcriptions. */
export async function stopMeeting(): Promise<void> {
  const phase = useMeeting.getState().phase;
  if (phase !== "recording" && phase !== "paused") return;
  useMeeting.setState({ phase: "finishing", level: 0 });
  release();
  flush();
  await queue;
  useMeeting.setState({ phase: "review" });
}

/** Abandonne la réunion : rien n'est gardé. */
export function discardMeeting() {
  session++;
  release();
  buffer = new Float32Array(0);
  queue = Promise.resolve();
  useMeeting.setState({ ...initial });
}

/** Réunion terminée et enregistrée : retour à l'état de départ. */
export function resetMeeting() {
  useMeeting.setState({ ...initial });
}
