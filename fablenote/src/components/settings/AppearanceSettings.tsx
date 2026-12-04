import { useState } from "react";
import { Check } from "lucide-react";
import { useStore } from "../../store";
import { Section } from "./SettingsWidgets";
import { SettingsFormProps } from "./types";
import { useT } from "../../i18n";
import { THEMES } from "../../lib/themes";
import LanguagePicker from "../LanguagePicker";
import { ACCENTS, AccentKey, getAccent, setAccent } from "../../lib/accent";
import { useNoteListStyle, type NoteListStyle } from "../../lib/notePreviews";

export default function AppearanceSettings({ form, set }: Pick<SettingsFormProps, "form" | "set">) {
  const { theme, setTheme, showTabs, setShowTabs } = useStore();
  const t = useT();
  const { style: listStyle, setStyle: setListStyle } = useNoteListStyle();
  const [accent, setAccentState] = useState<AccentKey>(getAccent);
  const [diceEnabled, setDiceEnabled] = useState(() => localStorage.getItem("natia_dice_enabled") === "1");
  return (
    <>
      <Section title={t("Langue")}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Langue de l'application")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Les prompts IA et le contenu de vos notes ne sont pas traduits")}</p>
          </div>
          <LanguagePicker />
        </div>
      </Section>

      <Section title={t("Apparence")}>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-secondary">{t("Thème")}</p>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(({ key, label, bg, panel, accent }) => {
              const active = theme === key;
              return (
                <button
                  key={key}
                  onClick={() => setTheme(key)}
                  className={`relative flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all ${
                    active ? "border-accent ring-1 ring-accent/40" : "border-border hover:border-border/60"
                  }`}
                  style={{ backgroundColor: bg }}
                  aria-label={t("Thème {name}", { name: t(label) })}
                >
                  <div className="w-full h-5 rounded-md" style={{ backgroundColor: panel }} />
                  <div className="w-4 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                  <span className="text-[10px] font-medium" style={{ color: bg < "#888888" ? "#ffffff99" : "#00000099" }}>{t(label)}</span>
                  {active && (
                    <div className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div>
            <p className="text-sm text-secondary">{t("Couleur d'accent")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Boutons, liens, sélection. « Celle du thème » suit le thème choisi.")}</p>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("Couleur d'accent")}>
            {ACCENTS.map((a) => {
              const active = accent === a.key;
              return (
                <button
                  key={a.key}
                  role="radio"
                  aria-checked={active}
                  title={t(a.label)}
                  aria-label={t(a.label)}
                  onClick={() => { setAccent(a.key); setAccentState(a.key); }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 ${
                    active ? "ring-2 ring-offset-2 ring-offset-panel ring-primary/60" : ""
                  }`}
                  style={a.color
                    ? { backgroundColor: a.color }
                    : { background: "conic-gradient(#d97757, #818cf8, #22d3ee, #e8b84b, #d97757)" }}
                >
                  {active && <Check size={13} className="text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Editor typography */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Police de l'éditeur")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Famille de caractères des notes")}</p>
          </div>
          <select value={form.editor_font_family} onChange={(e) => set("editor_font_family", e.target.value)} aria-label={t("Police de l'éditeur")}
            className="text-xs bg-hover border border-border rounded-lg px-2 py-1.5 text-secondary focus:outline-none focus:border-accent/50">
            <option value="system">{t("Système")}</option>
            <option value="serif">Serif</option>
            <option value="mono">Monospace</option>
          </select>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Taille de la police")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Taille du texte dans l'éditeur")}</p>
          </div>
          <select value={form.editor_font_size} onChange={(e) => set("editor_font_size", Number(e.target.value))} aria-label={t("Taille de la police")}
            className="text-xs bg-hover border border-border rounded-lg px-2 py-1.5 text-secondary focus:outline-none focus:border-accent/50">
            <option value={13}>{t("Petite (13px)")}</option>
            <option value={15}>{t("Normale (15px)")}</option>
            <option value={17}>{t("Grande (17px)")}</option>
            <option value={19}>{t("Très grande (19px)")}</option>
          </select>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Largeur de l'éditeur")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Largeur max du contenu")}</p>
          </div>
          <select value={form.editor_max_width} onChange={(e) => set("editor_max_width", e.target.value)} aria-label={t("Largeur de l'éditeur")}
            className="text-xs bg-hover border border-border rounded-lg px-2 py-1.5 text-secondary focus:outline-none focus:border-accent/50">
            <option value="narrow">{t("Étroit (600px)")}</option>
            <option value="normal">{t("Normal (720px)")}</option>
            <option value="wide">{t("Large (960px)")}</option>
            <option value="full">{t("Pleine largeur")}</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Liste des notes")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Détaillée : début du texte sous le titre. Compacte : une ligne par note")}</p>
          </div>
          <select value={listStyle} onChange={(e) => setListStyle(e.target.value as NoteListStyle)}
            aria-label={t("Liste des notes")}
            className="text-xs bg-hover border border-border rounded-lg px-2 py-1.5 text-secondary focus:outline-none focus:border-accent/50">
            <option value="rich">{t("Détaillée")}</option>
            <option value="compact">{t("Compacte")}</option>
          </select>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Onglets des notes ouvertes")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Ctrl+Tab pour passer d'une note à l'autre, Ctrl+W pour fermer")}</p>
          </div>
          <button
            role="switch"
            aria-checked={showTabs}
            aria-label={t("Onglets des notes ouvertes")}
            onClick={() => setShowTabs(!showTabs)}
            className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${showTabs ? "bg-accent" : "bg-border"}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${showTabs ? "left-[18px]" : "left-0.5"}`} />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-secondary">{t("Dé à 20 faces")}</p>
            <p className="text-[10px] text-muted mt-0.5">{t("Panneau flottant déplaçable — écran de verrouillage et app")}</p>
          </div>
          <button
            role="switch"
            aria-checked={diceEnabled}
            aria-label={t("Dé à 20 faces")}
            onClick={() => {
              const next = !diceEnabled;
              setDiceEnabled(next);
              localStorage.setItem("natia_dice_enabled", next ? "1" : "0");
            }}
            className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${diceEnabled ? "bg-accent" : "bg-border"}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${diceEnabled ? "left-[18px]" : "left-0.5"}`} />
          </button>
        </div>
      </Section>
    </>
  );
}
