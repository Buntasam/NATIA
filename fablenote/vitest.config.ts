import { defineConfig } from "vitest/config";

// Tests de l'interface (fonctions de src/lib, du store, des traductions) : `npm test`
// (passe par scripts/test.mjs, voir pourquoi là-bas).
export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
