import { create } from "zustand";
import type { NoteMetadata } from "../types";

// Graphe des liens [[…]] entre notes (vue Ctrl+Shift+G). Ce module ne fait que préparer
// les données ; le dessin est dans components/LinkGraph.tsx.

export const useLinkGraph = create<{ open: boolean }>(() => ({ open: false }));
export const openLinkGraph = () => useLinkGraph.setState({ open: true });
export const closeLinkGraph = () => useLinkGraph.setState({ open: false });

export interface GraphNode { id: string; title: string; folder: string | null; degree: number }
export interface GraphEdge { source: string; target: string }

/** Portée : toutes les notes, ou seulement le voisinage de la note ouverte. */
export type GraphScope = "all" | "local";

/**
 * Nœuds et liens du graphe. Un lien dans les deux sens ne compte qu'une fois.
 * `orphans` : garder aussi les notes sans aucun lien.
 */
export function buildGraph(notes: NoteMetadata[], links: [string, string][], orphans: boolean): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const edges: GraphEdge[] = [];
  const degree = new Map<string, number>();
  for (const [a, b] of links) {
    if (a === b || !byId.has(a) || !byId.has(b)) continue;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ source: a, target: b });
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
  }
  const nodes = notes
    .filter((n) => orphans || degree.has(n.id))
    .map((n) => ({ id: n.id, title: n.title, folder: n.folder, degree: degree.get(n.id) ?? 0 }));
  return { nodes, edges };
}

/** Sous-graphe autour de `center` : les notes à au plus `depth` liens. */
export function neighborhood(graph: { nodes: GraphNode[]; edges: GraphEdge[] }, center: string, depth: number) {
  const adj = new Map<string, string[]>();
  for (const e of graph.edges) {
    (adj.get(e.source) ?? adj.set(e.source, []).get(e.source)!).push(e.target);
    (adj.get(e.target) ?? adj.set(e.target, []).get(e.target)!).push(e.source);
  }
  const keep = new Set([center]);
  let frontier = [center];
  for (let d = 0; d < depth; d++) {
    const next: string[] = [];
    for (const id of frontier) for (const n of adj.get(id) ?? []) if (!keep.has(n)) { keep.add(n); next.push(n); }
    frontier = next;
  }
  return {
    nodes: graph.nodes.filter((n) => keep.has(n.id)),
    edges: graph.edges.filter((e) => keep.has(e.source) && keep.has(e.target)),
  };
}

/** Rayon d'un nœud : plus une note a de liens, plus elle est grosse. */
export const nodeRadius = (degree: number) => 3 + Math.min(9, Math.sqrt(degree) * 2);

/** Couleurs des dossiers (premier niveau), lisibles en thème clair comme sombre. */
const PALETTE = ["#3b82f6", "#22c55e", "#a855f7", "#f59e0b", "#ec4899", "#14b8a6", "#ef4444", "#84cc16", "#6366f1", "#06b6d4"];

/** Dossier de premier niveau d'une note (« Travail » pour « Travail/RH »). */
export const topFolder = (folder: string | null) => (folder ? folder.split("/")[0] : null);

/**
 * Couleur de chaque dossier de premier niveau : les plus fournis d'abord, chacun la sienne.
 * Au-delà de la palette, les dossiers restants n'ont pas de couleur (gris).
 */
export function folderColors(nodes: { folder: string | null }[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const n of nodes) { const top = topFolder(n.folder); if (top) count.set(top, (count.get(top) ?? 0) + 1); }
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return new Map(ranked.slice(0, PALETTE.length).map(([name], i) => [name, PALETTE[i]]));
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Notes dont le titre contient `query` (sans tenir compte des accents ni de la casse). */
export function matchTitle(nodes: GraphNode[], query: string): Set<string> {
  const q = fold(query.trim());
  if (!q) return new Set();
  return new Set(nodes.filter((n) => fold(n.title).includes(q)).map((n) => n.id));
}
