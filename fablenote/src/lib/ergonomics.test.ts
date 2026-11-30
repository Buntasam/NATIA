import { beforeEach, describe, expect, it } from "vitest";
import { OutlineNode, currentIndex, outlineOf } from "./outline";
import { getPosition, resetPositionCache, savePosition, flushPositions } from "./notePosition";
import { copyTitle } from "./duplicateNote";
import { applyAccent, getAccent, setAccent } from "./accent";
import { rangeBetween } from "../components/sidebar/selection";
import { tr } from "../i18n";

// Petit document factice : juste ce que outlineOf lit.
function node(name: string, text = "", attrs: Record<string, unknown> = {}, children: OutlineNode[] = []): OutlineNode {
  return {
    type: { name }, attrs, textContent: text,
    descendants(f) {
      let pos = 0;
      const walk = (list: OutlineNode[]) => {
        for (const c of list) {
          const deeper = f(c, pos);
          pos += 1;
          if (deeper !== false) walk((c as unknown as { kids: OutlineNode[] }).kids ?? []);
        }
      };
      walk(children);
    },
    ...({ kids: children } as object),
  } as OutlineNode;
}

describe("sommaire", () => {
  const doc = node("doc", "", {}, [
    node("heading", "Intro", { level: 1 }),
    node("paragraph", "texte"),
    node("heading", "  ", { level: 2 }),
    node("heading", "Détails", { level: 2 }),
    node("table", "", {}, [node("heading", "Caché", { level: 2 })]),
    node("heading", "Trop profond", { level: 4 }),
    node("heading", "Fin", { level: 3 }),
  ]);

  it("garde les titres H1 à H3 non vides, dans l'ordre", () => {
    expect(outlineOf(doc).map((i) => [i.level, i.text])).toEqual([[1, "Intro"], [2, "Détails"], [3, "Fin"]]);
  });

  it("trouve la section du curseur", () => {
    const items = [{ level: 1, text: "a", pos: 0 }, { level: 2, text: "b", pos: 10 }, { level: 2, text: "c", pos: 30 }];
    expect(currentIndex(items, 5)).toBe(0);
    expect(currentIndex(items, 10)).toBe(1);
    expect(currentIndex(items, 99)).toBe(2);
    expect(currentIndex([{ level: 1, text: "a", pos: 4 }], 2)).toBe(-1);
  });
});

describe("position dans la note", () => {
  beforeEach(() => { localStorage.clear(); resetPositionCache(); });

  it("se souvient du défilement et du curseur, même après redémarrage", () => {
    savePosition("a", { scroll: 420 });
    savePosition("a", { from: 12, to: 18 });
    flushPositions();
    resetPositionCache();
    expect(getPosition("a")).toEqual({ scroll: 420, from: 12, to: 18 });
    expect(getPosition("inconnue")).toBeUndefined();
  });

  it("oublie les plus anciennes au-delà de 200 notes", () => {
    for (let i = 0; i < 205; i++) savePosition(`n${i}`, { scroll: i });
    expect(getPosition("n0")).toBeUndefined();
    expect(getPosition("n204")?.scroll).toBe(204);
  });
});

describe("dupliquer", () => {
  const c = tr("copie");
  it("ajoute « (copie) » puis un numéro libre", () => {
    expect(copyTitle("Plan", [])).toBe(`Plan (${c})`);
    expect(copyTitle("Plan", [`Plan (${c})`])).toBe(`Plan (${c} 2)`);
    expect(copyTitle(`Plan (${c})`, ["Plan", `Plan (${c})`])).toBe(`Plan (${c} 2)`);
    expect(copyTitle("Budget (2026)", [])).toBe(`Budget (2026) (${c})`);
  });
});

describe("sélection multiple", () => {
  const order = ["a", "b", "c", "d", "e"];
  it("prend la plage entre deux notes, dans les deux sens", () => {
    expect(rangeBetween(order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(rangeBetween(order, "d", "b")).toEqual(["b", "c", "d"]);
    expect(rangeBetween(order, "x", "c")).toEqual(["c"]);
  });
});

describe("couleur d'accent", () => {
  beforeEach(() => localStorage.clear());
  it("remplace celle du thème, puis lui rend la main", () => {
    const root = document.documentElement;
    expect(getAccent()).toBe("theme");
    setAccent("blue");
    expect(getAccent()).toBe("blue");
    expect(root.style.getPropertyValue("--color-accent")).toBe("#3b82f6");
    setAccent("theme");
    expect(root.style.getPropertyValue("--color-accent")).toBe("");
    localStorage.setItem("natia_accent", "n'importe quoi");
    expect(getAccent()).toBe("theme");
    applyAccent();
  });
});
