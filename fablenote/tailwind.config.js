/** Couleur du thème, compatible avec les opacités de Tailwind (`bg-accent/10`). */
const themeColor = (name) => `color-mix(in srgb, var(--color-${name}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // Couleurs du thème (variables CSS, voir src/index.css). Avec color-mix, les opacités
      // fonctionnent : « bg-accent/10 » donne l'accent à 10 %. Une simple « var(--…) » les
      // faisait ignorer en silence par Tailwind.
      colors: Object.fromEntries(
        ["base", "sidebar", "panel", "hover", "active", "border", "muted", "secondary", "primary", "accent", "accent-hover"].map((c) => [c, themeColor(c)]),
      ),
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
