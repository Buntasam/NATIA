import { useEffect, useRef, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { NatiaAnimated, NatiaSymbol, NatiaWordmark } from "./Brand";

/** Pause après la fin de l'animation d'intro, avant le fondu. */
const HOLD_MS = 250;
/** Filet de sécurité si la fin de l'animation n'est jamais signalée. */
const MAX_INTRO_MS = 3000;
const FADE_MS = 350;
/** Lancements suivants (même version) : le logo fixe, puis un fondu court. */
const QUICK_MS = 350;
const SEEN_KEY = "natia_splash_seen";

type Mode = "full" | "quick";

/** Décidé une seule fois par lancement (le double montage de React en dev ne relit pas la clé). */
let decision: Promise<{ mode: Mode; version: string | null }> | null = null;
function decide() {
  decision ??= getVersion()
    .then((v) => {
      let seen = false;
      try { seen = localStorage.getItem(SEEN_KEY) === v; } catch { /* stockage indisponible */ }
      return { mode: (seen ? "quick" : "full") as Mode, version: v };
    })
    .catch(() => ({ mode: "full" as Mode, version: null }));
  return decision;
}

/** Animation du logo au démarrage de NATIA, par-dessus l'app qui se charge derrière.
 *  Premier lancement et après une mise à jour : l'animation joue en entier, et ne démarre
 *  qu'une fois l'écran affiché (pas d'images sautées pendant le chargement). */
export default function SplashScreen() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");
  const svgHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let frame = 0;
    const fadeAfter = (ms: number, onDone?: () => void) => {
      timers.push(setTimeout(() => !cancelled && setPhase("fade"), ms));
      timers.push(setTimeout(() => { if (!cancelled) { setPhase("done"); onDone?.(); } }, ms + FADE_MS));
    };
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    decide().then(({ mode: m, version }) => {
      if (cancelled) return;
      const markSeen = () => { try { if (version) localStorage.setItem(SEEN_KEY, version); } catch { /* stockage indisponible */ } };
      if (m === "quick" || reduced) {
        setMode("quick");
        fadeAfter(reduced ? 400 : QUICK_MS, markSeen);
        return;
      }
      setMode("full");
      // Deux images plus tard, le logo est peint : l'animation part de son début.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (cancelled) return;
          setPlaying(true);
          let finished = false;
          const finish = () => {
            if (finished || cancelled) return;
            finished = true;
            fadeAfter(HOLD_MS, markSeen);
          };
          // L'anneau et le satellite finissent en dernier (≈ 1,5 s).
          const host = svgHost.current;
          const onEnd = (e: AnimationEvent) => { if (e.animationName === "natia-orbit") finish(); };
          host?.addEventListener("animationend", onEnd);
          timers.push(setTimeout(finish, MAX_INTRO_MS));
          timers.push(setTimeout(() => host?.removeEventListener("animationend", onEnd), MAX_INTRO_MS + 10));
        });
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
  }, []);

  if (phase === "done") return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[400] flex flex-col items-center justify-center gap-5 bg-base text-primary select-none ${phase === "fade" ? "natia-splash-out" : ""}`}
    >
      {mode === "quick" ? (
        <>
          <NatiaSymbol size={112} />
          <NatiaWordmark height={18} />
        </>
      ) : mode === "full" ? (
        <div ref={svgHost} className={`flex flex-col items-center gap-5 ${playing ? "" : "natia-paused"}`}>
          <NatiaAnimated size={112} mode="intro" />
          <NatiaWordmark height={18} className="natia-splash-name" />
        </div>
      ) : null}
    </div>
  );
}
