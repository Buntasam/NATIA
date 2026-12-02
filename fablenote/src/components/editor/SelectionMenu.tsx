import { useMemo, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { BubbleMenu, type BubbleMenuProps } from "@tiptap/react/menus";
import { NodeSelection } from "@tiptap/pm/state";
import { Bold, Check, Code, Highlighter, Italic, Link, Strikethrough, Underline, Unlink } from "lucide-react";
import { useT } from "../../i18n";

const HIGHLIGHT = "#fef08a";

// TipTap 3 renvoie ces réglages à la barre à chaque fois qu'ils changent (une transaction,
// donc un nouveau rendu de l'éditeur) : ils doivent rester les mêmes d'un rendu à l'autre,
// sinon la page boucle sans fin (« Maximum update depth exceeded »).
const shouldShowMenu: NonNullable<BubbleMenuProps["shouldShow"]> = ({ editor: ed, state, from, to }) => {
  if (!ed.isEditable || from === to) return false;
  // Seulement quand on travaille dans la note (pas après une sélection rétablie à l'ouverture).
  if (!ed.view.hasFocus() && !document.activeElement?.closest("[data-selection-menu]")) return false;
  // Pas sur une image, un bloc de code, une pastille de fichier ou une cellule entière.
  if (state.selection instanceof NodeSelection) return false;
  if (ed.isActive("codeBlock")) return false;
  return state.doc.textBetween(from, to, " ").trim().length > 0;
};

/** Petite barre de mise en forme au-dessus du texte sélectionné. */
export function SelectionMenu({ editor }: { editor: Editor | null }) {
  const t = useT();
  const [linkValue, setLinkValue] = useState<string | null>(null);
  const options = useMemo<BubbleMenuProps["options"]>(
    () => ({ placement: "top", offset: 8, flip: true, shift: { padding: 8 }, onHide: () => setLinkValue(null) }),
    [],
  );
  if (!editor) return null;

  const applyLink = () => {
    const url = (linkValue ?? "").trim();
    setLinkValue(null);
    if (!url || url === "https://") { editor.chain().focus().extendMarkRange("link").unsetLink().run(); return; }
    const href = /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
  };

  const btn = (label: string, active: boolean, onClick: () => void, icon: ReactNode) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`p-1.5 rounded transition-colors ${active ? "text-accent bg-accent/15" : "text-secondary hover:text-primary hover:bg-hover"}`}
    >
      {icon}
    </button>
  );

  const heading = (level: 1 | 2 | 3) => (
    <button
      type="button"
      title={t("Titre {n}", { n: level })}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().toggleHeading({ level }).run()}
      className={`px-1.5 py-1 rounded text-[11px] font-semibold transition-colors ${
        editor.isActive("heading", { level }) ? "text-accent bg-accent/15" : "text-secondary hover:text-primary hover:bg-hover"
      }`}
    >
      H{level}
    </button>
  );

  return (
    <BubbleMenu
      editor={editor}
      updateDelay={120}
      options={options}
      shouldShow={shouldShowMenu}
    >
      <div data-selection-menu className="flex items-center gap-0.5 px-1 py-1 rounded-lg bg-panel border border-border shadow-xl">
        {linkValue !== null ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => { e.preventDefault(); applyLink(); }}
          >
            <input
              autoFocus
              value={linkValue}
              onChange={(e) => setLinkValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setLinkValue(null); editor.commands.focus(); } }}
              placeholder="https://"
              aria-label={t("Adresse du lien")}
              className="w-56 bg-hover rounded px-2 py-1 text-xs text-primary outline-none border border-border focus:border-accent/50"
            />
            {btn(t("Valider"), false, applyLink, <Check size={14} />)}
          </form>
        ) : (
          <>
            {btn(t("Gras"), editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), <Bold size={14} />)}
            {btn(t("Italique"), editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), <Italic size={14} />)}
            {btn(t("Souligné"), editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run(), <Underline size={14} />)}
            {btn(t("Barré"), editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run(), <Strikethrough size={14} />)}
            {btn(t("Surligner"), editor.isActive("highlight"), () => editor.chain().focus().toggleHighlight({ color: HIGHLIGHT }).run(), <Highlighter size={14} />)}
            {btn(t("Code"), editor.isActive("code"), () => editor.chain().focus().toggleCode().run(), <Code size={14} />)}
            <span className="w-px h-4 bg-border mx-0.5" />
            {editor.isActive("link")
              ? btn(t("Retirer le lien"), true, () => editor.chain().focus().extendMarkRange("link").unsetLink().run(), <Unlink size={14} />)
              : btn(t("Lien"), false, () => setLinkValue((editor.getAttributes("link").href as string | undefined) ?? "https://"), <Link size={14} />)}
            <span className="w-px h-4 bg-border mx-0.5" />
            {heading(1)}
            {heading(2)}
            {heading(3)}
          </>
        )}
      </div>
    </BubbleMenu>
  );
}
