import { beforeEach, describe, expect, it } from "vitest";
import { useLang } from "../i18n";
import { fullDate, relativeDate } from "./relativeDate";

const NOW = new Date(2026, 11, 4, 15, 0).getTime();
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m, d, h).toISOString();

describe("dates de la liste des notes", () => {
  beforeEach(() => useLang.setState({ lang: "fr" }));

  it("donne l'heure relative pour aujourd'hui et hier", () => {
    expect(relativeDate(new Date(NOW - 20_000).toISOString(), NOW)).toBe("à l'instant");
    expect(relativeDate(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe("il y a 5 min");
    expect(relativeDate(at(2026, 11, 3), NOW)).toBe("hier");
  });

  it("donne le jour, puis la date, dans la langue choisie", () => {
    expect(relativeDate(at(2026, 11, 1), NOW)).toBe("mardi");
    expect(relativeDate(at(2026, 9, 14), NOW)).toBe("14 oct.");
    expect(relativeDate(at(2025, 9, 14), NOW)).toBe("14 oct. 2025");
    useLang.setState({ lang: "en" });
    expect(relativeDate(at(2026, 11, 1), NOW)).toBe("Tuesday");
    expect(relativeDate(at(2026, 9, 14), NOW)).toMatch(/^(14 Oct|Oct 14)$/);
  });

  it("donne la date complète pour l'infobulle", () => {
    const iso = at(2026, 9, 14, 9);
    expect(fullDate(iso)).toBe(new Date(iso).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }));
    expect(fullDate("pas une date")).toBe("");
  });
});
