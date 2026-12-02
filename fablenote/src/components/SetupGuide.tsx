import { create } from "zustand";
import { useStore } from "../store";
import Welcome from "./onboarding/Welcome";

// « Revoir le guide » (Paramètres → Application) : rouvre l'assistant de bienvenue, sans
// l'étape des conditions. Il s'affiche une fois les paramètres refermés.

export const useSetupGuide = create<{ open: boolean }>(() => ({ open: false }));
export const openSetupGuide = () => useSetupGuide.setState({ open: true });

export default function SetupGuide() {
  const open = useSetupGuide((s) => s.open);
  const showSettings = useStore((s) => s.showSettings);
  if (!open || showSettings) return null;
  return <Welcome mode="revisit" onDone={() => useSetupGuide.setState({ open: false })} />;
}
