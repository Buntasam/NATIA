// Navigation au clavier dans la barre latérale : chaque note et chaque dossier porte
// l'attribut ROW, dans l'ordre affiché ; les flèches passent de l'un à l'autre.

export const ROW = "data-sidebar-row";

function rows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(`[${ROW}]`)).filter((el) => el.offsetParent !== null);
}

/** Donne le focus à la ligne voisine (delta = +1 / -1), à la première ou à la dernière. */
export function focusRow(from: HTMLElement | null, where: number | "first" | "last"): HTMLElement | null {
  const all = rows();
  if (all.length === 0) return null;
  let target: HTMLElement | undefined;
  if (where === "first") target = all[0];
  else if (where === "last") target = all[all.length - 1];
  else {
    const i = from ? all.indexOf(from) : -1;
    target = all[Math.max(0, Math.min(all.length - 1, i + where))];
  }
  target?.focus();
  target?.scrollIntoView({ block: "nearest" });
  return target ?? null;
}

/** Ctrl+Shift+E : va dans la barre latérale, sur la note ouverte (ou la première ligne). */
export function focusSidebar() {
  const active = document.querySelector<HTMLElement>(`[${ROW}][aria-current="true"]`);
  if (active) { active.focus(); active.scrollIntoView({ block: "nearest" }); }
  else focusRow(null, "first");
}

/** Touches communes aux lignes : flèches, début, fin. Renvoie vrai si la touche est traitée. */
export function handleNavKey(e: React.KeyboardEvent<HTMLElement>): boolean {
  const el = e.currentTarget;
  const move = (w: number | "first" | "last") => { e.preventDefault(); focusRow(el, w); return true; };
  if (e.key === "ArrowDown") return move(1);
  if (e.key === "ArrowUp") return move(-1);
  if (e.key === "Home") return move("first");
  if (e.key === "End") return move("last");
  if (e.key === "PageDown") return move(10);
  if (e.key === "PageUp") return move(-10);
  return false;
}

/** Menu contextuel à la position de la ligne (touche Menu ou Maj+F10). */
export function menuEventFor(el: HTMLElement): React.MouseEvent {
  const r = el.getBoundingClientRect();
  return {
    preventDefault() {}, stopPropagation() {},
    clientX: r.left + 24, clientY: r.bottom - 4,
  } as unknown as React.MouseEvent;
}
