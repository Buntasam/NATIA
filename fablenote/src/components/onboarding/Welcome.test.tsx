import { afterEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { generateHTML, generateJSON } from "@tiptap/core";
import { noteExtensions } from "../editor/extensions";
import { welcomeContent } from "../../lib/welcomeNote";

// Assistant de bienvenue : conditions à accepter, étapes à passer, fin.

const calls: string[] = [];
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (cmd: string) => {
    calls.push(cmd);
    if (cmd === "llm_status") {
      return { engine_installed: false, engine_size: 33e6, recommended: "gemma3-4b", ram_gb: 15.8, gpu: null, models: [{ id: "gemma3-4b", name: "Gemma 3 4B", size: 2.49e9, installed: false }] };
    }
    if (cmd === "detect_cloud_folders") return [];
    if (cmd === "get_backup_config") return [{ enabled: false, dir: "", frequency: "daily", keep: 7, password: "" }, { last: null, error: null }];
    return null;
  }),
}));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn(), save: vi.fn() }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!window.matchMedia) {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;
afterEach(() => { act(() => root?.unmount()); host?.remove(); root = null; host = null; calls.length = 0; });

const button = (label: RegExp) => [...document.querySelectorAll("button")].find((b) => label.test(b.textContent ?? "")) as HTMLButtonElement | undefined;
const click = async (el: Element | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); };

describe("assistant de bienvenue", () => {
  it("conditions obligatoires, puis étapes facultatives jusqu'à la fin", async () => {
    const { default: Welcome } = await import("./Welcome");
    const onDone = vi.fn();
    host = document.createElement("div");
    document.body.append(host);
    await act(async () => { root = createRoot(host!); root.render(<Welcome mode="first" onDone={onDone} />); });

    const accept = button(/Accepter et continuer|Accept and continue/)!;
    expect(accept.disabled).toBe(true);
    await click(document.querySelector('input[type="checkbox"]')!);
    expect(accept.disabled).toBe(false);
    await click(accept);
    expect(calls).toContain("accept_terms");

    await click(button(/^Continuer|^Continue/));          // apparence
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); // infos du PC (llm_status)
    expect(document.body.textContent).toMatch(/Gemma 3 4B/); // IA : modèle conseillé pour ce PC
    await click(button(/^Plus tard|^Later/));              // IA
    await click(button(/^Plus tard|^Later/));              // mot de passe
    await click(button(/^Plus tard|^Later/));              // sauvegarde
    expect(document.body.textContent).toMatch(/Tout est prêt|All set/);
    await click(button(/note vide|empty note/));
    expect(onDone).toHaveBeenCalled();
  });

  it("la note de bienvenue est une note valide, avec ses cases à cocher", () => {
    for (const lang of ["fr", "en"] as const) {
      const { html } = welcomeContent(lang);
      const out = generateHTML(generateJSON(html, noteExtensions()), noteExtensions());
      expect(out.match(/data-type="taskItem"/g)!.length).toBeGreaterThanOrEqual(10);
      expect(out).toContain('data-callout="tip"');
    }
  });
});
