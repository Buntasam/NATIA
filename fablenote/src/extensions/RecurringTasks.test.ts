import { afterEach, describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { RecurringTasks } from "./RecurringTasks";

let editor: Editor | null = null;
afterEach(() => { editor?.destroy(); editor = null; });

const make = (content: string) => {
  editor = new Editor({
    extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true }), RecurringTasks],
    content,
  });
  return editor;
};

/** Coche la n-ième case comme le fait un clic dans la note. */
function check(ed: Editor, n: number) {
  let found = -1;
  let i = 0;
  ed.state.doc.descendants((node, pos) => {
    if (node.type.name === "taskItem") { if (i === n) found = pos; i++; }
  });
  const node = ed.state.doc.nodeAt(found)!;
  ed.view.dispatch(ed.state.tr.setNodeMarkup(found, undefined, { ...node.attrs, checked: true }));
}

const items = (ed: Editor) => {
  const out: { checked: boolean; text: string }[] = [];
  ed.state.doc.descendants((node) => {
    if (node.type.name === "taskItem") out.push({ checked: node.attrs.checked, text: node.firstChild?.textContent ?? "" });
  });
  return out;
};

const list = (...li: string[]) => `<ul data-type="taskList">${li.map((t) => `<li data-type="taskItem" data-checked="false"><p>${t}</p></li>`).join("")}</ul>`;

describe("tâche récurrente cochée dans la note", () => {
  it("ajoute la suivante juste en dessous", () => {
    const ed = make(list("Sport 🔁 chaque jour 📅 2020-01-01", "Autre"));
    check(ed, 0);
    const after = items(ed);
    expect(after).toHaveLength(3);
    expect(after[0].checked).toBe(true);
    expect(after[1].checked).toBe(false);
    expect(after[1].text).toMatch(/^Sport 🔁 chaque jour 📅 \d{4}-\d{2}-\d{2}$/);
    expect(after[1].text).not.toContain("2020-01-01");
    expect(after[2].text).toBe("Autre");
  });

  it("ne fait rien pour une tâche normale, ni au chargement d'une note", () => {
    const ed = make(list("Courses 📅 2020-01-01"));
    check(ed, 0);
    expect(items(ed)).toHaveLength(1);
    // Changer de note (setContent) avec une tâche récurrente déjà cochée : pas de copie.
    ed.commands.setContent(`<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>Sport 🔁 chaque jour</p></li></ul>`);
    expect(items(ed)).toHaveLength(1);
  });
});
