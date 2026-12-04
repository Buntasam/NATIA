import { useEffect, useRef } from "react";

// Fenêtres internes (paramètres, palette, corbeille…) au clavier : le focus y entre à
// l'ouverture, Tab y reste, et il revient là où il était à la fermeture (souvent la note).

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

/** Fenêtres ouvertes, de la plus ancienne à la plus récente : seule la dernière garde le focus. */
const stack: HTMLElement[] = [];

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

/** À poser sur l'élément `role="dialog"` (avec tabIndex={-1}). `active` : pour une fenêtre
 *  qui reste montée et s'affiche ou se cache. */
export function useDialogFocus<T extends HTMLElement = HTMLDivElement>(active = true) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stack.push(el);

    // Après le premier rendu : un champ avec autoFocus a déjà pris le focus, on le laisse.
    const raf = requestAnimationFrame(() => {
      if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || stack[stack.length - 1] !== el) return;
      const items = focusables(el);
      if (items.length === 0) { e.preventDefault(); el.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (!el.contains(current)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (current === first || current === el)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && current === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey, true);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey, true);
      const i = stack.lastIndexOf(el);
      if (i >= 0) stack.splice(i, 1);
      // Rend le focus seulement s'il était dans la fenêtre (ou perdu) : une autre fenêtre ouverte
      // entre-temps le garde.
      const lost = !document.activeElement || document.activeElement === document.body || el.contains(document.activeElement);
      if (lost && previous && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active]);

  return ref;
}
