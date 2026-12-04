import { describe, expect, it } from "vitest";
import { buildGraph, folderColors, matchTitle, neighborhood, nodeRadius } from "./linkGraph";
import type { NoteMetadata } from "../types";

const note = (id: string, title = id, folder: string | null = null): NoteMetadata =>
  ({ id, title, folder, tags: [], created_at: "", updated_at: "" });
const notes = [note("a", "Budget"), note("b", "Équipe", "Travail/RH"), note("c", "Lancement", "Travail"), note("d", "Seule")];

describe("graphe des liens", () => {
  it("compte un lien réciproque une seule fois et ignore les liens cassés", () => {
    const g = buildGraph(notes, [["a", "b"], ["b", "a"], ["a", "c"], ["a", "zzz"], ["c", "c"]], false);
    expect(g.edges).toEqual([{ source: "a", target: "b" }, { source: "a", target: "c" }]);
    expect(g.nodes.map((n) => [n.id, n.degree])).toEqual([["a", 2], ["b", 1], ["c", 1]]);
  });

  it("montre les notes sans lien sur demande", () => {
    expect(buildGraph(notes, [["a", "b"]], true).nodes.map((n) => n.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("limite le graphe au voisinage d'une note", () => {
    const g = buildGraph(notes, [["a", "b"], ["b", "c"]], false);
    expect(neighborhood(g, "a", 1).nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(neighborhood(g, "a", 2).nodes.map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(neighborhood(g, "a", 1).edges).toEqual([{ source: "a", target: "b" }]);
  });

  it("donne une couleur différente à chaque dossier, la même à ses sous-dossiers", () => {
    const colors = folderColors([{ folder: "Travail/RH" }, { folder: "Travail" }, { folder: "Perso" }, { folder: null }]);
    expect([...colors.keys()]).toEqual(["Travail", "Perso"]);
    expect(colors.get("Travail")).not.toBe(colors.get("Perso"));
  });

  it("trouve les notes sans tenir compte des accents", () => {
    const g = buildGraph(notes, [], true);
    expect([...matchTitle(g.nodes, "equi")]).toEqual(["b"]);
    expect(matchTitle(g.nodes, "  ").size).toBe(0);
  });

  it("grossit les notes très reliées, avec une limite", () => {
    expect(nodeRadius(0)).toBe(3);
    expect(nodeRadius(4)).toBeGreaterThan(nodeRadius(1));
    expect(nodeRadius(10_000)).toBe(12);
  });
});
