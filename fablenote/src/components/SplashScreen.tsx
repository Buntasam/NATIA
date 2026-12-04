import { useEffect, useRef, useState } from "react";
import { NatiaAnimated, NatiaSymbol, NatiaWordmark } from "./Brand";

/** Pause après la fin de l'animation d'intro, avant le fondu. */
const HOLD_MS = 250;
/** Filet de sécurité si la fin de l'animation n'est jamais signalée. */
const MAX_INTRO_MS = 3000;
const FADE_MS = 350;
/** Animations réduites (réglage de Windows) : le logo fixe, le temps de le voir. */
const STATIC_MS = 600;

/** Animation du logo à chaque démarrage de NATIA, par-dessus l'app qui se charge derrière.
 *  Elle ne démarre qu'une fois l'écran affiché (pas d'images sautées pendant le chargement)
 *  et va jusqu'au bout, même quand l'app est prête avant. */
export default function SplashScreen() {
  const [reduced] = useState(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<"show" | "fade" | "done">("show");
  const svgHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let frame = 0;
    const fadeAfter = (ms: number) => {
      timers.push(setTimeout(() => !cancelled && setPhase("fade"), ms));
      timers.push(setTimeout(() => !cancelled && setPhase("done"), ms + FADE_MS));
    };
    if (reduced) {
      fadeAfter(STATIC_MS);
      return () => { cancelled = true; timers.forEach(clearTimeout); };
    }
    // Deux images plus tard, le logo est peint : l'animation part de son début.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (cancelled) return;
        setPlaying(true);
        let finished = false;
        const finish = () => {
          if (finished || cancelled) return;
          finished = true;
          fadeAfter(HOLD_MS);
        };
        // L'anneau et le satellite finissent en dernier (≈ 1,5 s).
        const host = svgHost.current;
        const onEnd = (e: AnimationEvent) => { if (e.animationName === "natia-orbit") finish(); };
        host?.addEventListener("animationend", onEnd);
        timers.push(setTimeout(finish, MAX_INTRO_MS));
        timers.push(setTimeout(() => host?.removeEventListener("animationend", onEnd), MAX_INTRO_MS + 10));
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
  }, [reduced]);

  if (phase === "done") return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[400] flex flex-col items-center justify-center gap-5 bg-base text-primary select-none ${phase === "fade" ? "natia-splash-out" : ""}`}
    >
      {reduced ? (
        <>
          <NatiaSymbol size={112} />
          <NatiaWordmark height={18} />
        </>
      ) : (
        <div ref={svgHost} className={`flex flex-col items-center gap-5 ${playing ? "" : "natia-paused"}`}>
          <NatiaAnimated size={112} mode="intro" />
          <NatiaWordmark height={18} className="natia-splash-name" />
        </div>
      )}
    </div>
  );
}
