import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { relativeDate } from "../lib/relativeDate";

// Au relancement, aucune note n'est ouverte : l'écran propose de rouvrir la dernière note
// (Entrée) ou d'en créer une nouvelle.

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => null), convertFileSrc: (p: string) => p }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}), emit: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const note = (id: string, title: string, folder: string | null = null) =>
  ({ id, title, tags: [], folder, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z" });

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; });

async function mount() {
  const { default: StartScreen } = await import("./StartScreen");
  host = document.createElement("div");
  document.body.append(host);
  await act(async () => { root = createRoot(host!); root.render(<StartScreen />); });
}

describe("écran de reprise", () => {
  it("propose la dernière note, les suivantes, et Entrée la rouvre", async () => {
    const { useStore } = await import("../store");
    const selectNote = vi.fn(async () => {});
    useStore.setState({
      notes: [note("a", "Courses"), note("b", "Projet", "Travail"), note("c", "Idées")],
      recentNoteIds: ["b", "zz-supprimée"],
      openTabs: ["a", "b"],
      selectNote,
    });
    await mount();
    expect(host!.textContent).toMatch(/Reprendre où vous en étiez|Pick up where you left off/);
    expect(host!.textContent).toContain("Projet");             // la dernière note
    expect(host!.textContent).toContain("Courses");            // un onglet resté ouvert
    expect(host!.textContent).not.toContain("Idées");          // ni récente ni ouverte
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" })); });
    expect(selectNote).toHaveBeenCalledWith("b");
  });

  it("sans note récente : seulement « Nouvelle note »", async () => {
    const { useStore } = await import("../store");
    const createNote = vi.fn(async () => note("n", "Nouvelle note"));
    useStore.setState({ notes: [], recentNoteIds: [], openTabs: [], createNote: createNote as never });
    await mount();
    expect(host!.textContent).toMatch(/Commencez par une note|Start with a note/);
    const btn = [...host!.querySelectorAll("button")].find((b) => /Nouvelle note|New note/.test(b.textContent ?? ""))!;
    act(() => { btn.click(); });
    expect(createNote).toHaveBeenCalled();
  });
});

describe("dates relatives", () => {
  const now = new Date(2026, 11, 2, 15, 0).getTime();
  const at = (d: Date) => d.toISOString();
  it("de « à l'instant » à la date", () => {
    expect(relativeDate(at(new Date(now - 20_000)), now)).toMatch(/à l'instant|just now/);
    expect(relativeDate(at(new Date(now - 5 * 60_000)), now)).toMatch(/5 min/);
    expect(relativeDate(at(new Date(2026, 11, 2, 9, 0)), now)).toMatch(/6 h/);
    expect(relativeDate(at(new Date(2026, 11, 1, 22, 0)), now)).toMatch(/hier|yesterday/);
    expect(relativeDate(at(new Date(2026, 5, 3)), now)).toMatch(/3/);
    expect(relativeDate("pas une date", now)).toBe("");
  });
});
