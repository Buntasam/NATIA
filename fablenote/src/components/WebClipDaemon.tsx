import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Globe, X } from "lucide-react";
import { useStore } from "../store";
import { CLIP_TAG, clipHtml, type WebClip } from "../lib/webClip";
import { useLocale, useT } from "../i18n";
import type { Note } from "../types";

/** Pages reçues de l'extension du navigateur : chacune devient une note, avec un avis.
 *  Monté seulement quand NATIA est déverrouillée : les pages reçues pendant le verrouillage
 *  attendent côté Rust et sont prises ici au déverrouillage. */
export default function WebClipDaemon() {
  const t = useT();
  const loc = useLocale();
  const [last, setLast] = useState<{ id: string; title: string; count: number } | null>(null);
  const busy = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    let hide: ReturnType<typeof setTimeout> | undefined;
    const pull = async () => {
      // Une seule récupération à la fois ; un signal reçu pendant ce temps en relance une.
      if (busy.current) { again.current = true; return; }
      busy.current = true;
      try {
        do {
          again.current = false;
          const clips = await invoke<WebClip[]>("take_web_clips");
          for (const clip of clips) {
            const note = await invoke<Note>("create_note", { title: clip.title, content: clipHtml(clip, new Date(), loc), tags: [CLIP_TAG], folder: null });
            setLast((prev) => ({ id: note.id, title: note.title, count: (prev?.count ?? 0) + 1 }));
          }
          if (clips.length) {
            await useStore.getState().loadNotes();
            clearTimeout(hide);
            hide = setTimeout(() => setLast(null), 8000);
          }
        } while (again.current);
      } catch (e) {
        console.error("[capture web]", e);
      } finally {
        busy.current = false;
      }
    };
    pull();
    const off = listen("web-clip", pull);
    return () => { off.then((f) => f()); clearTimeout(hide); };
  }, [loc]);

  if (!last) return null;
  return (
    <div role="status" className="fixed bottom-4 left-4 z-[200] flex items-center gap-2.5 max-w-sm px-3 py-2.5 rounded-xl border border-border bg-panel shadow-2xl">
      <Globe size={14} className="text-accent shrink-0" aria-hidden />
      <p className="text-xs text-secondary min-w-0">
        {last.count > 1 ? t("{n} pages ajoutées depuis le navigateur", { n: last.count }) : t("Page ajoutée depuis le navigateur")}
        <span className="block text-primary font-medium truncate">{last.title}</span>
      </p>
      <button
        onClick={() => { useStore.getState().selectNote(last.id); setLast(null); }}
        className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium bg-accent hover:bg-accent-hover text-white transition-colors"
      >
        {t("Ouvrir")}
      </button>
      <button onClick={() => setLast(null)} aria-label={t("Fermer")} className="shrink-0 p-0.5 text-muted hover:text-primary">
        <X size={12} />
      </button>
    </div>
  );
}
