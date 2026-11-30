// Où on en était dans chaque note (défilement et curseur), pour y revenir en la rouvrant.
// Gardé pour les 200 dernières notes, dans le stockage local.

export interface NotePosition { scroll: number; from: number; to: number }

const KEY = "natia_note_positions";
const MAX = 200;

let cache: Map<string, NotePosition> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

function load(): Map<string, NotePosition> {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as [string, NotePosition][];
    cache = new Map(Array.isArray(raw) ? raw : []);
  } catch {
    cache = new Map();
  }
  return cache;
}

function persist() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(flushPositions, 800);
}

/** Écrit tout de suite (fermeture de la fenêtre). */
export function flushPositions() {
  if (timer) { clearTimeout(timer); timer = null; }
  try { localStorage.setItem(KEY, JSON.stringify([...load()])); } catch { /* position non conservée */ }
}

export function getPosition(id: string): NotePosition | undefined {
  return load().get(id);
}

export function savePosition(id: string, pos: Partial<NotePosition>) {
  const map = load();
  const prev = map.get(id) ?? { scroll: 0, from: 1, to: 1 };
  // La plus récente en dernier : les plus anciennes partent quand on dépasse MAX.
  map.delete(id);
  map.set(id, { ...prev, ...pos });
  while (map.size > MAX) map.delete(map.keys().next().value as string);
  persist();
}

export function forgetPosition(id: string) {
  if (load().delete(id)) persist();
}

/** Pour les tests. */
export function resetPositionCache() { cache = null; }
