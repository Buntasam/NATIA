import { describe, expect, it } from "vitest";
import { nextDue, parseRule, repeatOf, resolveTaskShortcuts, step, withoutRepeat } from "./taskRepeat";
import { setTaskDueInHtml, setTaskInHtml } from "./tasks";
import { columnOf, dropAction } from "../components/tasks/TaskBoard";
import type { TaskItem } from "./tasks";

// Lundi 30 novembre 2026.
const MONDAY = new Date(2026, 10, 30);

describe("règles de récurrence", () => {
  it("comprend le français et l'anglais", () => {
    expect(parseRule("chaque jour")).toEqual({ every: 1, unit: "day" });
    expect(parseRule("Tous les 2 jours")).toEqual({ every: 2, unit: "day" });
    expect(parseRule("toutes les 3 semaines")).toEqual({ every: 3, unit: "week" });
    expect(parseRule("chaque lundi")).toEqual({ every: 1, unit: "week", weekday: 1 });
    expect(parseRule("tous les vendredis")).toEqual({ every: 1, unit: "week", weekday: 5 });
    expect(parseRule("every month")).toEqual({ every: 1, unit: "month" });
    expect(parseRule("chaque année")).toEqual({ every: 1, unit: "year" });
    expect(parseRule("hebdomadaire")).toEqual({ every: 1, unit: "week" });
    expect(parseRule("chaque truc")).toBeNull();
    expect(parseRule("tous les 0 jours")).toBeNull();
  });

  it("calcule la date suivante, fin de mois comprise", () => {
    expect(step({ every: 1, unit: "month" }, new Date(2026, 0, 31))).toEqual(new Date(2026, 1, 28));
    expect(step({ every: 1, unit: "year" }, new Date(2028, 1, 29))).toEqual(new Date(2029, 1, 28));
    expect(step({ every: 1, unit: "week", weekday: 1 }, MONDAY)).toEqual(new Date(2026, 11, 7));
  });

  it("la prochaine échéance est toujours après aujourd'hui", () => {
    expect(nextDue("chaque jour", "2026-11-30", MONDAY)).toBe("2026-12-01");
    // Oubliée depuis une semaine : demain, pas un jour déjà passé.
    expect(nextDue("chaque jour", "2026-11-20", MONDAY)).toBe("2026-12-01");
    expect(nextDue("chaque mois", "2026-11-15", MONDAY)).toBe("2026-12-15");
    expect(nextDue("chaque vendredi", null, MONDAY)).toBe("2026-12-04");
  });

  it("lit et retire la récurrence d'une tâche", () => {
    const text = "Sortir les poubelles 🔁 chaque lundi 📅 2026-11-30";
    expect(repeatOf(text)).toBe("chaque lundi");
    expect(withoutRepeat("Sortir les poubelles 🔁 chaque lundi")).toBe("Sortir les poubelles");
    expect(repeatOf("Rien 🔁 n'importe quoi")).toBeNull();
  });

  it("transforme les raccourcis à la saisie", () => {
    expect(resolveTaskShortcuts("Sport @chaque lundi", MONDAY)).toBe("Sport 🔁 chaque lundi 📅 2026-11-30");
    expect(resolveTaskShortcuts("Rapport @chaque vendredi", MONDAY)).toBe("Rapport 🔁 chaque vendredi 📅 2026-12-04");
    expect(resolveTaskShortcuts("Loyer @tous les mois @15/12", MONDAY)).toBe("Loyer 🔁 tous les mois 📅 2026-12-15");
    expect(resolveTaskShortcuts("Appeler @demain", MONDAY)).toBe("Appeler 📅 2026-12-01");
  });
});

const html = (inner: string, checked = false) =>
  `<ul data-type="taskList"><li data-checked="${checked}" data-type="taskItem"><label><input type="checkbox"${checked ? ' checked="checked"' : ""}><span></span></label><div><p>${inner}</p></div></li></ul>`;

describe("cocher une tâche récurrente", () => {
  it("ajoute la suivante juste après, mise en forme gardée", () => {
    const out = setTaskInHtml(html("<strong>Sport</strong> 🔁 chaque lundi 📅 2026-11-30"), 0, true, MONDAY)!;
    const doc = new DOMParser().parseFromString(out, "text/html");
    const items = doc.querySelectorAll('li[data-type="taskItem"]');
    expect(items).toHaveLength(2);
    expect(items[0].getAttribute("data-checked")).toBe("true");
    expect(items[1].getAttribute("data-checked")).toBe("false");
    expect(items[1].querySelector("p")!.innerHTML).toBe("<strong>Sport</strong> 🔁 chaque lundi 📅 2026-12-07");
  });

  it("une tâche normale ou décochée ne se duplique pas", () => {
    const normal = setTaskInHtml(html("Courses 📅 2026-11-30"), 0, true, MONDAY)!;
    expect(normal.match(/taskItem/g)).toHaveLength(1);
    const uncheck = setTaskInHtml(html("Sport 🔁 chaque lundi", true), 0, false, MONDAY)!;
    expect(uncheck.match(/taskItem/g)).toHaveLength(1);
  });

  it("change ou retire l'échéance sans toucher au reste", () => {
    expect(setTaskDueInHtml(html("<em>A</em> 📅 2026-11-30"), 0, "2026-12-02")).toContain("<p><em>A</em> 📅 2026-12-02</p>");
    expect(setTaskDueInHtml(html("A 📅 2026-11-30"), 0, null)).toContain("<p>A</p>");
    expect(setTaskDueInHtml(html("A"), 0, "2026-12-02")).toContain("<p>A 📅 2026-12-02</p>");
  });
});

describe("tableau des tâches", () => {
  const task = (text: string, checked = false): TaskItem =>
    ({ note_id: "n", note_title: "N", folder: null, updated_at: "", index: 0, text, checked });

  it("range chaque tâche dans sa colonne", () => {
    expect(columnOf(task("A 📅 2026-11-01"), MONDAY)).toBe("overdue");
    expect(columnOf(task("A 📅 2026-11-30"), MONDAY)).toBe("today");
    expect(columnOf(task("A 📅 2027-01-01"), MONDAY)).toBe("upcoming");
    expect(columnOf(task("A"), MONDAY)).toBe("none");
    expect(columnOf(task("A", true), MONDAY)).toBe("done");
  });

  it("déposer change l'échéance ou coche", () => {
    expect(dropAction(task("A 📅 2026-11-01"), "today", MONDAY)).toEqual({ kind: "due", due: "2026-11-30" });
    expect(dropAction(task("A"), "upcoming", MONDAY)).toEqual({ kind: "due", due: "2026-12-01" });
    expect(dropAction(task("A 📅 2026-11-30"), "none", MONDAY)).toEqual({ kind: "due", due: null });
    expect(dropAction(task("A"), "done", MONDAY)).toEqual({ kind: "check", checked: true });
    expect(dropAction(task("A", true), "today", MONDAY)).toEqual({ kind: "check", checked: false, due: "2026-11-30" });
    expect(dropAction(task("A"), "overdue", MONDAY)).toBeNull();
    expect(dropAction(task("A"), "none", MONDAY)).toBeNull();
  });
});
