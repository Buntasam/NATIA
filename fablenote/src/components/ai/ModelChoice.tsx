import { Check, Download } from "lucide-react";
import { useLocale, useT } from "../../i18n";
import { LocalAiInfo, MODEL_DESC } from "../../lib/aiSetup";

/** Liste des modèles de l'IA intégrée : l'utilisateur choisit lequel télécharger.
 *  Rien ne part sans ce clic ; le badge indique celui qui convient le mieux au PC. */
export function ModelChoice({ info, onPick, compact = false }: {
  info: LocalAiInfo;
  onPick: (id: string) => void;
  compact?: boolean;
}) {
  const t = useT();
  const loc = useLocale();
  const gb = (bytes: number) => t("{n} Go", { n: (bytes / 1e9).toLocaleString(loc, { maximumFractionDigits: 1 }) });

  return (
    <div className="flex flex-col gap-1.5">
      {info.models.map((m) => {
        const best = m.id === info.recommended;
        return (
          <div key={m.id} className={`flex items-center gap-2 rounded-lg border ${compact ? "px-2.5 py-1.5" : "px-3 py-2"} ${best ? "border-accent/40 bg-accent/5" : "border-border bg-panel/60"}`}>
            <div className="flex-1 min-w-0">
              <p className={`${compact ? "text-xs" : "text-sm"} font-medium text-primary flex items-center gap-1.5 flex-wrap`}>
                {m.name}
                {best && <span className="text-[9px] px-1.5 py-0.5 rounded bg-accent/15 text-accent border border-accent/25">{t("Recommandé pour ce PC")}</span>}
              </p>
              <p className="text-[10px] text-muted mt-0.5">
                {MODEL_DESC[m.id] ? `${t(MODEL_DESC[m.id])} · ` : ""}{gb(m.size)}
              </p>
            </div>
            <button
              onClick={() => onPick(m.id)}
              aria-label={m.installed ? t("Utiliser {name}", { name: m.name }) : t("Télécharger {name}", { name: m.name })}
              className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${best ? "bg-accent hover:bg-accent-hover text-white" : "bg-hover border border-border text-secondary hover:text-primary hover:border-accent/40"}`}
            >
              {m.installed ? <><Check size={11} />{t("Utiliser")}</> : <><Download size={11} />{t("Télécharger")}</>}
            </button>
          </div>
        );
      })}
    </div>
  );
}
