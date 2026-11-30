import { invoke } from "@tauri-apps/api/core";
import { imageToDataUrl } from "./imageToDataUrl";
import { indexAttachments } from "./attachments";

// Images des notes, rangées à part (fichiers chiffrés, src-tauri/src/images.rs) : la note ne
// contient que leur adresse. Le texte des images est lu par l'OCR, comme les fichiers joints.

/** Adresse des images (protocole interne de NATIA). */
export const IMG_URL = "http://natiaimg.localhost/";

export const isStoredImage = (src: string) => src.startsWith(IMG_URL);

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Adresse à mettre dans la note pour une image collée, glissée ou insérée : réduite, puis
 * rangée à part. Sans note enregistrée (ou en cas d'erreur), l'image reste dans la note ;
 * elle sera rangée à part plus tard (migrateImages).
 */
export async function imageSrcFor(file: File, noteId: string | null | undefined): Promise<string> {
  const dataUrl = await imageToDataUrl(file);
  if (!noteId) return dataUrl;
  try {
    const url = await invoke<string>("add_image", dataUrlToBytes(dataUrl), { headers: { "x-note-id": noteId } });
    indexAttachments();
    return url;
  } catch (e) {
    console.error("add_image:", e);
    return dataUrl;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Remet les images dans le HTML (data:), pour un fichier lisible hors de NATIA. */
export async function inlineImages(html: string): Promise<string> {
  const urls = [...new Set(html.match(/http:\/\/natiaimg\.localhost\/[0-9a-f-]{36}/g) ?? [])];
  let out = html;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      out = out.split(url).join(await blobToDataUrl(await res.blob()));
    } catch { /* image illisible : laissée telle quelle */ }
  }
  return out;
}

/** Événement : le contenu d'une note a été réécrit sur le disque (l'éditeur la recharge). */
export const NOTE_RELOAD_EVENT = "natia:note-reloaded";

/**
 * Range à part les images encore écrites dans les notes (anciennes notes, imports…).
 * La note ouverte est rechargée si elle a changé.
 */
export async function migrateImages(): Promise<void> {
  try {
    const changed = await invoke<string[]>("migrate_inline_images");
    if (changed.length === 0) return;
    indexAttachments();
    window.dispatchEvent(new CustomEvent(NOTE_RELOAD_EVENT, { detail: changed }));
  } catch (e) {
    console.error("migrate_inline_images:", e);
  }
}
