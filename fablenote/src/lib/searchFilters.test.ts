import { describe, expect, it } from "vitest";
import { hasFilters, matchesFilters, parseSearch } from "./searchFilters";

const NOW = new Date(2026, 10, 30, 12);

describe("filtres de recherche", () => {
  it("sépare les filtres du texte cherché", () => {
    const f = parseSearch('budget #Projet dossier:"Mes projets" @semaine', NOW);
    expect(f.text).toBe("budget");
    expect(f.tags).toEqual(["Projet"]);
    expect(f.folder).toBe("Mes projets");
    expect(f.since).toBe("2026-11-23");
    expect(hasFilters(f)).toBe(true);
  });

  it("laisse le texte tel quel sans filtre, et ignore un @mot inconnu", () => {
    const f = parseSearch("réunion @Paul", NOW);
    expect(f.text).toBe("réunion @Paul");
    expect(hasFilters(f)).toBe(false);
    expect(parseSearch("@15j", NOW).since).toBe("2026-11-15");
    expect(parseSearch("in:Travail", NOW).folder).toBe("Travail");
  });

  it("filtre par tag, dossier (et sous-dossiers) et date", () => {
    const note = { tags: ["Projet", "urgent"], folder: "Travail/Clients", updated_at: "2026-11-28T10:00:00Z" };
    expect(matchesFilters(note, parseSearch("#projet #URGENT", NOW))).toBe(true);
    expect(matchesFilters(note, parseSearch("#perso", NOW))).toBe(false);
    expect(matchesFilters(note, parseSearch("dossier:travail", NOW))).toBe(true);
    expect(matchesFilters(note, parseSearch("dossier:Trav", NOW))).toBe(false);
    expect(matchesFilters(note, parseSearch("@semaine", NOW))).toBe(true);
    expect(matchesFilters(note, parseSearch("@aujourdhui", NOW))).toBe(false);
  });
});
