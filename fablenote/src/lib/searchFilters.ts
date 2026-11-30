import type { NoteMetadata } from "../types";

// Filtres de la palette (Ctrl+P), mêlés au texte cherché :
//   #tag             notes qui ont ce tag (plusieurs : toutes)
//   dossier:Travail  notes du dossier et de ses sous-dossiers (dossier:"Mes projets" avec espaces)
//   @aujourdhui @hier @semaine @mois @annee @15j   modifiées depuis

export interface SearchFilters {
  text: string;
  tags: string[];
  folder: string | null;
  /** Date (AAAA-MM-JJ) à partir de laquelle la note doit avoir été modifiée. */
  since: string | null;
  /** Mot de la période, pour l'affichage (« semaine »). */
  period: string | null;
}

export const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Date de début d'une période (« semaine » → il y a 7 jours), ou null si le mot n'en est pas une. */
export function periodStart(word: string, now = new Date()): string | null {
  const w = fold(word).replace(/['’]/g, "");
  const back = (days: number) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days));
  if (w === "aujourdhui" || w === "today") return back(0);
  if (w === "hier" || w === "yesterday") return back(1);
  if (w === "semaine" || w === "week") return back(7);
  if (w === "mois" || w === "month") return back(30);
  if (w === "annee" || w === "an" || w === "year") return back(365);
  const m = w.match(/^(\d{1,4})(j|d)$/);
  return m ? back(Number(m[1])) : null;
}

const TOKEN_RE = /(?:^|\s)(#[^\s#]+|(?:dossier|folder|in):(?:"[^"]*"|\S+)|@[\p{L}'’\d]+)/gu;

export function parseSearch(query: string, now = new Date()): SearchFilters {
  const f: SearchFilters = { text: "", tags: [], folder: null, since: null, period: null };
  const text = query.replace(TOKEN_RE, (whole, token: string) => {
    if (token.startsWith("#")) { f.tags.push(token.slice(1)); return " "; }
    if (token.startsWith("@")) {
      const start = periodStart(token.slice(1), now);
      if (!start) return whole;
      f.since = start; f.period = token.slice(1);
      return " ";
    }
    const value = token.slice(token.indexOf(":") + 1).replace(/^"|"$/g, "").trim();
    if (value) f.folder = value;
    return " ";
  });
  f.text = text.replace(/\s+/g, " ").trim();
  return f;
}

export const hasFilters = (f: SearchFilters) => f.tags.length > 0 || f.folder !== null || f.since !== null;

/** La note passe-t-elle les filtres (pas le texte) ? */
export function matchesFilters(n: Pick<NoteMetadata, "tags" | "folder" | "updated_at">, f: SearchFilters): boolean {
  if (f.tags.length && !f.tags.every((t) => n.tags.some((x) => fold(x) === fold(t)))) return false;
  if (f.folder !== null) {
    const want = fold(f.folder).replace(/^\/+|\/+$/g, "");
    const have = fold(n.folder ?? "");
    if (have !== want && !have.startsWith(`${want}/`)) return false;
  }
  // updated_at est en UTC : on compare le jour local de la modification.
  if (f.since && iso(new Date(n.updated_at)) < f.since) return false;
  return true;
}
