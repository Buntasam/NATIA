import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Highlight from "@tiptap/extension-highlight";
import Typography from "@tiptap/extension-typography";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { createLowlight } from "lowlight";
import { CODE_LANGUAGES } from "../../lib/codeLanguages";
import { PostIt } from "../../extensions/PostIt";
import { Wikilink } from "../../extensions/Wikilink";
import { Attachment } from "../../extensions/Attachment";
import { Reminder } from "../../extensions/Reminder";
import { RecurringTasks } from "../../extensions/RecurringTasks";
import { Callout } from "../../extensions/Callout";
import { CodeBlock } from "../../extensions/CodeBlock";
import { BlockMath, InlineMath } from "../../extensions/Math";
import { tr } from "../../i18n";

// Extensions de l'éditeur des notes : partagées par Editor.tsx et les tests (format des notes).

const lowlight = createLowlight(CODE_LANGUAGES);

export function noteExtensions() {
  return [
    // TipTap 3 : StarterKit contient aussi Link et Underline (configurés plus bas) et ajoute un
    // paragraphe vide en fin de note (trailingNode), ce qui modifierait les notes existantes.
    StarterKit.configure({ codeBlock: false, link: false, underline: false, trailingNode: false }),
    Underline,
    Highlight.configure({ multicolor: true }),
    Typography,
    TaskList,
    TaskItem.configure({ nested: true }),
    RecurringTasks,
    Callout,
    Placeholder.configure({
      placeholder: () => tr("Commence à écrire… ou tape / pour insérer un élément"),
    }),
    Table.configure({ resizable: true }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ inline: false, allowBase64: true }),
    Link.configure({ openOnClick: false, HTMLAttributes: { class: "note-link" } }),
    CodeBlock.configure({ lowlight }),
    InlineMath,
    BlockMath,
    PostIt,
    Wikilink,
    Reminder,
    Attachment,
  ];
}
