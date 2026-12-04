import React from "react";
import { invoke } from "@tauri-apps/api/core";
import ReactDOM from "react-dom/client";
import "./debug/logger"; // installe les intercepteurs console + window.onerror dès le boot
import App from "./App";
import CaptureWindow from "./components/CaptureWindow";
import "./index.css";
import { initAccent } from "./lib/accent";
import { installMotion } from "./lib/motion";
import { startMinuteClock } from "./lib/relativeDate";

// Couleur d'accent choisie (Paramètres → Apparence), dans chaque fenêtre.
initAccent();
// Fermetures en douceur (fenêtres, menus, lignes supprimées) : src/lib/motion.ts.
installMotion();
// Dates relatives (« il y a 5 min ») tenues à jour.
startMinuteClock();

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: "monospace", color: "#f87171", background: "#0a0a0a", minHeight: "100vh" }}>
          <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Erreur de rendu</p>
          <pre style={{ fontSize: 11, whiteSpace: "pre-wrap", color: "#fca5a5" }}>{this.state.error.message}</pre>
          <pre style={{ fontSize: 10, color: "#6b7280", marginTop: 8, whiteSpace: "pre-wrap" }}>{this.state.error.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {/* La fenêtre de capture rapide (Ctrl+Alt+N) charge la même page, avec #capture. */}
      {window.location.hash === "#capture" ? <CaptureWindow /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>
);

// La fenêtre principale est créée cachée : elle apparaît une fois le premier écran peint
// (logo de démarrage aux couleurs du thème), sans flash d'une page vide.
if (window.location.hash !== "#capture") {
  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    invoke("reveal_main_window").catch(() => {});
  };
  requestAnimationFrame(() => requestAnimationFrame(reveal));
  // Une fenêtre cachée peut suspendre ses images : on n'attend pas indéfiniment.
  setTimeout(reveal, 200);
}
