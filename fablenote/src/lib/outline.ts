// Sommaire d'une note : ses titres (H1 à H3), dans l'ordre, avec leur position dans le document.

export interface OutlineItem { level: number; text: string; pos: number }

/** Ce qu'il faut d'un document ProseMirror (permet de tester sans éditeur). */
export interface OutlineNode {
  type: { name: string };
  attrs: Record<string, unknown>;
  textContent: string;
  descendants: (f: (node: OutlineNode, pos: number) => boolean | void) => void;
}

export function outlineOf(doc: OutlineNode, maxLevel = 3): OutlineItem[] {
  const items: OutlineItem[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      const level = Number(node.attrs.level) || 1;
      const text = node.textContent.trim();
      if (level <= maxLevel && text) items.push({ level, text, pos });
      return false;
    }
    // Les titres ne sont pas dans les tableaux ni les blocs de code : inutile d'y descendre.
    return !["table", "codeBlock"].includes(node.type.name);
  });
  return items;
}

/** Titre de la section où se trouve `pos` (le dernier titre avant), ou -1. */
export function currentIndex(items: OutlineItem[], pos: number): number {
  let idx = -1;
  for (let i = 0; i < items.length && items[i].pos <= pos; i++) idx = i;
  return idx;
}
