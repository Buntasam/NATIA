import { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useStore } from "../store";
import { useT } from "../i18n";
import { NatiaSymbol } from "./Brand";

/** Hauteur de la barre ; les fenêtres plein écran de l'app (.fixed.inset-0) commencent dessous. */
const HEIGHT = 32;

/** Barre de titre aux couleurs du thème (la barre de Windows est masquée, voir
 *  tauri.conf.json). Glisser pour déplacer, double-clic pour agrandir ; cachée en mode focus
 *  (plein écran). Le bouton × suit le même chemin que la croix de Windows (onCloseRequested). */
export default function TitleBar() {
  const t = useT();
  const title = useStore((s) => s.activeNote?.title);
  const locked = useStore((s) => s.hasPassword && s.isLocked);
  const [maximized, setMaximized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const win = getCurrentWindow();
    const sync = () => {
      win.isMaximized().then(setMaximized).catch(() => {});
      win.isFullscreen().then(setFullscreen).catch(() => {});
    };
    sync();
    const off = win.onResized(sync);
    return () => { off.then((f) => f()); };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty("--titlebar-h", fullscreen ? "0px" : `${HEIGHT}px`);
  }, [fullscreen]);

  if (fullscreen) return null;
  const win = () => getCurrentWindow();
  const btn = "h-full w-11 flex items-center justify-center text-muted hover:text-primary hover:bg-hover transition-colors";
  return (
    <header
      data-tauri-drag-region
      className="fixed top-0 inset-x-0 z-[700] flex items-center bg-sidebar border-b border-border select-none"
      style={{ height: HEIGHT }}
    >
      {/* Les éléments du milieu laissent passer la souris : toute la barre sert à déplacer. */}
      <div className="flex items-center gap-2 pl-3 pointer-events-none">
        <NatiaSymbol size={14} className="text-primary" />
        <span className="text-xs font-medium text-secondary">NATIA</span>
      </div>
      <div className="flex-1 min-w-0 px-4 text-center text-xs text-muted truncate pointer-events-none">
        {!locked && title ? title : ""}
      </div>
      <div className="flex h-full">
        <button onClick={() => win().minimize()} aria-label={t("Réduire")} title={t("Réduire")} data-no-press className={btn}>
          <Minus size={14} />
        </button>
        <button
          onClick={() => win().toggleMaximize()}
          aria-label={maximized ? t("Restaurer") : t("Agrandir")}
          title={maximized ? t("Restaurer") : t("Agrandir")}
          data-no-press className={btn}
        >
          {maximized ? <Copy size={12} className="-scale-x-100" /> : <Square size={11} />}
        </button>
        <button
          onClick={() => win().close()}
          aria-label={t("Fermer")}
          title={t("Fermer")}
          data-no-press
          className="h-full w-11 flex items-center justify-center text-muted hover:text-white hover:bg-red-600 transition-colors"
        >
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
