// Page de démonstration de NATIA pour les captures d'écran du README :
//   demo.html?shot=editor&theme=dark&lang=fr
// L'app complète tourne dans le navigateur, le programme Rust étant simulé (mockTauri.ts).
import { setSettings } from "./mockTauri";
import { NOTES, OPEN_FOLDERS } from "./demoData";

const params = new URLSearchParams(location.search);
const shot = params.get("shot") ?? "editor";
const theme = params.get("theme") ?? "dark";
const lang = params.get("lang") ?? "fr";

// État retrouvé au démarrage : comme un utilisateur qui revient dans l'app.
const ls: Record<string, string> = {
  natia_theme: theme,
  natia_lang: lang,
  natia_accent: "theme",
  natia_show_tabs: "1",
  natia_tabs: JSON.stringify([NOTES[0].id, NOTES[1].id, NOTES[2].id]),
  natia_recent: JSON.stringify([NOTES[0].id, NOTES[1].id, NOTES[3].id, NOTES[4].id, NOTES[2].id]),
  natia_tasks_group: shot === "tasks" ? "board" : "note",
  natia_settings_cat: "appearance",
  natia_first_seen: new Date().toISOString(),
  natia_last_backup: new Date().toISOString(),
  natia_sidebar_width: "290",
  natia_ai_panel_width: "380",
};
localStorage.clear();
for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const click = (selector: string) => (document.querySelector(selector) as HTMLElement | null)?.click();

async function main() {
  await setup();
  // Laisse l'app finir de dessiner (lignes de la liste, animations) avant la capture.
  await wait(1200);
  document.title = "ready";
}

async function setup() {
  await import("../../src/index.css");
  const { DEFAULT_SETTINGS, useStore } = await import("../../src/store");
  // ?noai=1 : aucune IA prête (liste des modèles à télécharger dans le panneau IA).
  setSettings({ ...DEFAULT_SETTINGS, ai_provider: "local", local_model: params.has("noai") ? "" : "gemma3-4b" });
  const [{ default: React }, { default: ReactDOM }, { default: App }, { initAccent }, { installMotion }, { startMinuteClock }] = await Promise.all([
    import("react"), import("react-dom/client"), import("../../src/App"),
    import("../../src/lib/accent"), import("../../src/lib/motion"), import("../../src/lib/relativeDate"),
  ]);
  initAccent();
  installMotion();
  startMinuteClock();
  ReactDOM.createRoot(document.getElementById("root")!).render(React.createElement(App));

  await wait(900);
  const s = useStore.getState();
  // Dossiers dépliés dans la barre latérale.
  for (const path of OPEN_FOLDERS) {
    click(`[data-sidebar-row="folder:${path}"]`);
    await wait(60);
  }
  if (shot === "start") return;
  await s.selectNote(shot === "light" ? NOTES[1].id : NOTES[0].id);
  await wait(300);
  if (shot === "tasks") s.toggleTasks();
  if (shot === "settings") s.toggleSettings();
  if (shot === "ai") s.toggleAiPanel();
}

main();

