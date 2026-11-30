import { describe, expect, it } from "vitest";
import { parseTags, parseTasks, tagsPrompt, tasksPrompt } from "./noteAssist";

describe("IA sur la note", () => {
  it("nettoie les tags proposés", () => {
    const raw = "Tags : #Projet, réunion, \"Budget 2027\", projet, client, urgent, une phrase beaucoup trop longue pour un tag, compta";
    expect(parseTags(raw, ["Réunion", "Compta"], ["urgent"])).toEqual(["Projet", "Réunion", "Budget 2027", "client", "Compta"]);
    expect(parseTags("- travail\n- perso", [], [])).toEqual(["travail", "perso"]);
  });

  it("lit une tâche par ligne, sans puce ni numéro", () => {
    const raw = "Voici les tâches :\n1. Envoyer le devis @2026-12-04\n- [ ] Appeler Paul\n* Appeler Paul\n\n• Réserver la salle";
    expect(parseTasks(raw)).toEqual(["Envoyer le devis @2026-12-04", "Appeler Paul", "Réserver la salle"]);
    expect(parseTasks("AUCUNE")).toEqual([]);
    expect(parseTasks("None.")).toEqual([]);
  });

  it("les prompts suivent la langue et coupent les longues notes", () => {
    expect(tagsPrompt("texte", ["a"], "fr")).toContain("Réutilise de préférence ces tags existants quand ils conviennent : a.");
    expect(tagsPrompt("text", [], "en")).toMatch(/^Suggest/);
    expect(tasksPrompt("x".repeat(20000), "fr", new Date(2026, 10, 30)).length).toBeLessThan(13000);
    expect(tasksPrompt("x", "fr", new Date(2026, 10, 30))).toContain("2026-11-30");
  });
});
