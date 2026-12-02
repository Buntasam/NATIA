import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { Editor as TiptapEditor } from "@tiptap/react";

// L'éditeur complet de l'application (barre d'outils, barre de mise en forme, recherche,
// sommaire, onglets de note), monté comme dans NATIA : ouvrir des notes, écrire, sélectionner,
// mettre en forme ne doit jamais faire boucler React (bug de la 6.5.0).

const NOTES = {
  a: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "Première", content: "<h1>Titre</h1><p>Bonjour le monde</p><div data-callout=\"tip\"><p>astuce</p></div>", tags: [], folder: null, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z" },
  b: { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", title: "Seconde", content: "<ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><p>Sport 🔁 chaque jour</p></li></ul><table><tbody><tr><td><p>1</p></td></tr></tbody></table>", tags: ["x"], folder: "Travail", created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T11:00:00Z" },
};

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string, args?: { id?: string }) => {
    if (cmd === "get_note") return Object.values(NOTES).find((n) => n.id === args?.id) ?? NOTES.a;
    if (cmd === "related_notes" || cmd === "list_attachments") return [];
    return null;
  }),
  convertFileSrc: (p: string) => p,
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn(), emitTo: vi.fn() }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn(), openPath: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom ne calcule pas de mise en page : positions vides, pas de media queries.
const emptyRect = () => ({ x: 0, y: 0, top: 0, left: 0, bottom: 0, right: 0, width: 0, height: 0, toJSON: () => ({}) }) as DOMRect;
const emptyRects = () => Object.assign([] as DOMRect[], { item: () => null }) as unknown as DOMRectList;
for (const proto of [Range.prototype, Text.prototype as unknown as Range]) {
  if (!proto.getClientRects) proto.getClientRects = emptyRects;
  if (!proto.getBoundingClientRect) proto.getBoundingClientRect = emptyRect;
}
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};
if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({
    matches: false, media: q, onchange: null,
    addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const errors: string[] = [];
const originalError = console.error;

beforeEach(() => {
  errors.length = 0;
  console.error = (...args: unknown[]) => { errors.push(String(args[0])); };
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null; host = null;
  console.error = originalError;
});

const tiptap = () => (document.querySelector(".ProseMirror") as unknown as { editor: TiptapEditor } | null)?.editor;
const key = (k: string, opts: KeyboardEventInit = {}) =>
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, ...opts })); });

describe("éditeur de l'application", () => {
  it("ouvrir, écrire, sélectionner, mettre en forme, chercher, changer de note", async () => {
    const { useStore } = await import("../store");
    const { default: Editor } = await import("./Editor");
    useStore.setState({ notes: Object.values(NOTES), activeNote: NOTES.a });

    host = document.createElement("div");
    document.body.append(host);
    await act(async () => {
      root = createRoot(host!);
      root.render(<Editor />);
    });

    const ed = tiptap();
    expect(ed).toBeTruthy();
    expect(ed!.getHTML()).toContain("Bonjour le monde");

    await act(async () => { ed!.commands.focus("end"); ed!.commands.insertContent(" et salut"); });
    await act(async () => { ed!.commands.setTextSelection({ from: 8, to: 15 }); });
    await act(async () => { ed!.commands.toggleBold(); ed!.commands.toggleHeading({ level: 2 }); });
    key("f", { ctrlKey: true });                    // barre de recherche
    key("O", { ctrlKey: true, shiftKey: true });    // sommaire
    await act(async () => { useStore.setState({ activeNote: NOTES.b }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(tiptap()!.getHTML()).toContain("chaque jour");
    await act(async () => { useStore.setState({ activeNote: NOTES.a }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });

    expect(errors.filter((e) => /Maximum update depth|Erreur de rendu/.test(e))).toEqual([]);
    expect(document.querySelector(".ProseMirror")).not.toBeNull();
  });

  it("menu « / » : Tab passe au titre suivant, Entrée l'applique", async () => {
    const { useStore } = await import("../store");
    const { default: Editor } = await import("./Editor");
    useStore.setState({ notes: Object.values(NOTES), activeNote: { ...NOTES.a, content: "<p></p>" } });
    host = document.createElement("div");
    document.body.append(host);
    await act(async () => { root = createRoot(host!); root.render(<Editor />); });
    const ed = tiptap()!;

    await act(async () => { ed.commands.focus("end"); ed.commands.insertContent("/titre"); });
    const selected = () => document.querySelector("button.bg-accent\\/15")?.textContent ?? "";
    expect(selected()).toMatch(/Titre 1|Heading 1/);
    key("Tab");
    expect(selected()).toMatch(/Titre 2|Heading 2/);
    key("Tab", { shiftKey: true });
    expect(selected()).toMatch(/Titre 1|Heading 1/);
    key("Tab"); key("Enter");
    expect(ed.getHTML()).toMatch(/^<h2>/);
    expect(ed.getHTML()).not.toContain("/titre");
  });
});
