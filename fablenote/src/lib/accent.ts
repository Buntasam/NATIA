import { msg } from "../i18n";

// Couleur d'accent choisie par l'utilisateur, qui remplace celle du thème.
// Gardée dans le stockage local : la fenêtre de capture rapide la lit aussi.

export const ACCENT_KEY = "natia_accent";

export const ACCENTS = [
  { key: "theme", label: msg("Celle du thème"), color: null },
  { key: "orange", label: msg("Orange"), color: "#d97757" },
  { key: "red", label: msg("Rouge"), color: "#e5484d" },
  { key: "pink", label: msg("Rose"), color: "#d6409f" },
  { key: "violet", label: msg("Violet"), color: "#8b5cf6" },
  { key: "blue", label: msg("Bleu"), color: "#3b82f6" },
  { key: "cyan", label: msg("Cyan"), color: "#0ea5b7" },
  { key: "green", label: msg("Vert"), color: "#16a34a" },
  { key: "amber", label: msg("Ambre"), color: "#d99a1e" },
] as const;

export type AccentKey = (typeof ACCENTS)[number]["key"];

export function getAccent(): AccentKey {
  try {
    const k = localStorage.getItem(ACCENT_KEY);
    return ACCENTS.some((a) => a.key === k) ? (k as AccentKey) : "theme";
  } catch {
    return "theme";
  }
}

/** Applique la couleur choisie (ou rend la main au thème). */
export function applyAccent(key: AccentKey = getAccent(), root: HTMLElement = document.documentElement) {
  const color = ACCENTS.find((a) => a.key === key)?.color ?? null;
  if (color) {
    root.style.setProperty("--color-accent", color);
    root.style.setProperty("--color-accent-hover", `color-mix(in srgb, ${color} 85%, black)`);
  } else {
    root.style.removeProperty("--color-accent");
    root.style.removeProperty("--color-accent-hover");
  }
}

export function setAccent(key: AccentKey) {
  try { localStorage.setItem(ACCENT_KEY, key); } catch { /* choix non conservé */ }
  applyAccent(key);
}

/** Au démarrage de chaque fenêtre ; suit aussi un changement fait dans l'autre fenêtre. */
export function initAccent() {
  applyAccent();
  window.addEventListener("storage", (e) => { if (e.key === ACCENT_KEY) applyAccent(); });
}
