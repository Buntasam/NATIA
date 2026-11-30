import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { dueOf } from "../lib/taskDates";
import { nextDue, repeatOf } from "../lib/taskRepeat";

// Case cochée dans une note sur une tâche « 🔁 … » : la tâche suivante, avec la nouvelle
// échéance, est ajoutée juste en dessous (même règle que la vue Tâches, lib/tasks.ts).

interface Found { node: PMNode; pos: number }

function taskItems(doc: PMNode): Found[] {
  const out: Found[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "taskItem") out.push({ node, pos });
    return true;
  });
  return out;
}

/** Texte propre de la tâche : son premier paragraphe. */
const ownText = (item: PMNode) => item.firstChild?.textContent ?? "";

export const RecurringTasks = Extension.create({
  name: "recurringTasks",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("recurring-tasks"),
        appendTransaction(trs, oldState, newState) {
          // Seulement une case cochée par l'utilisateur, pas un chargement de note (setContent).
          if (!trs.some((tr) => tr.docChanged) || trs.some((tr) => tr.getMeta("preventUpdate") || tr.getMeta("recurring-tasks"))) return null;
          const before = taskItems(oldState.doc);
          const after = taskItems(newState.doc);
          if (before.length !== after.length) return null;

          const schema = newState.schema;
          let tr = newState.tr;
          let added = 0;
          after.forEach(({ node, pos }, i) => {
            const old = before[i].node;
            if (!node.attrs.checked || old.attrs.checked || ownText(old) !== ownText(node)) return;
            const text = ownText(node);
            const phrase = repeatOf(text);
            const next = phrase && nextDue(phrase, dueOf(text));
            const para = node.firstChild;
            if (!next || !para) return;
            // Même texte et même mise en forme, avec la nouvelle échéance.
            let replaced = false;
            const parts: PMNode[] = [];
            para.content.forEach((child) => {
              if (!replaced && child.isText && /(📅\s?|@)\d{4}-\d{2}-\d{2}/u.test(child.text ?? "")) {
                parts.push(schema.text((child.text ?? "").replace(/(📅\s?|@)\d{4}-\d{2}-\d{2}/u, (_m, p: string) => `${p}${next}`), child.marks));
                replaced = true;
              } else {
                parts.push(child);
              }
            });
            if (!replaced) parts.push(schema.text(` 📅 ${next}`));
            const copy = node.type.create({ ...node.attrs, checked: false }, para.type.create(para.attrs, parts));
            tr = tr.insert(tr.mapping.map(pos + node.nodeSize), copy);
            added++;
          });
          return added ? tr.setMeta("recurring-tasks", true) : null;
        },
      }),
    ];
  },
});
