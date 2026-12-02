import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import { Note, NoteMetadata, Settings, TrashItem, Version } from "../types";
import { tr, useLang } from "../i18n";
import { localizePrompts, promptLang, usePromptLangChoice } from "../i18n/prompts";

export type MemoryNodeType = "projet" | "utilisateur" | "contexte" | "sujet";

export interface MemoryNode {
  id: string;
  type: MemoryNodeType;
  label: string;
  content: string;
  connections: string[];
  strength: number; // 0.1 – 1.0
  createdAt: string;
  auto: boolean;
}

interface AppStore {
  // Data
  notes: NoteMetadata[];
  activeNote: Note | null;
  versions: Version[];
  settings: Settings;
  folders: string[];
  itemColors: Record<string, string>;

  // Security
  isLocked: boolean;
  hasPassword: boolean;
  passwordType: "pin" | "alpha";
  checkSecurity: () => Promise<void>;
  unlock: (password: string) => Promise<boolean>;
  lock: () => Promise<void>;
  /** Renvoie la clé de récupération, à afficher une seule fois. */
  setupPassword: (password: string, pwType: string) => Promise<string>;
  recoverWithCode: (code: string, newPassword: string, pwType: "pin" | "alpha") => Promise<boolean>;
  changePassword: (oldPass: string, newPass: string, pwType: "pin" | "alpha") => Promise<void>;
  removePassword: (password: string) => Promise<void>;

  // UI state
  searchQuery: string;
  showAiPanel: boolean;
  showVersionPanel: boolean;
  showSettings: boolean;
  showTrash: boolean;
  showTasks: boolean;
  showConflicts: boolean;
  showAttachments: boolean;
  isLoading: boolean;
  isSaving: boolean;
  isConfirmingClose: boolean;
  isClosingApp: boolean;
  closeOverlayDone: boolean;
  setIsConfirmingClose: (v: boolean) => void;
  setIsClosingApp: (v: boolean) => void;
  setCloseOverlayDone: (v: boolean) => void;

  // Pinned & recent
  pinnedNoteIds: string[];
  recentNoteIds: string[];
  togglePinNote: (id: string) => void;

  // Onglets : notes ouvertes, dans l'ordre affiché (persistés)
  openTabs: string[];
  showTabs: boolean;
  setShowTabs: (v: boolean) => void;
  closeTab: (id: string) => Promise<void>;
  moveTab: (id: string, toIndex: number) => void;

  // Panel widths (resizable, persisted)
  sidebarWidth: number;
  setSidebarWidth: (w: number) => void;
  aiPanelWidth: number;
  setAiPanelWidth: (w: number) => void;

  // Navigation history (back / forward between notes)
  navBackIds: string[];
  navForwardIds: string[];
  goBack: () => Promise<void>;
  goForward: () => Promise<void>;

  // Split view (second note, read-only)
  splitNoteId: string | null;
  setSplitNote: (id: string | null) => void;

  // Memory
  memoryEnabled: boolean;
  setMemoryEnabled: (v: boolean) => void;
  memoryGraphEnabled: boolean;
  setMemoryGraphEnabled: (v: boolean) => void;
  memoryNodes: MemoryNode[];
  loadMemoryNodes: () => Promise<void>;
  addMemoryNode: (node: Omit<MemoryNode, "id" | "createdAt">) => void;
  updateMemoryNode: (id: string, updates: Partial<Omit<MemoryNode, "id" | "createdAt">>) => void;
  deleteMemoryNode: (id: string) => void;
  clearMemoryNodes: () => void;

