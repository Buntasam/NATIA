// Remplace le programme Rust de NATIA dans un navigateur ordinaire : chaque commande
// reçoit une réponse de démonstration. Doit être importé avant tout le reste (demo.tsx).

import { COLORS, FOLDERS, NOTES, allTasks, plain } from "./demoData";
import { LEGAL_VERSION } from "../../src/components/legal/legalVersion";

export const DEMO_VERSION = "6.6.0";

type Handler = (args: Record<string, unknown>) => unknown;
const handlers: Record<string, Handler> = {
  // Application, fenêtre, évènements
  "plugin:app|version": () => DEMO_VERSION,
  "plugin:app|name": () => "NATIA",
  "plugin:event|listen": () => Math.floor(Math.random() * 1e9),
  "plugin:event|unlisten": () => null,
  "plugin:event|emit": () => null,
  "plugin:window|is_maximized": () => true,
  "plugin:window|is_fullscreen": () => false,
  "plugin:updater|check": () => null,

  // Démarrage
  get_terms_acceptance: () => ({ version: LEGAL_VERSION, app_version: DEMO_VERSION, accepted_at: new Date().toISOString() }),
  has_password: () => false,
  get_password_type: () => "alpha",
  get_lock_status: () => ({ locked: false }),

  // Notes
  get_all_notes: () => NOTES.map(({ content: _c, ...meta }) => meta),
  get_note: ({ id }) => NOTES.find((n) => n.id === id) ?? NOTES[0],
  update_note: ({ id, title, content, tags, folder }) => {
    const n = NOTES.find((x) => x.id === id)!;
    return { ...n, title, content, tags, folder };
  },
  note_previews: () => Object.fromEntries(NOTES.map((n) => [n.id, plain(n.content).slice(0, 140)])),
  get_folders: () => FOLDERS,
  get_colors: () => COLORS,
  get_all_tasks: () => allTasks(),
  // Liens de démonstration : chaque note renvoie à la suivante et à une autre plus loin.
  take_web_clips: () => [],
  get_note_links: () => NOTES.flatMap((n, i) => [[n.id, NOTES[(i + 1) % NOTES.length].id], [n.id, NOTES[(i * 3 + 2) % NOTES.length].id]]),
  get_all_reminders: () => [],
  related_notes: () => NOTES.slice(2, 4).map((n) => ({ id: n.id, title: n.title, folder: n.folder, score: 0.5 })),
  search_notes: () => [],
  list_attachments: () => [],
  get_versions: () => [],
  get_trash: () => [],
  get_api_keys: () => [],
  get_prompt_versions: () => [],
  list_backups: () => [],
  detect_cloud_folders: () => [],
  get_user_data: () => null,
  get_backup_config: () => null,
  get_sync_config: () => null,
  has_recovery_code: () => true,
  get_autostart: () => false,
  llm_status: () => {
    const m = (id: string, name: string, size: number) => ({ id, name, size, license: "Gemma", license_url: "", installed: false });
    return {
      engine_installed: false, engine_version: "", engine_size: 33e6, recommended: "gemma3-4b", ram_gb: 16, gpu: null,
      models: [m("gemma3-1b", "Gemma 3 1B", 0.8e9), m("gemma3-4b", "Gemma 3 4B", 2.5e9), m("phi4-mini", "Phi-4 mini", 2.5e9), m("mistral-7b", "Mistral 7B", 4.4e9), m("gemma3-12b", "Gemma 3 12B", 7.3e9)],
      embed_model: m("embed", "Recherche", 0.1e9), custom_models: [], running: null, downloading: false,
    };
  },
  whisper_status: () => ({
    engine_installed: true, engine_size: 8_928_640, recommended: "small",
    models: [
      { id: "base", name: "Whisper Base", size: 81_768_585, installed: false },
      { id: "small", name: "Whisper Small", size: 264_464_607, installed: true },
      { id: "turbo", name: "Whisper Large v3 Turbo", size: 574_041_195, installed: false },
    ],
  }),
};

/** Réglages de l'app, posés par demo.tsx (DEFAULT_SETTINGS + IA intégrée prête). */
export function setSettings(settings: unknown) {
  handlers.get_settings = () => settings;
}

const callbacks = new Map<number, (data: unknown) => void>();
let nextId = 1;

const internals = {
  metadata: { currentWindow: { label: "main" }, currentWebview: { windowLabel: "main", label: "main" } },
  plugins: { path: { sep: "\\", delimiter: ";" } },
  callbacks,
  transformCallback(cb: (data: unknown) => void, once = false) {
    const id = nextId++;
    callbacks.set(id, (data) => { if (once) callbacks.delete(id); cb(data); });
    return id;
  },
  unregisterCallback(id: number) { callbacks.delete(id); },
  runCallback(id: number, data: unknown) { callbacks.get(id)?.(data); },
  convertFileSrc(path: string) { return path; },
  async invoke(cmd: string, args: Record<string, unknown> = {}) {
    const h = handlers[cmd];
    if (h) return h(args);
    if (cmd.startsWith("plugin:")) return null;
    // Commandes sans réponse de démonstration : rien (comme une action sans effet).
    return null;
  },
};

(window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = internals;
(window as unknown as Record<string, unknown>).__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
