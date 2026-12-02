import { afterEach, describe, expect, it } from "vitest";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { noteExtensions } from "./extensions";
import { SelectionMenu } from "./SelectionMenu";

// L'éditeur tel qu'il est monté dans l'application (TipTap 3, nouveau rendu à chaque
// transaction, barre de mise en forme) : taper, sélectionner, changer de note ne doit pas
// faire boucler React (« Maximum update depth exceeded », bug de la 6.5.0).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null; host = null;
});

function Harness({ onReady }: { onReady: (e: Editor) => void }) {
  const editor = useEditor({
    extensions: noteExtensions(),
    content: "<p>Bonjour le monde</p><ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>Sport 🔁 chaque jour</p></li></ul>",
    shouldRerenderOnTransaction: true,
  });
  useEffect(() => { if (editor) onReady(editor); }, [editor, onReady]);
  return (
    <>
      <EditorContent editor={editor} />
      <SelectionMenu editor={editor} />
    </>
  );
}

describe("éditeur monté", () => {
  it("frappe, sélection et changement de contenu sans boucle de rendu", () => {
    host = document.createElement("div");
    document.body.append(host);
    let editor: Editor | null = null;
    const errors: unknown[] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => { errors.push(args[0]); };
    try {
      act(() => {
        root = createRoot(host!);
        root.render(<Harness onReady={(e) => { editor = e; }} />);
      });
      expect(editor).not.toBeNull();
      const ed = editor as unknown as Editor;
      act(() => { ed.commands.focus(); ed.commands.insertContent(" et salut"); });
      act(() => { ed.commands.setTextSelection({ from: 1, to: 8 }); });
      act(() => { ed.commands.toggleBold(); });
      act(() => { ed.commands.setContent("<p>Autre note</p>", { emitUpdate: false }); });
      expect(ed.getHTML()).toContain("Autre note");
    } finally {
      console.error = original;
    }
    expect(errors.filter((e) => String(e).includes("Maximum update depth"))).toEqual([]);
  });
});
