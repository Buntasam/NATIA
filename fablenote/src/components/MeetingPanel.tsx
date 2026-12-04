import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Download, FileText, Loader2, Mic, Pause, Play, Sparkles, Square, Users, X } from "lucide-react";
import { useStore } from "../store";
import { aiReady } from "../lib/aiSetup";
import { MODEL_HINTS, WhisperStatus, chooseModel, chosenModel, getWhisperStatus, installWhisper, useWhisperSetup } from "../lib/whisper";
import {
  discardMeeting, pauseMeeting, resumeMeeting, startMeeting, stopMeeting, useMeeting, useMeetingPanel,
} from "../lib/meeting";
import { saveMeeting } from "../lib/meetingNote";
import { fmtTime, meetingTitle } from "../lib/meetingSummary";
import CloudAiNotice, { onlineProviderLabel } from "./CloudAiNotice";
import { trError, useLang, useLocale, useT } from "../i18n";

/** Mode réunion : enregistrer, voir la transcription arriver, puis créer la note du compte rendu.
 *  L'enregistrement vit dans lib/meeting.ts : fermer ou verrouiller ne l'interrompt pas. */
export default function MeetingPanel() {
  const open = useMeetingPanel((s) => s.open);
  const m = useMeeting();
  const settings = useStore((s) => s.settings);
  const t = useT();
  const lang = useLang((s) => s.lang);
  const loc = useLocale();
  const setup = useWhisperSetup();

  const [status, setStatus] = useState<WhisperStatus | null>(null);
  const [title, setTitle] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const refresh = () => getWhisperStatus().then(setStatus).catch(() => setStatus(null));
  useEffect(() => { if (open) refresh(); }, [open]);
  useEffect(() => { if (setup.phase === "done") refresh(); }, [setup.phase]);
  // La transcription la plus récente reste visible.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [m.segments.length, collapsed]);
  useEffect(() => { if (m.phase === "idle") { setConfirmDiscard(false); setCollapsed(false); } }, [m.phase]);

  if (!open && m.phase === "idle") return null;

  const model = status ? chosenModel(status) : null;
  const live = m.phase === "recording" || m.phase === "paused";
  const busy = live || m.phase === "finishing" || m.phase === "summarizing";
  const canAi = aiReady(settings);
  const online = onlineProviderLabel(settings.ai_provider);
  const installing = setup.phase === "running";
  const pct = setup.total > 0 ? Math.round((setup.received / setup.total) * 100) : 0;
  const size = (bytes: number) => (bytes >= 1e9
    ? t("{n} Go", { n: (bytes / 1e9).toLocaleString(loc, { maximumFractionDigits: 1 }) })
    : t("{n} Mo", { n: Math.round(bytes / 1e6) }));

  const headline =
    m.phase === "recording" ? t("Réunion en cours")
    : m.phase === "paused" ? t("En pause")
    : m.phase === "finishing" ? t("Fin de la transcription…")
    : m.phase === "review" ? t("Réunion terminée")
    : m.phase === "summarizing" ? t("Compte rendu…")
    : t("Mode réunion");

  const close = () => {
    if (busy) { setCollapsed(true); return; }
    if (m.phase === "review" && m.segments.length && !confirmDiscard) { setConfirmDiscard(true); return; }
    discardMeeting();
    useMeetingPanel.setState({ open: false });
  };

  const btn = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40";

  return (
    <section
      role="dialog"
      aria-label={t("Mode réunion")}
      className="fixed z-50 bottom-4 right-4 w-[360px] max-w-[calc(100vw-2rem)] bg-panel border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden"
    >
      <header className="flex items-center gap-2 px-3 py-2 border-b border-border bg-sidebar shrink-0">
        {live
          ? <span aria-hidden className={`w-2 h-2 rounded-full shrink-0 ${m.phase === "paused" ? "bg-amber-400" : "bg-red-500 animate-pulse"}`} />
          : <Users size={13} className="text-accent shrink-0" aria-hidden />}
        <span className="text-xs font-medium text-primary truncate">{headline}</span>
        {(live || m.phase === "finishing") && <span className="text-[11px] text-muted tabular-nums" aria-live="off">{fmtTime(m.seconds)}</span>}
        <div className="ml-auto flex items-center gap-0.5">
          <button onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? t("Agrandir") : t("Réduire")} title={collapsed ? t("Agrandir") : t("Réduire")} className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors">
            {collapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button onClick={close} aria-label={busy ? t("Réduire") : t("Fermer")} title={busy ? t("Réduire") : t("Fermer")} className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors">
            <X size={13} />
          </button>
        </div>
      </header>

      {!collapsed && (
        <div className="flex flex-col">
          {/* Whisper pas encore installé : l'utilisateur choisit le modèle. */}
          {m.phase === "idle" && status && !model && (
            <div className="flex flex-col gap-2.5 px-4 py-3">
              <p className="text-xs text-secondary leading-relaxed">
                {t("La réunion est transcrite sur ce PC, sans rien envoyer sur internet. Choisissez le modèle de reconnaissance à télécharger, une seule fois :")}
              </p>
              <div className="flex flex-col gap-1.5">
                {status.models.map((x) => (
                  <div key={x.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${x.id === status.recommended ? "border-accent/40 bg-accent/5" : "border-border"}`}>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-primary">{x.name} · {size(x.size)}</p>
                      <p className="text-[10px] text-muted">{t(MODEL_HINTS[x.id] ?? "")}</p>
                    </div>
                    <button
                      onClick={() => { installWhisper(x.id); }}
                      disabled={installing}
                      aria-label={t("Télécharger {name}", { name: x.name })}
                      className={`${btn} ${x.id === status.recommended ? "bg-accent hover:bg-accent-hover text-white" : "bg-hover border border-border text-secondary hover:text-primary"}`}
                    >
                      <Download size={11} />{t("Télécharger")}
                    </button>
                  </div>
                ))}
              </div>
              {installing && (
                <div className="flex flex-col gap-1" role="status">
                  <div className="h-1.5 rounded-full bg-border overflow-hidden">
                    <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[10px] text-muted">{t("Téléchargement… {p} %", { p: pct })}</p>
                </div>
              )}
              {setup.phase === "error" && <p className="text-[11px] text-red-400 whitespace-pre-wrap">{trError(setup.error)}</p>}
            </div>
          )}

          {/* Prêt à enregistrer */}
          {m.phase === "idle" && model && (
            <div className="flex flex-col gap-3 px-4 py-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-muted">{t("Titre de la note")}</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={meetingTitle(new Date(), loc)}
                  className="bg-hover border border-border rounded-md px-2.5 py-1.5 text-xs text-primary placeholder-muted outline-none focus:border-accent/50"
                />
              </label>
              {status && status.models.filter((x) => x.installed).length > 1 && (
                <label className="flex items-center gap-2">
                  <span className="text-[11px] text-muted">{t("Reconnaissance")}</span>
                  <select
                    value={model.id}
                    onChange={(e) => { chooseModel(e.target.value); refresh(); }}
                    className="flex-1 bg-hover border border-border rounded-md px-2 py-1 text-[11px] text-secondary outline-none"
                  >
                    {status.models.filter((x) => x.installed).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </label>
              )}
              <p className="text-[10px] text-muted leading-relaxed">
                {t("Le son est transcrit au fil de la réunion, sur ce PC. L'audio n'est pas gardé : seule la transcription va dans la note.")}
              </p>
              <button
                onClick={() => { startMeeting(model.id, lang, title); }}
                className="self-center flex items-center gap-2 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm transition-colors"
              >
                <Mic size={14} />{t("Démarrer l'enregistrement")}
              </button>
            </div>
          )}

          {/* Pendant la réunion et après : la transcription */}
          {m.phase !== "idle" && m.phase !== "error" && (
            <>
              {live && (
                <div className="px-4 pt-3" aria-hidden>
                  <div className="h-1 rounded-full bg-border overflow-hidden">
                    <div className="h-full bg-accent rounded-full transition-[width] duration-150" style={{ width: `${Math.round(m.level * 100)}%` }} />
                  </div>
                </div>
              )}
              <div ref={listRef} className="px-4 py-3 max-h-56 overflow-y-auto flex flex-col gap-1.5" aria-live="polite">
                {m.segments.length === 0 ? (
                  <p className="text-xs text-muted italic">
                    {live ? t("La transcription apparaît ici toutes les 30 secondes environ.") : m.pending ? "" : t("Aucune parole détectée")}
                  </p>
                ) : m.segments.map((s) => (
                  <p key={s.t} className="text-xs text-primary leading-relaxed">
                    <span className="text-[10px] text-muted tabular-nums mr-1.5">{fmtTime(s.t)}</span>{s.text}
                  </p>
                ))}
                {m.pending > 0 && (
                  <p className="text-[11px] text-muted flex items-center gap-1.5" role="status">
                    <Loader2 size={11} className="animate-spin text-accent" />
                    {t("Transcription en cours ({n} en attente)", { n: m.pending })}
                  </p>
                )}
              </div>
            </>
          )}

          {m.phase === "summarizing" && (
            <p className="px-4 pb-3 text-xs text-secondary flex items-center gap-2" role="status">
              <Loader2 size={12} className="animate-spin text-accent" />{m.step || t("Compte rendu…")}
            </p>
          )}

          {m.error && <p className="px-4 pb-2 text-[11px] text-red-400 whitespace-pre-wrap" role="alert">{trError(m.error)}</p>}

          {/* Boutons pendant l'enregistrement */}
          {live && (
            <div className="flex justify-center gap-2 px-4 py-3 border-t border-border">
              {m.phase === "recording" ? (
                <button onClick={pauseMeeting} className={`${btn} bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20`}>
                  <Pause size={12} />{t("Pause")}
                </button>
              ) : (
                <button onClick={resumeMeeting} className={`${btn} bg-green-500/10 border border-green-500/20 text-green-600 hover:bg-green-500/20`}>
                  <Play size={12} />{t("Reprendre")}
                </button>
              )}
              <button onClick={() => { stopMeeting(); }} className={`${btn} bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500/20`}>
                <Square size={11} />{t("Terminer la réunion")}
              </button>
            </div>
          )}

          {/* Réunion terminée : créer la note */}
          {m.phase === "review" && (
            <div className="flex flex-col gap-2 px-4 py-3 border-t border-border">
              {m.segments.length > 0 && (canAi ? (
                <>
                  <button onClick={() => { saveMeeting(true); }} className={`${btn} justify-center bg-accent hover:bg-accent-hover text-white`}>
                    <Sparkles size={12} />{t("Créer la note avec le compte rendu")}
                  </button>
                  <p className="text-[10px] text-muted leading-snug">{t("Résumé, décisions et tâches avec leurs échéances, rédigés par l'IA ; la transcription complète suit.")}</p>
                  <CloudAiNotice service={online} />
                </>
              ) : (
                <p className="text-[10px] text-muted leading-snug">{t("Configurez une IA (Paramètres → IA) pour obtenir aussi un compte rendu : résumé, décisions et tâches.")}</p>
              ))}
              <div className="flex gap-2">
                {m.segments.length > 0 && (
                  <button onClick={() => { saveMeeting(false); }} className={`${btn} flex-1 justify-center bg-hover border border-border text-secondary hover:text-primary`}>
                    <FileText size={12} />{t("Transcription seule")}
                  </button>
                )}
                <button
                  onClick={() => {
                    if (m.segments.length && !confirmDiscard) { setConfirmDiscard(true); return; }
                    discardMeeting(); useMeetingPanel.setState({ open: false });
                  }}
                  className={`${btn} ${m.segments.length ? "" : "flex-1"} justify-center bg-hover border border-border ${confirmDiscard ? "text-red-500 border-red-500/30" : "text-secondary hover:text-primary"}`}
                >
                  <X size={12} />{confirmDiscard ? t("Confirmer : tout effacer") : t("Abandonner")}
                </button>
              </div>
            </div>
          )}

          {m.phase === "error" && (
            <div className="flex justify-end px-4 py-3 border-t border-border">
              <button onClick={() => discardMeeting()} className={`${btn} bg-hover border border-border text-secondary hover:text-primary`}>{t("Retour")}</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
