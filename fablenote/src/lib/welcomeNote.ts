import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";
import type { Lang } from "../i18n";
import type { Note } from "../types";

// Note de bienvenue : un petit guide à cocher, créé à la fin de l'assistant du premier
// lancement. On apprend en faisant ; on la supprime quand on a fini.

const task = (html: string) => `<li data-type="taskItem" data-checked="false"><p>${html}</p></li>`;
const tasks = (...items: string[]) => `<ul data-type="taskList">${items.map(task).join("")}</ul>`;

const CONTENT: Record<Lang, { title: string; html: string }> = {
  fr: {
    title: "Bienvenue dans NATIA",
    html: [
      "<p>Cette note vous fait découvrir NATIA en quelques minutes. Cochez chaque case quand c'est fait, puis supprimez la note (clic droit dans la liste → Supprimer).</p>",
      '<div data-callout="tip"><p>Tout s\'enregistre automatiquement. Le manuel complet est dans Paramètres → Manuel, et <code>Ctrl+/</code> affiche tous les raccourcis.</p></div>',
      "<h2>Écrire</h2>",
      tasks(
        "Tapez <code>/</code> en début de ligne : titres, listes, tableau, encadré, rappel…",
        "Sélectionnez quelques mots : une barre de mise en forme apparaît juste au-dessus.",
        "Écrivez <code>[[</code> pour faire un lien vers une autre note.",
        "Collez une capture d'écran : elle s'affiche dans la note, et son texte devient cherchable.",
      ),
      "<h2>S'organiser</h2>",
      tasks(
        "Ajoutez une tâche avec une échéance, par exemple <code>@demain</code> ou <code>@chaque lundi</code>, puis ouvrez la vue Tâches (<code>Ctrl+Shift+T</code>).",
        "Ouvrez la palette avec <code>Ctrl+P</code> : cherchez une note, une commande, ou filtrez avec <code>#tag</code> et <code>@semaine</code>.",
        "<code>Ctrl+D</code> ouvre la note du jour ; <code>Ctrl+Alt+N</code> note une idée depuis n'importe quelle application.",
      ),
      "<h2>L'IA</h2>",
      tasks(
        "Ouvrez le panneau IA (<code>Ctrl+Shift+A</code>) et demandez un résumé de cette note.",
        "Dans la conversation, choisissez « Toutes mes notes » pour interroger l'ensemble de vos notes.",
      ),
      "<h2>Protéger</h2>",
      tasks(
        "Paramètres → Sécurité : un mot de passe chiffre vos notes (si ce n'est pas déjà fait).",
        "Paramètres → Données : sauvegarde automatique, synchronisation entre PC, import d'Obsidian ou de Notion.",
      ),
    ].join(""),
  },
  en: {
    title: "Welcome to NATIA",
    html: [
      "<p>This note shows you around NATIA in a few minutes. Tick each box when done, then delete the note (right-click in the list → Delete).</p>",
      '<div data-callout="tip"><p>Everything saves automatically. The full manual is in Settings → Manual, and <code>Ctrl+/</code> shows every shortcut.</p></div>',
      "<h2>Write</h2>",
      tasks(
        "Type <code>/</code> at the start of a line: headings, lists, table, callout, reminder…",
        "Select a few words: a formatting bar appears right above them.",
        "Type <code>[[</code> to link to another note.",
        "Paste a screenshot: it shows in the note, and its text becomes searchable.",
      ),
      "<h2>Get organized</h2>",
      tasks(
        "Add a task with a due date, such as <code>@tomorrow</code> or <code>@every monday</code>, then open the Tasks view (<code>Ctrl+Shift+T</code>).",
        "Open the palette with <code>Ctrl+P</code>: find a note or a command, or filter with <code>#tag</code> and <code>@week</code>.",
        "<code>Ctrl+D</code> opens today's note; <code>Ctrl+Alt+N</code> captures an idea from any app.",
      ),
      "<h2>AI</h2>",
      tasks(
        "Open the AI panel (<code>Ctrl+Shift+A</code>) and ask for a summary of this note.",
        "In the chat, pick “All my notes” to ask questions about all your notes.",
      ),
      "<h2>Stay safe</h2>",
      tasks(
        "Settings → Security: a password encrypts your notes (if not done yet).",
        "Settings → Data: automatic backups, sync between PCs, import from Obsidian or Notion.",
      ),
    ].join(""),
  },
};

export const welcomeContent = (lang: Lang) => CONTENT[lang];

/** Crée la note de bienvenue et l'ouvre. */
export async function openWelcomeNote(lang: Lang): Promise<void> {
  const { title, html } = CONTENT[lang];
  const note = await invoke<Note>("create_note", { title, content: html, tags: [], folder: null });
  const st = useStore.getState();
  await st.loadNotes();
  await st.selectNote(note.id);
}
