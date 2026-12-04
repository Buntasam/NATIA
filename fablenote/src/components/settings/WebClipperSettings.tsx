import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, FolderOpen, Globe, Link2Off, Loader2 } from "lucide-react";
import { Section } from "./SettingsWidgets";
import { trError, useT } from "../../i18n";

interface ClipperStatus { connected: boolean; extension_dir: string; extension_id: string }

/** Capture web : connecter NATIA à Chrome / Edge, puis charger l'extension fournie. */
export default function WebClipperSettings() {
  const t = useT();
  const [status, setStatus] = useState<ClipperStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { invoke<ClipperStatus>("clipper_status").then(setStatus).catch(() => setStatus(null)); }, []);

  const run = async (cmd: "clipper_connect" | "clipper_disconnect" | "clipper_open_folder") => {
    setBusy(true); setError("");
    try {
      const res = await invoke<ClipperStatus | null>(cmd);
      if (res) setStatus(res);
    } catch (e) { setError(trError(e)); }
    finally { setBusy(false); }
  };

  const btn = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 shrink-0";
  const step = (n: number, text: string) => (
    <li className="flex gap-2 text-xs text-secondary leading-relaxed">
      <span className="w-4 h-4 mt-0.5 rounded-full bg-accent/15 text-accent text-[10px] font-semibold flex items-center justify-center shrink-0">{n}</span>
      <span>{text}</span>
    </li>
  );

  return (
    <Section title={t("Capture web")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-secondary flex items-center gap-1.5"><Globe size={13} className="text-accent" />{t("Extension pour Chrome et Edge")}</p>
          <p className="text-[10px] text-muted mt-0.5 leading-relaxed">
            {t("Envoyez une page, un texte sélectionné ou un lien dans NATIA en un clic (ou Alt+Maj+N dans le navigateur). La page va directement du navigateur à NATIA, sans passer par internet ; les images ne sont pas reprises.")}
          </p>
        </div>
        {status?.connected ? (
          <span className="flex items-center gap-1 text-[11px] text-green-600 dark:text-green-400 shrink-0 mt-0.5"><Check size={12} />{t("Connectée")}</span>
        ) : (
          <button onClick={() => run("clipper_connect")} disabled={busy || !status} className={`${btn} bg-accent hover:bg-accent-hover text-white`}>
            {busy ? <Loader2 size={11} className="animate-spin" /> : <Globe size={11} />}{t("Connecter au navigateur")}
          </button>
        )}
      </div>

      {status?.connected && (
        <>
          <ol className="flex flex-col gap-1.5 mt-3">
            {step(1, t("Dans Chrome ou Edge, ouvrez la page des extensions (chrome://extensions ou edge://extensions) et activez le « Mode développeur »."))}
            {step(2, t("Cliquez sur « Charger l'extension non empaquetée » et choisissez le dossier de l'extension (bouton ci-dessous)."))}
            {step(3, t("Épinglez l'icône NATIA dans la barre du navigateur : un clic, et la page arrive dans vos notes, avec le tag « web »."))}
          </ol>
          <div className="flex items-center gap-2 mt-3">
            <button onClick={() => run("clipper_open_folder")} disabled={busy} className={`${btn} bg-hover border border-border text-secondary hover:text-primary hover:border-accent/40`}>
              <FolderOpen size={11} />{t("Ouvrir le dossier de l'extension")}
            </button>
            <button onClick={() => run("clipper_disconnect")} disabled={busy} className={`${btn} text-muted hover:text-red-500`}>
              <Link2Off size={11} />{t("Déconnecter")}
            </button>
          </div>
          <p className="text-[10px] text-muted mt-2 break-all select-text">{status.extension_dir}</p>
        </>
      )}
      {error && <p className="text-[11px] text-red-400 mt-2" role="alert">{error}</p>}
    </Section>
  );
}