  // Note actions
  loadNotes: () => Promise<void>;
  selectNote: (id: string) => Promise<void>;
  clearActiveNote: () => void;
  createNote: () => Promise<Note>;
  updateNote: (id: string, title: string, content: string, tags: string[], folder: string | null, label?: string) => Promise<void>;
  renameNote: (id: string, title: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  moveNote: (id: string, folder: string | null) => Promise<void>;

  // Folder actions
  loadFolders: () => Promise<void>;
  createFolder: (path: string) => Promise<void>;
  deleteFolder: (path: string) => Promise<void>;
  renameFolder: (oldPath: string, newPath: string) => Promise<void>;

  // Color actions
  loadColors: () => Promise<void>;
  setItemColor: (key: string, color: string) => Promise<void>;
  deleteItemColor: (key: string) => Promise<void>;

  // Version actions
  loadVersions: (noteId: string) => Promise<void>;
  restoreVersion: (noteId: string, hash: string) => Promise<void>;

  // Settings actions
  loadSettings: () => Promise<void>;
  saveSettings: (s: Settings) => Promise<void>;

  // UI actions
  theme: string;
  isDark: boolean;
  setTheme: (name: string) => void;
  toggleTheme: () => void;
  versionLimit: number | null;
  saveMode: "manual" | "balanced" | "auto";
  focusMode: boolean;
  showGraph: boolean;
  setSearchQuery: (q: string) => void;
  toggleAiPanel: () => void;
  toggleVersionPanel: () => void;
  toggleSettings: () => void;
  toggleTrash: () => void;
  toggleTasks: () => void;
  toggleConflicts: () => void;
  toggleAttachments: () => void;
  toggleFocusMode: () => void;
  toggleGraph: () => void;

  // Trash actions
  getTrash: () => Promise<TrashItem[]>;
  restoreFromTrash: (id: string, itemType: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  permanentDeleteItem: (id: string, itemType: string) => Promise<void>;

  setActiveNoteContent: (content: string) => void;
  setVersionLimit: (limit: number | null) => void;
  setSaveMode: (mode: "manual" | "balanced" | "auto") => void;
}

export const DEFAULT_SETTINGS: Settings = {
  default_model: "gemma3:1b",
  ollama_url: "http://localhost:11434",
  ai_provider: "ollama",
  claude_api_key: "",
  claude_model: "claude-haiku-4-5-20251001",
  openai_api_key: "",
  openai_model: "gpt-4o-mini",
  gemini_api_key: "",
  gemini_model: "gemini-2.0-flash",
  mistral_api_key: "",
  mistral_model: "mistral-small-latest",
  global_shadow_prompt: "Tu es NATIA, un assistant de prise de notes expert. Sois direct, précis et utile. Réponds TOUJOURS en français sauf si une autre langue est explicitement demandée. Ne te présente pas, ne conclus pas avec des formules de politesse — va directement à l'essentiel.",
  correct_prompt: "Tu es un correcteur orthographique professionnel. Corrige uniquement les fautes d'orthographe, de grammaire, de conjugaison et de ponctuation. INTERDIT : reformuler, changer le style, réorganiser les idées, ajouter ou supprimer du contenu. Retourne SEULEMENT le texte corrigé, sans guillemets, sans commentaire, sans introduction. Texte à corriger :",
  summary_prompt: "Rédige un résumé en 2 à 3 phrases en français. Capture uniquement les idées essentielles. Réponds SEULEMENT avec le résumé, sans introduction, sans \"Résumé :\", sans commentaire. Texte :",
  rename_prompt: "Génère un titre de note en français de 3 à 5 mots. Le titre doit refléter le sujet central. Réponds avec le titre UNIQUEMENT : sans guillemets, sans point final, sans explication. Texte :",
  sort_prompt: "Analyse ces notes et assigne chacune à un dossier thématique. Utilise des sous-dossiers avec / pour plus de précision (ex: Travail/Projets). Réponds UNIQUEMENT avec un tableau JSON valide, sans texte avant ou après, sans bloc de code : [{\"id\":\"uuid\",\"folder\":\"NomDossier\"}]",
  formalize_prompt: "Transforme ce texte en email professionnel en français. Structure obligatoire : \"Bonjour,\" (saut de ligne), corps clair et structuré, \"Cordialement,\" (saut de ligne), prénom/nom si mentionné sinon omis. Réponds UNIQUEMENT avec l'email, sans guillemets, sans commentaire :",
  translate_prompt: "Traduis le texte suivant en respectant strictement le style, le registre et le ton de l'original. Réponds UNIQUEMENT avec la traduction, sans introduction, sans commentaire, sans guillemets. Texte :",
  continue_prompt: "Continue ce texte de façon fluide et cohérente. Respecte strictement le style, le registre et le ton de l'auteur. Écris 80 à 150 mots. Réponds UNIQUEMENT avec le texte à ajouter, en continuant directement là où le texte s'arrête, sans en-tête ni commentaire. Texte :",
  temperature: 0.7,
  auto_lock_minutes: 0,
  editor_font_size: 16,
  editor_font_family: "system",
  editor_max_width: "normal",
  context_messages: 0,
  debug_mode: false,
  prompt_intensity: "medium",
  local_model: "",
};

/** Titre donné à une note qui vient d'être créée. */
export const NEW_NOTE_TITLE = "Nouvelle note";

/** Titre par défaut, dans n'importe quelle langue de l'interface. */
export const isNewNoteTitle = (title: string) => title === NEW_NOTE_TITLE || title === tr(NEW_NOTE_TITLE);

const MEMORY_KEY = "memory_nodes";

/** Au-delà, ouvrir une note referme le plus ancien onglet (hors note active). */
export const MAX_TABS = 12;

function saveTabs(tabs: string[]) {
  try { localStorage.setItem("natia_tabs", JSON.stringify(tabs)); } catch { /* stockage indisponible */ }
}

/** Ajoute `id` aux onglets, juste après l'onglet `after` (ou à la fin). */
export function withTab(tabs: string[], id: string, after: string | null, max = MAX_TABS): string[] {
  if (tabs.includes(id)) return tabs;
  const next = [...tabs];
  const at = after ? next.indexOf(after) : -1;
  next.splice(at >= 0 ? at + 1 : next.length, 0, id);
  while (next.length > max) {
    const drop = next.findIndex((t) => t !== id);
    if (drop < 0) break;
    next.splice(drop, 1);
  }
  return next;
}

function persistMemory(nodes: MemoryNode[]): Promise<void> {
  return invoke<void>("set_user_data", { name: MEMORY_KEY, value: JSON.stringify(nodes) })
    .catch((e) => console.error("persistMemory:", e));
}

export const useStore = create<AppStore>((set, get) => ({
  notes: [],
  activeNote: null,
  versions: [],
  settings: DEFAULT_SETTINGS,
  folders: [],
  itemColors: {},

  // Security
  isLocked: false,
  hasPassword: false,
  passwordType: "alpha",

  checkSecurity: async () => {
    const hasPw = await invoke<boolean>("has_password");
    if (hasPw) {
      const pwType = await invoke<string>("get_password_type");
      set({ hasPassword: true, isLocked: true, passwordType: pwType as "pin" | "alpha" });
    } else {
      set({ hasPassword: false, isLocked: false });
    }
  },

  unlock: async (password: string) => {
    const ok = await invoke<boolean>("verify_password", { password });
    if (ok) set({ isLocked: false });
    return ok;
  },

  lock: async () => {
    await invoke("lock_app");
    set({
      isLocked: true,
      notes: [],
      activeNote: null,
      folders: [],
      memoryNodes: [],
      versions: [],
      navBackIds: [],
      navForwardIds: [],
      splitNoteId: null,
    });
  },

  setupPassword: async (password: string, pwType: string) => {
    const code = await invoke<string>("setup_password", { password, pwType });
    set({ hasPassword: true, passwordType: pwType as "pin" | "alpha" });
    return code;
  },

  recoverWithCode: async (code: string, newPassword: string, pwType: "pin" | "alpha") => {
    const ok = await invoke<boolean>("recover_with_code", { code, newPassword, pwType });
    if (ok) set({ isLocked: false, passwordType: pwType });
    return ok;
  },

  changePassword: async (oldPass: string, newPass: string, pwType: "pin" | "alpha") => {
    await invoke("change_password", { oldPass, newPass, pwType });
    set({ passwordType: pwType });
  },

  removePassword: async (password: string) => {
    await invoke("remove_password", { password });
    set({ hasPassword: false, passwordType: "alpha" });
  },

  searchQuery: "",
  showAiPanel: false,
  showVersionPanel: false,
  showSettings: false,
  showTrash: false,
  showTasks: false,
  showConflicts: false,
  showAttachments: false,
  isLoading: false,
  isSaving: false,
  isConfirmingClose: false,
  isClosingApp: false,
  closeOverlayDone: false,
  setIsConfirmingClose: (v) => set({ isConfirmingClose: v }),
  setIsClosingApp: (v) => set({ isClosingApp: v }),
  setCloseOverlayDone: (v) => set({ closeOverlayDone: v }),

  pinnedNoteIds: (() => {
    try { return JSON.parse(localStorage.getItem("natia_pinned") ?? "[]") as string[]; }
    catch { return []; }
  })(),
  recentNoteIds: (() => {
    try { return JSON.parse(localStorage.getItem("natia_recent") ?? "[]") as string[]; }
    catch { return []; }
  })(),
  togglePinNote: (id: string) => {
    set((s) => {
      const pinned = s.pinnedNoteIds.includes(id)
        ? s.pinnedNoteIds.filter((p) => p !== id)
        : [id, ...s.pinnedNoteIds];
      localStorage.setItem("natia_pinned", JSON.stringify(pinned));
      return { pinnedNoteIds: pinned };
    });
  },

  openTabs: (() => {
    try { return JSON.parse(localStorage.getItem("natia_tabs") ?? "[]") as string[]; }
    catch { return []; }
  })(),
  showTabs: localStorage.getItem("natia_show_tabs") !== "0",
  setShowTabs: (v) => {
    localStorage.setItem("natia_show_tabs", v ? "1" : "0");
    set({ showTabs: v });
  },
  closeTab: async (id) => {
    const s = get();
    const idx = s.openTabs.indexOf(id);
    if (idx < 0) return;
    const tabs = s.openTabs.filter((t) => t !== id);
    saveTabs(tabs);
    set({ openTabs: tabs });
    if (s.activeNote?.id !== id) return;
    // Onglet actif fermé : on passe à son voisin de droite, sinon de gauche.
    const next = tabs[idx] ?? tabs[idx - 1];
    if (next) await get().selectNote(next);
    else set({ activeNote: null });
  },
  moveTab: (id, toIndex) => {
    const tabs = get().openTabs.filter((t) => t !== id);
    tabs.splice(Math.max(0, Math.min(toIndex, tabs.length)), 0, id);
    saveTabs(tabs);
    set({ openTabs: tabs });
  },

  sidebarWidth: (() => {
    const w = parseInt(localStorage.getItem("natia_sidebar_width") ?? "240");
    return isNaN(w) ? 240 : Math.min(420, Math.max(200, w));
  })(),
  setSidebarWidth: (w) => {
    localStorage.setItem("natia_sidebar_width", String(w));
    set({ sidebarWidth: w });
  },
  aiPanelWidth: (() => {
    const w = parseInt(localStorage.getItem("natia_ai_panel_width") ?? "320");
    return isNaN(w) ? 320 : Math.min(560, Math.max(280, w));
  })(),
  setAiPanelWidth: (w) => {
    localStorage.setItem("natia_ai_panel_width", String(w));
    set({ aiPanelWidth: w });
  },

  navBackIds: [],
  navForwardIds: [],
  goBack: async () => {
    const s = get();
    const prevId = s.navBackIds[s.navBackIds.length - 1];
    if (!prevId) return;
    try {
      const note = await invoke<Note>("get_note", { id: prevId });
      set((st) => ({
        activeNote: note,
        navBackIds: st.navBackIds.slice(0, -1),
        navForwardIds: st.activeNote ? [...st.navForwardIds, st.activeNote.id] : st.navForwardIds,
      }));
    } catch {
      // Note supprimée entre-temps : on la retire de la pile et on continue
      set((st) => ({ navBackIds: st.navBackIds.slice(0, -1) }));
      await get().goBack();
    }
  },
  goForward: async () => {
    const s = get();
    const nextId = s.navForwardIds[s.navForwardIds.length - 1];
    if (!nextId) return;
    try {
      const note = await invoke<Note>("get_note", { id: nextId });
      set((st) => ({
        activeNote: note,
        navForwardIds: st.navForwardIds.slice(0, -1),
        navBackIds: st.activeNote ? [...st.navBackIds, st.activeNote.id] : st.navBackIds,
      }));
    } catch {
      set((st) => ({ navForwardIds: st.navForwardIds.slice(0, -1) }));
      await get().goForward();
    }
  },

  splitNoteId: null,
  setSplitNote: (id) => set({ splitNoteId: id }),

  memoryEnabled: localStorage.getItem("natia_memory_enabled") === "1",
  setMemoryEnabled: (v: boolean) => {
    localStorage.setItem("natia_memory_enabled", v ? "1" : "0");
    set({ memoryEnabled: v });
  },
  memoryGraphEnabled: localStorage.getItem("natia_memory_graph") === "1",
  setMemoryGraphEnabled: (v: boolean) => {
    localStorage.setItem("natia_memory_graph", v ? "1" : "0");
    set({ memoryGraphEnabled: v });
  },
  // Stockée côté Rust (table user_data, chiffrée quand un mot de passe est actif).
  memoryNodes: [],
  loadMemoryNodes: async () => {
    try {
      const raw = await invoke<string | null>("get_user_data", { name: MEMORY_KEY });
      let nodes: MemoryNode[] = raw ? JSON.parse(raw) : [];
      // Migration depuis l'ancien stockage localStorage (en clair).
      const legacy = localStorage.getItem("natia_memory_nodes");
      if (legacy !== null) {
        if (!raw) {
          nodes = JSON.parse(legacy) as MemoryNode[];
          await persistMemory(nodes);
        }
        localStorage.removeItem("natia_memory_nodes");
      }
      set({ memoryNodes: nodes });
    } catch (e) {
      console.error("loadMemoryNodes:", e);
    }
  },
  addMemoryNode: (node) => {
    const newNode: MemoryNode = { ...node, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    const nodes = [...get().memoryNodes, newNode];
    set({ memoryNodes: nodes });
    persistMemory(nodes);
  },
  updateMemoryNode: (id, updates) => {
    const nodes = get().memoryNodes.map(n => n.id === id ? { ...n, ...updates } : n);
    set({ memoryNodes: nodes });
    persistMemory(nodes);
  },
  deleteMemoryNode: (id) => {
    const nodes = get().memoryNodes.filter(n => n.id !== id);
    set({ memoryNodes: nodes });
    persistMemory(nodes);
  },
  clearMemoryNodes: () => {
    set({ memoryNodes: [] });
    persistMemory([]);
  },

  loadNotes: async () => {
    set({ isLoading: true });
    try {
      const notes = await invoke<NoteMetadata[]>("get_all_notes");
      set({ notes, isLoading: false });
    } catch (e) {
      console.error(e);
      set({ isLoading: false });
    }
  },

  selectNote: async (id: string) => {
    try {
      const note = await invoke<Note>("get_note", { id });
      set((s) => {
        const recent = [id, ...s.recentNoteIds.filter((r) => r !== id)].slice(0, 10);
        localStorage.setItem("natia_recent", JSON.stringify(recent));
        // Push note quittée dans l'historique arrière, vide l'historique avant
        const navBackIds = s.activeNote && s.activeNote.id !== id
          ? [...s.navBackIds, s.activeNote.id].slice(-50)
          : s.navBackIds;
        return { activeNote: note, recentNoteIds: recent, navBackIds, navForwardIds: [] };
      });
    } catch (e) {
      console.error(e);
    }
  },

  clearActiveNote: () => set({ activeNote: null }),

  createNote: async () => {
    const note = await invoke<Note>("create_note", {
      title: tr(NEW_NOTE_TITLE),
      content: "",
      tags: [],
      folder: null,
    });
    await get().loadNotes();
    set({ activeNote: note });
    return note;
  },

  updateNote: async (id, title, content, tags, folder, label) => {
    set({ isSaving: true });
    try {
      const updated = await invoke<Note>("update_note", { id, title, content, tags, folder, label: label ?? null });
      set((state) => ({
        activeNote: updated,
        notes: state.notes.map((n) =>
          n.id === id ? { ...n, title, tags, folder, updated_at: updated.updated_at } : n
        ),
        isSaving: false,
      }));
    } catch (e) {
      console.error(e);
      set({ isSaving: false });
    }
  },

  renameNote: async (id, title) => {
    await invoke("rename_note", { id, title });
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, title } : n)),
      activeNote: state.activeNote?.id === id
        ? { ...state.activeNote, title }
        : state.activeNote,
    }));
  },

  deleteNote: async (id) => {
    await invoke("delete_note", { id });
    set((state) => ({
      openTabs: state.openTabs.filter((t) => t !== id),
      notes: state.notes.filter((n) => n.id !== id),
      activeNote: state.activeNote?.id === id ? null : state.activeNote,
      navBackIds: state.navBackIds.filter((n) => n !== id),
      navForwardIds: state.navForwardIds.filter((n) => n !== id),
      splitNoteId: state.splitNoteId === id ? null : state.splitNoteId,
    }));
  },

  moveNote: async (id, folder) => {
    const updated = await invoke<NoteMetadata>("move_note", { id, folder });
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, ...updated } : n)),
      activeNote:
        state.activeNote?.id === id
          ? { ...state.activeNote, folder, updated_at: updated.updated_at }
          : state.activeNote,
    }));
  },

  loadFolders: async () => {
    try {
      const folders = await invoke<string[]>("get_folders");
      set({ folders });
    } catch {
      set({ folders: [] });
    }
  },

  createFolder: async (path) => {
    await invoke("create_folder", { path });
    set((state) => ({
      folders: [...state.folders.filter((f) => f !== path), path].sort(),
    }));
  },

  deleteFolder: async (path) => {
    await invoke("delete_folder", { path });
    await get().loadNotes();
    await get().loadFolders();
  },

  renameFolder: async (oldPath, newPath) => {
    await invoke("rename_folder", { oldPath, newPath });
    await get().loadNotes();
    await get().loadFolders();
    // Refresh colors so renamed folder keys are up to date
    await get().loadColors();
  },

  loadColors: async () => {
    try {
      const colors = await invoke<Record<string, string>>("get_colors");
      set({ itemColors: colors });
    } catch {
      set({ itemColors: {} });
    }
  },

  setItemColor: async (key, color) => {
    await invoke("set_color", { itemKey: key, color });
    set((s) => ({ itemColors: { ...s.itemColors, [key]: color } }));
  },

  deleteItemColor: async (key) => {
    await invoke("delete_color", { itemKey: key });
    set((s) => {
      const next = { ...s.itemColors };
      delete next[key];
      return { itemColors: next };
    });
  },

  loadVersions: async (noteId) => {
    const versions = await invoke<Version[]>("get_versions", { noteId });
    set({ versions });
  },

  restoreVersion: async (noteId, hash) => {
    const restored = await invoke<Note>("restore_version", { noteId, hash });
    set({ activeNote: restored });
    await get().loadVersions(noteId);
    await get().loadNotes();
  },

  loadSettings: async () => {
    try {
      const settings = await invoke<Settings>("get_settings");
      set({ settings: localizePrompts(settings, promptLang()) });
    } catch {
      set({ settings: localizePrompts(DEFAULT_SETTINGS, promptLang()) });
    }
  },

  saveSettings: async (raw) => {
    // Les prompts par défaut suivent la langue des prompts (voir i18n/prompts.ts).
    const settings = localizePrompts(raw, promptLang());
    await invoke("update_settings", { settings });
    set({ settings });
  },

  focusMode: false,
  showGraph: false,
  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
  toggleGraph: () => set((s) => ({ showGraph: !s.showGraph })),

  theme: localStorage.getItem("natia_theme") ?? (localStorage.getItem("theme") === "dark" ? "dark" : "light"),
  isDark: (() => {
    const t = localStorage.getItem("natia_theme") ?? (localStorage.getItem("theme") === "dark" ? "dark" : "light");
    return ["dark", "midnight", "ink", "foret", "crepuscule", "ocean"].includes(t);
  })(),
  setTheme: (name: string) => {
    const root = document.documentElement;
    // Les couleurs glissent vers le nouveau thème (index.css, .natia-theme-switch).
    if (get().theme !== name) {
      root.classList.add("natia-theme-switch");
      setTimeout(() => root.classList.remove("natia-theme-switch"), 320);
    }
    root.classList.remove("dark", "theme-midnight", "theme-ink", "theme-foret", "theme-brume", "theme-sakura", "theme-crepuscule", "theme-ocean");
    if (name === "dark") root.classList.add("dark");
    else if (!["light"].includes(name)) root.classList.add(`theme-${name}`);
    localStorage.setItem("natia_theme", name);
    const dark = ["dark", "midnight", "ink", "foret", "crepuscule", "ocean"].includes(name);
    invoke("set_window_theme", { dark }).catch(() => {});
    set({ theme: name, isDark: dark });
  },
  toggleTheme: () => {
    const current = get().theme;
    const dark = ["dark", "midnight", "ink", "foret"].includes(current);
    get().setTheme(dark ? "light" : "dark");
  },
  versionLimit: (() => {
    const v = localStorage.getItem("natia_version_limit");
    if (v === "null") return null;
    const n = parseInt(v ?? "30");
    return isNaN(n) ? 30 : n;
  })(),
  saveMode: (localStorage.getItem("natia_save_mode") as "manual" | "balanced" | "auto") || "balanced",
  setVersionLimit: (limit) => {
    localStorage.setItem("natia_version_limit", limit === null ? "null" : String(limit));
    set({ versionLimit: limit });
  },
  setSaveMode: (mode) => {
    localStorage.setItem("natia_save_mode", mode);
    set({ saveMode: mode });
  },
  setSearchQuery: (q) => set({ searchQuery: q }),
  toggleAiPanel: () => set((s) => ({ showAiPanel: !s.showAiPanel, showVersionPanel: false })),
  toggleVersionPanel: () => set((s) => ({ showVersionPanel: !s.showVersionPanel, showAiPanel: false })),
  toggleSettings: () => set((s) => ({ showSettings: !s.showSettings })),
  toggleTrash: () => set((s) => ({ showTrash: !s.showTrash })),
  toggleTasks: () => set((s) => ({ showTasks: !s.showTasks })),
  toggleConflicts: () => set((s) => ({ showConflicts: !s.showConflicts })),
  toggleAttachments: () => set((s) => ({ showAttachments: !s.showAttachments })),

  getTrash: () => invoke<TrashItem[]>("get_trash"),
  restoreFromTrash: async (id, itemType) => {
    await invoke("restore_from_trash", { id, itemType });
    await get().loadNotes();
    await get().loadFolders();
  },
  emptyTrash: () => invoke("empty_trash"),
  permanentDeleteItem: (id, itemType) => invoke("permanent_delete_item", { id, itemType }),

  setActiveNoteContent: (content) =>
    set((s) => (s.activeNote ? { activeNote: { ...s.activeNote, content } } : {})),
}));

// Toute note ouverte (clic, création, Alt+←, lien…) prend un onglet, à droite de la précédente.
useStore.subscribe((state, prev) => {
  const id = state.activeNote?.id;
  if (!id || id === prev.activeNote?.id || state.openTabs.includes(id)) return;
  const tabs = withTab(state.openTabs, id, prev.activeNote?.id ?? null);
  saveTabs(tabs);
  useStore.setState({ openTabs: tabs });
});

// Langue des prompts changée (interface ou choix explicite) : les prompts par défaut
// suivent. Rien à enregistrer : la conversion est refaite à chaque chargement.
const relocalizePrompts = () => {
  const { settings } = useStore.getState();
  const next = localizePrompts(settings, promptLang());
  if (next !== settings) useStore.setState({ settings: next });
};
useLang.subscribe(relocalizePrompts);
usePromptLangChoice.subscribe(relocalizePrompts);
