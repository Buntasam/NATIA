import { useState } from "react";
import { Trash2 as TrashIcon } from "lucide-react";
import { useStore } from "../../store";
import { Section } from "./SettingsWidgets";
import { useT } from "../../i18n";

export default function MemorySettings() {
  const { memoryEnabled, setMemoryEnabled, memoryGraphEnabled, setMemoryGraphEnabled, memoryNodes, clearMemoryNodes } = useStore();
  /** Ferme les paramètres et ouvre le graphe (il n'a plus de bouton dans la barre latérale). */
  const openGraph = () => {
    const st = useStore.getState();
    if (st.showSettings) st.toggleSettings();
    if (!st.showGraph) st.toggleGraph();
  };
  const [confirmClear, setConfirmClear] = useState(false);
  const t = useT();
  return (
    <>
      <Section title={t("Mémoire IA")}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Mémoire persistante")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Collecte le contexte de vos projets, sujets et habitudes")}</p>
          </div>
          <button
            role="switch"
            aria-checked={memoryEnabled}
            aria-label={t("Mémoire persistante")}
            onClick={() => setMemoryEnabled(!memoryEnabled)}
            className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${memoryEnabled ? "bg-accent" : "bg-border"}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${memoryEnabled ? "left-[18px]" : "left-0.5"}`} />
          </button>
        </div>

        {memoryEnabled && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-secondary">{t("Graphe neuronal")}</p>
                <p className="text-[10px] text-muted mt-0.5">{t("Visualise la mémoire sous forme de réseau de nœuds")}</p>
              </div>
              <button
                role="switch"
                aria-checked={memoryGraphEnabled}
                aria-label={t("Graphe neuronal")}
                onClick={() => setMemoryGraphEnabled(!memoryGraphEnabled)}
                className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${memoryGraphEnabled ? "bg-accent" : "bg-border"}`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${memoryGraphEnabled ? "left-[18px]" : "left-0.5"}`} />
              </button>
            </div>

            <button
              onClick={openGraph}
              className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent/10 border border-accent/30 text-xs text-accent hover:bg-accent/20 transition-colors"
            >
              {t("Ouvrir le graphe")}
            </button>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-hover border border-border">
              <div className="flex flex-col gap-0.5">
                <p className="text-xs text-secondary font-medium">{t("Nœuds manuels")}</p>
                <p className="text-[10px] text-muted">{memoryNodes.length === 1 ? t("{n} enregistré", { n: 1 }) : t("{n} enregistrés", { n: memoryNodes.length })}</p>
              </div>
              {memoryNodes.length > 0 && (
                <button
                  onClick={() => {
                    if (confirmClear) { clearMemoryNodes(); setConfirmClear(false); }
                    else { setConfirmClear(true); setTimeout(() => setConfirmClear(false), 3000); }
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-colors shrink-0 ${
                    confirmClear
                      ? "bg-red-400/15 border border-red-400/30 text-red-400"
                      : "bg-hover border border-border text-muted hover:text-red-400 hover:border-red-400/30"
                  }`}
                >
                  <TrashIcon size={10} />
                  {confirmClear ? t("Confirmer la suppression") : t("Vider")}
                </button>
              )}
            </div>
          </>
        )}
      </Section>
    </>
  );
}
