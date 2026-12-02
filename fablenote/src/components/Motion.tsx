import { useLayoutEffect, useRef } from "react";
import { useT } from "../i18n";

/** Repère qui glisse sous l'élément actif d'une liste (onglets, catégories).
 *  À placer directement dans le conteneur de la liste, qui doit être positionné (relative) ;
 *  l'élément actif est trouvé par `selector` et suivi quand il change, que la liste bouge ou
 *  que sa taille change. */
export function SlidingIndicator({ selector, className = "" }: { selector: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    // Le parent direct, pas une ref : celle du parent n'est pas encore posée à ce moment-là.
    const el = ref.current;
    const box = el?.parentElement;
    if (!box || !el) return;
    let placed = false;
    const place = () => {
      const target = box.querySelector<HTMLElement>(selector);
      if (!target) { el.style.opacity = "0"; placed = false; return; }
      // Première position (ou retour après disparition) : sans glisser depuis le coin.
      if (!placed) el.style.transition = "none";
      el.style.opacity = "1";
      el.style.transform = `translate(${target.offsetLeft}px, ${target.offsetTop}px)`;
      el.style.width = `${target.offsetWidth}px`;
      el.style.height = `${target.offsetHeight}px`;
      if (!placed) { void el.offsetWidth; el.style.transition = ""; placed = true; }
    };
    place();
    const mo = new MutationObserver(place);
    mo.observe(box, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-selected", "aria-current", "class"] });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    ro?.observe(box);
    return () => { mo.disconnect(); ro?.disconnect(); };
  }, [selector]);
  return <div ref={ref} aria-hidden="true" className={`natia-indicator pointer-events-none absolute left-0 top-0 ${className}`} style={{ opacity: 0 }} />;
}

/** Lignes grisées qui pulsent pendant un chargement (apparaissent après 150 ms). */
export function Skeleton({ rows = 3, className = "" }: { rows?: number; className?: string }) {
  const t = useT();
  const widths = ["w-4/5", "w-3/5", "w-11/12", "w-2/3", "w-3/4"];
  return (
    <div role="status" className={`natia-skeleton flex flex-col gap-2 ${className}`}>
      <span className="sr-only">{t("Chargement…")}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`h-3 rounded bg-hover ${widths[i % widths.length]}`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
    </div>
  );
}
