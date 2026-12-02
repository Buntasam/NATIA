import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { NatiaAnimated, NatiaWordmark } from "./Brand";

/** Durée de l'animation d'intro avant le fondu (l'anneau finit vers 1,5 s). */
const SHOW_MS = 1700;
const FADE_MS = 350;
/** Lancements suivants (même version) : un simple fondu, l'app n'attend pas l'animation. */
const QUICK_MS = 350;
const SEEN_KEY = "natia_splash_seen";

/** Animation du logo au démarrage de NATIA, par-dessus l'app qui se charge derrière. */
export default function SplashScreen() {
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const start = (showMs: number) => {
      timers.push(setTimeout(() => setPhase("fade"), showMs));
      timers.push(setTimeout(() => setPhase("done"), showMs + FADE_MS));
    };
    // L'animation complète au premier lancement et après une mise à jour ; sinon un fondu court.
    getVersion()
      .then((v) => {
        let seen = false;
        try { seen = localStorage.getItem(SEEN_KEY) === v; localStorage.setItem(SEEN_KEY, v); } catch { /* stockage indisponible */ }
        start(reduced ? 400 : seen ? QUICK_MS : SHOW_MS);
      })
      .catch(() => start(reduced ? 400 : SHOW_MS));
    return () => timers.forEach(clearTimeout);
  }, []);

  if (phase === "done") return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[400] flex flex-col items-center justify-center gap-5 bg-base text-primary select-none ${phase === "fade" ? "natia-splash-out" : ""}`}
    >
      <NatiaAnimated size={112} mode="intro" />
      <NatiaWordmark height={18} className="natia-splash-name" />
    </div>
  );
}
