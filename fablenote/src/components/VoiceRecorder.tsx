import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Check, ChevronDown, ChevronUp, Download, GripVertical, Loader2, Mic, MicOff, Pause, Play, Sparkles, X } from "lucide-react";
import { aiStream } from "../lib/aiInvoke";
import { aiReady } from "../lib/aiSetup";
import { WhisperStatus, chooseModel, chosenModel, getWhisperStatus, installWhisper, transcribe, useWhisperSetup } from "../lib/whisper";
import { useStore } from "../store";
import { msg, tr, trError, useLang, useT } from "../i18n";

// Dictée vocale : enregistrement du micro, puis transcription sur ce PC par Whisper
// (lib/whisper.ts). Le moteur de reconnaissance de Chrome n'existe pas dans NATIA (WebView2) :
// il échouait toujours avec « network ».

const MODEL_HINTS: Record<string, string> = {
  base: msg("Rapide · qualité correcte"),
  small: msg("Recommandé · bon en français"),
  turbo: msg("Le plus précis · plus lent sans carte graphique"),
};

interface Props { onInsert: (text: string) => void; }

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function VoiceRecorder({ onInsert }: Props) {
  const { settings } = useStore();
  const t = useT();
  const lang = useLang((s) => s.lang);
  const setup = useWhisperSetup();

  const [status, setStatus]                 = useState<WhisperStatus | null>(null);
  const [pick, setPick]                     = useState("small");
  const [isRecording, setIsRecording]       = useState(false);
  const [isPaused, setIsPaused]             = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [text, setText]                     = useState("");
  const [seconds, setSeconds]               = useState(0);
  const [showPanel, setShowPanel]           = useState(false);
  const [collapsed, setCollapsed]           = useState(false);
  const [error, setError]                   = useState("");
  const [audioUrl, setAudioUrl]             = useState<string | null>(null);
  const [isPlaying, setIsPlaying]           = useState(false);
  const [aiText, setAiText]                 = useState("");
  const [isReformatting, setIsReformatting] = useState(false);
  const [showAiResult, setShowAiResult]     = useState(false);

  // Position du panneau flottant (en bas à droite au départ)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; initX: number; initY: number } | null>(null);

  const mediaRecRef  = useRef<MediaRecorder | null>(null);
  const chunksRef    = useRef<Blob[]>([]);
  const audioRef     = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef  = useRef<string | null>(null);
  const unlistensRef = useRef<Array<() => void>>([]);
  const timerRef     = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardedRef = useRef(false);

  const refreshStatus = () => getWhisperStatus().then((s) => { setStatus(s); setPick(s.recommended); return s; }).catch(() => null);

  useEffect(() => {
    refreshStatus();
    return () => {
      unlistensRef.current.forEach((fn) => fn());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);
  // Installation terminée : la dictée est prête.
  useEffect(() => { if (setup.phase === "done") refreshStatus(); }, [setup.phase]);
  useEffect(() => { audioUrlRef.current = audioUrl; }, [audioUrl]);
  useEffect(() => {
    if (showPanel && !pos) setPos({ x: window.innerWidth - 380 - 16, y: window.innerHeight - 380 - 16 });
  }, [showPanel]);

  const model = status ? chosenModel(status) : null;

  const tick = (on: boolean) => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (on) timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
  };

  const clearState = () => {
    chunksRef.current = [];
    setText(""); setSeconds(0); setIsPlaying(false);
    setAiText(""); setShowAiResult(false); setIsReformatting(false);
    setError(""); setIsPaused(false);
  };

  const runTranscription = async (blob: Blob) => {
    if (!model) return;
    setIsTranscribing(true);
    try {
      const result = await transcribe(blob, model.id, lang);
      if (discardedRef.current) return;
      setText(result);
      if (!result) setError(t("Aucune parole détectée"));
    } catch (e) {
      if (!discardedRef.current) setError(t("Erreur : {e}", { e: trError(e) }));
    } finally {
      setIsTranscribing(false);
    }
  };

  const start = async () => {
    setShowPanel(true);
    setCollapsed(false);
    if (!model) return; // le panneau propose l'installation
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    setAudioUrl(null);
    clearState();
    discardedRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (discardedRef.current || chunksRef.current.length === 0) return;
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
        runTranscription(blob);
      };
      mr.start(500);
      mediaRecRef.current = mr;
    } catch {
      setError(tr("Accès microphone refusé"));
      return;
    }
    setIsRecording(true);
    tick(true);
  };

  const pause = () => {
    if (mediaRecRef.current?.state === "recording") mediaRecRef.current.pause();
    setIsPaused(true); setIsRecording(false); tick(false);
  };

  const resume = () => {
    if (mediaRecRef.current?.state === "paused") mediaRecRef.current.resume();
    setIsPaused(false); setIsRecording(true); tick(true);
  };

  const stop = () => {
    const mr = mediaRecRef.current;
    if (mr && (mr.state === "recording" || mr.state === "paused")) mr.stop();
    setIsPaused(false); setIsRecording(false); tick(false);
  };

  const discard = () => {
    discardedRef.current = true;
    const mr = mediaRecRef.current;
    if (mr && (mr.state === "recording" || mr.state === "paused")) mr.stop();
    tick(false);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    unlistensRef.current.forEach((fn) => fn());
    unlistensRef.current = [];
    clearState();
    setAudioUrl(null);
    setIsRecording(false);
    setIsTranscribing(false);
    setShowPanel(false);
    setPos(null);
  };

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) { a.pause(); setIsPlaying(false); }
    else { a.play().catch(() => {}); setIsPlaying(true); }
  };

  const reformatWithAi = async () => {
    if (!text) return;
    setIsReformatting(true);
    setAiText("");
    setShowAiResult(true);
    unlistensRef.current.forEach((fn) => fn());
    unlistensRef.current = [];
    const acc = { value: "" };
    const u1 = await listen<string>("ollama-token", (ev) => { acc.value += ev.payload; setAiText(acc.value); });
    const u2 = await listen<string>("ollama-done", () => {
      setIsReformatting(false);
      unlistensRef.current.forEach((fn) => fn());
      unlistensRef.current = [];
    });
    unlistensRef.current = [u1, u2];
    try {
      await aiStream(
        settings,
        [
          tr("Tu es un expert en mise en forme de transcriptions audio. Tu reçois une transcription brute."),
          tr("Tâches :"),
          tr("- Corrige l'orthographe et la ponctuation"),
          tr("- Améliore la lisibilité et la structure (paragraphes, listes si utile)"),
          tr("Réponds UNIQUEMENT avec la transcription mise en forme, dans la langue de la transcription. Aucun commentaire."),
        ].join("\n"),
        text,
      );
    } catch (e: unknown) {
      setAiText(tr("Erreur : {e}", { e: e instanceof Error ? e.message : trError(e) }));
      setIsReformatting(false);
    }
  };

  // ── Déplacement du panneau ─────────────────────────────────────────────────
  const handleDragStart = (e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, initX: pos?.x ?? 0, initY: pos?.y ?? 0 };
  };
  const handleDragMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    setPos({ x: dragRef.current.initX + e.clientX - dragRef.current.startX, y: dragRef.current.initY + e.clientY - dragRef.current.startY });
  };
  const handleDragEnd = () => { dragRef.current = null; };

  const canAi = aiReady(settings);
  const installing = setup.phase === "running";
  const pct = setup.total > 0 ? Math.round((setup.received / setup.total) * 100) : 0;
  const gb = (bytes: number) => (bytes / 1e6 >= 1000 ? `${(bytes / 1e9).toLocaleString(undefined, { maximumFractionDigits: 1 })} Go` : `${Math.round(bytes / 1e6)} Mo`);

  const headline = !model
    ? t("Dictée vocale")
    : isRecording ? t("Enregistrement en cours…")
    : isPaused ? t("En pause")
    : isTranscribing ? t("Transcription…")
    : text ? t("Transcription terminée") : t("Dictée vocale");

  return (
    <>
      {/* Bouton de la barre de la note */}
      <button
        onClick={isRecording ? stop : start}
        title={isRecording ? t("Arrêter l'enregistrement") : t("Dictée vocale")}
        aria-label={isRecording ? t("Arrêter l'enregistrement") : t("Dictée vocale")}
        className={`p-1.5 rounded transition-colors ${
          isRecording ? "text-red-400 bg-red-400/10 animate-pulse" : "text-secondary hover:text-primary hover:bg-hover"
        }`}
      >
        {isRecording ? <MicOff size={17} /> : <Mic size={17} />}
      </button>

      {showPanel && pos && (
        <div className="fixed z-50 bg-panel border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden" style={{ left: pos.x, top: pos.y, width: 360 }}>
          {/* En-tête déplaçable */}
          <div
            className="flex items-center gap-2 px-3 py-2 border-b border-border bg-sidebar shrink-0 cursor-grab active:cursor-grabbing select-none"
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
          >
            <GripVertical size={13} className="text-muted shrink-0" />
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {(isRecording || isPaused) && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isPaused ? "bg-amber-400" : "bg-red-400 animate-pulse"}`} />}
              {isTranscribing && <Loader2 size={11} className="animate-spin text-accent shrink-0" />}
              <span className="text-xs text-muted truncate">{headline}</span>
              {(isRecording || isPaused) && <span className="text-[11px] text-muted/70 tabular-nums">{mmss(seconds)}</span>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setCollapsed((c) => !c)} className="p-0.5 text-muted hover:text-primary transition-colors" title={collapsed ? t("Agrandir") : t("Réduire")}>
                {collapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>
              <button onPointerDown={(e) => e.stopPropagation()} onClick={discard} title={t("Fermer")} className="p-0.5 text-muted hover:text-primary transition-colors">
                <X size={13} />
              </button>
            </div>
          </div>

          {!collapsed && (
            <>
              {/* Dictée pas encore installée */}
              {!model && status && (
                <div className="flex flex-col gap-2.5 px-4 py-3">
                  <p className="text-xs text-secondary leading-relaxed">
                    {t("La dictée fonctionne sur ce PC, sans rien envoyer sur internet. Choisissez un modèle à télécharger, une seule fois :")}
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {status.models.map((m) => (
                      <label key={m.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${pick === m.id ? "border-accent/50 bg-accent/5" : "border-border hover:border-accent/30"}`}>
                        <input type="radio" name="whisper-model" checked={pick === m.id} onChange={() => setPick(m.id)} className="accent-[var(--color-accent)]" disabled={installing} />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-medium text-primary">{m.name} · {gb(m.size)}</span>
                          <span className="block text-[10px] text-muted">{t(MODEL_HINTS[m.id] ?? "")}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {installing ? (
                    <div className="flex flex-col gap-1">
                      <div className="h-1.5 rounded-full bg-border overflow-hidden">
                        <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="text-[10px] text-muted">{t("Téléchargement… {p} %", { p: pct })}</p>
                    </div>
                  ) : (
                    <button onClick={() => { installWhisper(pick); }} className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium transition-colors">
                      <Download size={12} />{t("Installer la dictée")}
                    </button>
                  )}
                  {setup.phase === "error" && <p className="text-[11px] text-red-400 whitespace-pre-wrap">{trError(setup.error)}</p>}
                </div>
              )}

              {/* Prête, rien d'enregistré */}
              {model && !isRecording && !isPaused && !isTranscribing && !text && !error && (
                <div className="flex flex-col items-center gap-2 px-4 py-4">
                  <button onClick={start} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm transition-colors">
                    <Mic size={14} />{t("Commencer à parler")}
                  </button>
                  {status && status.models.filter((m) => m.installed).length > 1 && (
                    <select value={model.id} onChange={(e) => { chooseModel(e.target.value); refreshStatus(); }} className="bg-hover border border-border rounded-md px-2 py-1 text-[11px] text-secondary outline-none">
                      {status.models.filter((m) => m.installed).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </select>
                  )}
                </div>
              )}

              {isTranscribing && (
                <p className="px-4 py-3 text-xs text-muted flex items-center gap-2">
                  <Loader2 size={12} className="animate-spin text-accent" />{t("Whisper transcrit l'enregistrement sur ce PC…")}
                </p>
              )}

              {text && (
                <div className="px-4 py-3 max-h-52 overflow-y-auto">
                  <p className="text-xs text-primary leading-relaxed whitespace-pre-wrap">{text}</p>
                </div>
              )}

              {error && <p className="px-4 pb-2 pt-1 text-xs text-red-400 whitespace-pre-wrap">{error}</p>}

              {/* Réécouter */}
              {audioUrl && !isRecording && !isPaused && (
                <div className="flex items-center gap-2.5 px-4 py-2 border-t border-border/40 shrink-0 bg-hover/40">
                  <button onClick={togglePlay} className="flex items-center gap-1.5 text-xs text-secondary hover:text-primary transition-colors">
                    {isPlaying ? <Pause size={12} className="text-accent" /> : <Play size={12} className="text-accent" />}
                    <span>{isPlaying ? t("Pause") : t("Réécouter")}</span>
                  </button>
                  <audio ref={audioRef} src={audioUrl} onEnded={() => setIsPlaying(false)} className="hidden" />
                </div>
              )}

              {/* Mise en forme par l'IA */}
              {showAiResult && (
                <div className="flex flex-col gap-2 px-4 py-3 border-t border-border/50 shrink-0">
                  <div className="flex items-center gap-1.5 text-xs text-muted">
                    <Sparkles size={10} className="text-accent" />
                    <span>{t("Mise en forme IA")}</span>
                    {isReformatting && <Loader2 size={10} className="animate-spin text-accent ml-1" />}
                  </div>
                  {aiText && (
                    <div className="text-xs text-primary leading-relaxed whitespace-pre-wrap bg-hover rounded-lg px-3 py-2.5 max-h-40 overflow-y-auto">
                      {aiText}
                      {isReformatting && <span className="animate-pulse text-accent ml-0.5">▋</span>}
                    </div>
                  )}
                  {!isReformatting && aiText && (
                    <div className="flex justify-end">
                      <button onClick={() => { onInsert(aiText); discard(); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs transition-colors">
                        <Check size={11} />{t("Insérer la version IA")}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Après la transcription */}
              {!isRecording && !isPaused && !isTranscribing && text && (
                <div className="flex items-center justify-between px-4 py-2.5 border-t border-border shrink-0">
                  <div>
                    {canAi && !showAiResult && (
                      <button onClick={reformatWithAi} disabled={isReformatting} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-hover border border-border text-xs text-secondary hover:text-accent hover:border-accent/30 transition-colors disabled:opacity-40">
                        <Sparkles size={11} />{t("Reformater avec l'IA")}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button onClick={discard} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-hover border border-border text-xs text-secondary hover:text-primary transition-colors">
                      <X size={11} />{t("Ignorer")}
                    </button>
                    <button onClick={() => { onInsert(text); discard(); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs transition-colors">
                      <Check size={11} />{t("Insérer")}
                    </button>
                  </div>
                </div>
              )}

              {/* Pendant l'enregistrement */}
              {(isRecording || isPaused) && (
                <div className="flex justify-center gap-2 px-4 py-3 border-t border-border shrink-0">
                  {isRecording && (
                    <button onClick={pause} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-colors text-xs">
                      <Pause size={13} />{t("Pause")}
                    </button>
                  )}
                  {isPaused && (
                    <button onClick={resume} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-500/10 border border-green-500/20 text-green-600 hover:bg-green-500/20 transition-colors text-xs">
                      <Play size={13} />{t("Reprendre")}
                    </button>
                  )}
                  <button onClick={stop} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20 transition-colors text-xs">
                    <MicOff size={13} />{t("Arrêter et transcrire")}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
