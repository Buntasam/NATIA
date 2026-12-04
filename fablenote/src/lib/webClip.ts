import { tr } from "../i18n";

// Capture web : ce que l'extension du navigateur envoie (voir src-tauri/src/clipper.rs),
// déjà vérifié et nettoyé par NATIA, devient une note.

export interface WebClip { kind: "page" | "selection" | "link"; title: string; url: string; html: string }

export const CLIP_TAG = "web";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Contenu de la note : la source, puis la page ou la sélection (citée). */
export function clipHtml(clip: WebClip, now = new Date(), loc = "fr-FR"): string {
  const date = now.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
  const link = `<a target="_blank" rel="noopener noreferrer nofollow" href="${esc(clip.url)}">${esc(clip.url)}</a>`;
  const source = `<p><em>${esc(tr("Source : "))}</em>${link}<em> · ${esc(tr("capturé le {date}", { date }))}</em></p>`;
  if (clip.kind === "link" || !clip.html.trim()) return source;
  if (clip.kind === "selection") return `${source}<blockquote>${clip.html}</blockquote>`;
  return `${source}<hr>${clip.html}`;
}
