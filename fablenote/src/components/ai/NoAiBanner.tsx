import { useEffect, useState } from "react";
import { Cpu, Loader2, Settings2, Sparkles } from "lucide-react";
import { useStore } from "../../store";
import { LocalAiInfo, getLocalAiInfo, installLocalAi, useAiSetup } from "../../lib/aiSetup";
import { trError, useT } from "../../i18n";

/** Panneau IA sans IA prête : au lieu d'une erreur au premier essai, l'installation en un clic. */
export function NoAiBanner() {
  const t = useT();
  const setup = useAiSetup();
  const [info, setInfo] = useState<LocalAiInfo | null>(null);
  useEffect(() => { getLocalAiInfo().then(setInfo).catch(() => {}); }, []);
  const model = info?.models.find((m) => m.id === info.recommended);
  const busy = setup.phase === "engine" || setup.phase === "model";
  const pct = setup.total > 0 ? Math.round((setup.received / setup.total) * 100) : 0;
  const openAiSettings = () => { localStorage.setItem("natia_settings_cat", "ai"); useStore.getState().toggleSettings(); };

  return (
    <div className="mx-3 mb-2 flex flex-col gap-2 px-3 py-3 rounded-xl border border-accent/30 bg-accent/5">
      <p className="flex items-center gap-1.5 text-sm font-medium text-primary"><Sparkles size={14} className="text-accent" />{t("Aucune IA n'est encore prête")}</p>
      <p className="text-[11px] text-muted leading-relaxed">
        {model
          ? t("L'IA intégrée tourne sur ce PC, sans rien envoyer sur internet. Modèle conseillé pour votre PC : {name} ({size} Go).", { name: model.name, size: (model.size / 1e9).toLocaleString(undefined, { maximumFractionDigits: 1 }) })
          : t("L'IA intégrée tourne sur ce PC, sans rien envoyer sur internet.")}
      </p>
      {busy ? (
        <div className="flex flex-col gap-1">
          <div className="h-1.5 rounded-full bg-border overflow-hidden">
            <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[10px] text-muted flex items-center gap-1"><Loader2 size={10} className="animate-spin" />
            {setup.phase === "engine" ? t("Téléchargement du moteur… {p} %", { p: pct }) : t("Téléchargement du modèle… {p} %", { p: pct })}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { installLocalAi(); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium transition-colors">
            <Cpu size={12} />{t("Installer l'IA intégrée (1 clic)")}
          </button>
          <button onClick={openAiSettings} className="flex items-center gap-1 text-[11px] text-muted hover:text-primary transition-colors">
            <Settings2 size={11} />{t("Autre choix (clé API, Ollama)…")}
          </button>
        </div>
      )}
      {setup.phase === "error" && <p className="text-[11px] text-red-400">{trError(setup.error)}</p>}
    </div>
  );
}
