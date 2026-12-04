import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { EDIT_MATH_EVENT, renderMath, type EditMathDetail } from "../../extensions/Math";
import { useT } from "../../i18n";

/** Petite fenêtre pour écrire une formule LaTeX, avec l'aperçu en direct.
 *  S'ouvre au clic sur une formule, ou à l'insertion depuis le menu « / ». */
export default function MathEditor({ editor }: { editor: Editor | null }) {
  const t = useT();
  const [edit, setEdit] = useState<EditMathDetail | null>(null);
  const [latex, setLatex] = useState("");
  const [at, setAt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const previewRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onEdit = (e: Event) => {
      const d = (e as CustomEvent<EditMathDetail>).detail;
      if (!editor) return;
      setEdit(d);
      setLatex(d.latex);
      try {
        const c = editor.view.coordsAtPos(d.pos);
        const width = 380;
        setAt({ x: Math.max(8, Math.min(c.left, window.innerWidth - width - 8)), y: Math.min(c.bottom + 8, window.innerHeight - 260) });
      } catch {
        setAt({ x: window.innerWidth / 2 - 190, y: window.innerHeight / 3 });
      }
    };
    window.addEventListener(EDIT_MATH_EVENT, onEdit);
    return () => window.removeEventListener(EDIT_MATH_EVENT, onEdit);
  }, [editor]);

  useLayoutEffect(() => {
    if (edit && previewRef.current) {
      previewRef.current.dataset.latex = latex;
      renderMath(previewRef.current, latex, edit.block);
    }
  }, [latex, edit]);
  useEffect(() => { if (edit) setTimeout(() => inputRef.current?.focus(), 0); }, [edit]);

  if (!edit || !editor) return null;

  /** La formule est-elle toujours là où on l'a ouverte ? (la note a pu changer entre-temps) */
  const nodeAt = () => {
    const node = editor.state.doc.nodeAt(edit.pos);
    return node && (node.type.name === "inlineMath" || node.type.name === "blockMath") ? node : null;
  };
  const close = () => { setEdit(null); editor.commands.focus(); };
  const remove = () => {
    const node = nodeAt();
    if (node) editor.chain().focus().deleteRange({ from: edit.pos, to: edit.pos + node.nodeSize }).run();
    setEdit(null);
  };
  const save = () => {
    const node = nodeAt();
    if (!latex.trim()) { remove(); return; }
    if (node) {
      editor.chain().focus().command(({ tr }) => { tr.setNodeMarkup(edit.pos, undefined, { ...node.attrs, latex: latex.trim() }); return true; })
        .setTextSelection(edit.pos + node.nodeSize).run();
    }
    setEdit(null);
  };
  // Annuler une formule qu'on vient d'insérer la retire (elle serait vide).
  const cancel = () => { if (!edit.latex.trim()) remove(); else close(); };

  const btn = "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors";
  return (
    <>
      <div className="fixed inset-0 z-[340]" onMouseDown={cancel} />
      <div
        role="dialog"
        aria-label={t("Formule")}
        className="fixed z-[350] w-[380px] bg-panel border border-border rounded-xl shadow-2xl p-3 flex flex-col gap-2"
        style={{ left: at.x, top: at.y }}
      >
        <label className="text-[11px] text-muted" htmlFor="natia-math-input">{t("Formule (LaTeX)")}</label>
        <textarea
          id="natia-math-input"
          ref={inputRef}
          value={latex}
          onChange={(e) => setLatex(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); }
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); save(); }
          }}
          rows={edit.block ? 3 : 2}
          spellCheck={false}
          placeholder="E = mc^2"
          className="w-full resize-y bg-hover border border-border rounded-md px-2.5 py-2 text-xs font-mono text-primary placeholder-muted outline-none focus:border-accent/50"
        />
        <div className="min-h-[44px] max-h-40 overflow-auto rounded-md border border-border/60 bg-base px-3 py-2 text-primary flex items-center justify-center" aria-live="polite">
          <div ref={previewRef} className="natia-math" />
        </div>
        <p className="text-[10px] text-muted">{t("Entrée pour valider · Maj+Entrée pour aller à la ligne · Échap pour annuler")}</p>
        <div className="flex gap-2 justify-end">
          {edit.latex.trim() && (
            <button onClick={remove} className={`${btn} mr-auto text-red-500 hover:bg-red-500/10`}>{t("Supprimer")}</button>
          )}
          <button onClick={cancel} className={`${btn} bg-hover border border-border text-secondary hover:text-primary`}>{t("Annuler")}</button>
          <button onClick={save} className={`${btn} bg-accent hover:bg-accent-hover text-white`}>{t("Valider")}</button>
        </div>
      </div>
    </>
  );
}
