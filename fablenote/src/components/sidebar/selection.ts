import { create } from "zustand";
import { useStore } from "../../store";

// Sélection de plusieurs notes dans la barre latérale (Ctrl+clic, Maj+clic).

interface Selection { ids: Set<string>; anchor: string | null }

export const useSelection = create<Selection>(() => ({ ids: new Set(), anchor: null }));

/** Attribut posé sur chaque note de la barre latérale, dans l'ordre affiché. */
export const ROW_ATTR = "data-sidebar-note";

function visibleOrder(): string[] {
  const seen = new Set<string>();
  document.querySelectorAll<HTMLElement>(`[${ROW_ATTR}]`).forEach((el) => {
    const id = el.getAttribute(ROW_ATTR);
    if (id) seen.add(id);
  });
  return [...seen];
}

/** Notes comprises entre deux autres, dans l'ordre donné (bornes incluses). */
export function rangeBetween(order: string[], a: string, b: string): string[] {
  const i = order.indexOf(a), j = order.indexOf(b);
  if (i < 0 || j < 0) return [b];
  return order.slice(Math.min(i, j), Math.max(i, j) + 1);
}

export function clearSelection() {
  if (useSelection.getState().ids.size) useSelection.setState({ ids: new Set(), anchor: null });
}

/** Ctrl+clic : ajoute ou retire une note. La note ouverte fait partie de la première sélection. */
export function toggleSelected(id: string) {
  const { ids } = useSelection.getState();
  const next = new Set(ids);
  if (next.size === 0) {
    const active = useStore.getState().activeNote?.id;
    if (active && active !== id && visibleOrder().includes(active)) next.add(active);
  }
  next.has(id) ? next.delete(id) : next.add(id);
  useSelection.setState({ ids: next, anchor: id });
}

/** Maj+clic : toutes les notes entre la dernière cliquée (ou la note ouverte) et celle-ci. */
export function selectRange(id: string) {
  const anchor = useSelection.getState().anchor ?? useStore.getState().activeNote?.id ?? id;
  useSelection.setState({ ids: new Set(rangeBetween(visibleOrder(), anchor, id)), anchor });
}

/** Clic simple : la sélection repart de cette note. */
export function setAnchor(id: string) {
  useSelection.setState({ ids: new Set(), anchor: id });
}

/** Les notes concernées par une action sur `id` : toute la sélection si `id` en fait partie. */
export function targetsFor(id: string): string[] {
  const { ids } = useSelection.getState();
  return ids.has(id) && ids.size > 1 ? [...ids] : [id];
}
