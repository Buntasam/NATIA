// Captures d'écran du README : npm run screenshots
// Lance un serveur Vite à part (port 1430), ouvre la page de démonstration (demo.tsx) dans
// Microsoft Edge sans fenêtre, et enregistre chaque vue dans docs/screenshots/.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, "../..");
const out = resolve(app, "../docs/screenshots");
const PORT = 1430;

const SHOTS = [
  { name: "editor-dark", shot: "editor", theme: "dark" },
  { name: "editor-light", shot: "light", theme: "light" },
  { name: "start", shot: "start", theme: "dark" },
  { name: "tasks-board", shot: "tasks", theme: "dark" },
  { name: "ai-panel", shot: "ai", theme: "dark" },
  { name: "settings", shot: "settings", theme: "light" },
];
const LANGS = (process.argv[2] ?? "fr,en").split(",");

const EDGE = [
  process.env.EDGE_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((p) => p && existsSync(p));
if (!EDGE) throw new Error("Microsoft Edge introuvable (variable EDGE_PATH pour le préciser).");

const vite = spawn(process.execPath, [join(app, "node_modules/vite/bin/vite.js"), "--port", String(PORT), "--strictPort"], { cwd: app, stdio: "pipe" });
const stop = () => { try { vite.kill(); } catch { /* déjà arrêté */ } };
process.on("exit", stop);

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch(`http://localhost:${PORT}/scripts/screenshots/demo.html`); if (r.ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Le serveur Vite n'a pas démarré.");
}

await waitForServer();
mkdirSync(out, { recursive: true });
const profile = join(tmpdir(), "natia-screenshots-profile");
for (const lang of LANGS) {
  for (const s of SHOTS) {
    rmSync(profile, { recursive: true, force: true });   // un profil neuf : rien d'une capture à l'autre
    const file = join(out, `${s.name}${lang === "fr" ? "" : `.${lang}`}.png`);
    const url = `http://localhost:${PORT}/scripts/screenshots/demo.html?shot=${s.shot}&theme=${s.theme}&lang=${lang}`;
    execFileSync(EDGE, [
      "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
      // Animations coupées (l'app suit ce réglage de Windows) : captures nettes, jamais à mi-fondu.
      "--force-prefers-reduced-motion", `--lang=${lang}`,  // champs de date et menus natifs dans la langue de la capture
      `--user-data-dir=${profile}`, "--window-size=1440,900", "--force-device-scale-factor=1",
      "--virtual-time-budget=6000", `--screenshot=${file}`, url,
    ], { stdio: "ignore" });
    console.log("✓", file);
  }
}
rmSync(profile, { recursive: true, force: true });
stop();
