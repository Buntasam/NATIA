import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

// Écran de démarrage : au premier lancement (ou après une mise à jour), l'animation du logo
// attend que l'écran soit peint, joue en entier, puis s'efface ; ensuite, logo fixe et fondu court.

vi.mock("@tauri-apps/api/app", () => ({ getVersion: vi.fn(async () => "6.7.0") }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  vi.resetModules();   // la décision « premier lancement ? » est mémorisée par module
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"] });
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null; host = null;
  vi.useRealTimers();
});

async function mount() {
  const { default: SplashScreen } = await import("./SplashScreen");
  host = document.createElement("div");
  document.body.append(host);
  await act(async () => { root = createRoot(host!); root.render(<SplashScreen />); });
  await act(async () => { await Promise.resolve(); });
}
const splash = () => host!.firstElementChild as HTMLElement | null;
const advance = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });

describe("écran de démarrage", () => {
  it("premier lancement : l'animation démarre une fois peinte et va jusqu'au bout", async () => {
    await mount();
    const wrapper = () => splash()!.querySelector(".natia-intro")!.parentElement!;
    expect(wrapper().classList.contains("natia-paused")).toBe(true);   // pas encore peint
    await advance(40);                                                     // deux images
    expect(wrapper().classList.contains("natia-paused")).toBe(false);

    // Même si l'app met du temps à charger, l'écran reste jusqu'à la fin de l'anneau.
    await advance(2000);
    expect(splash()).not.toBeNull();
    expect(splash()!.classList.contains("natia-splash-out")).toBe(false);
    expect(localStorage.getItem("natia_splash_seen")).toBeNull();

    const end = new Event("animationend", { bubbles: true }) as AnimationEvent;
    Object.defineProperty(end, "animationName", { value: "natia-orbit" });
    await act(async () => { splash()!.querySelector(".natia-sat")!.dispatchEvent(end); });
    await advance(250);
    expect(splash()!.classList.contains("natia-splash-out")).toBe(true);
    await advance(350);
    expect(splash()).toBeNull();
    expect(localStorage.getItem("natia_splash_seen")).toBe("6.7.0");
  });

  it("sans signal de fin, l'écran s'efface quand même", async () => {
    await mount();
    await advance(40);
    await advance(3000 + 250 + 350);
    expect(splash()).toBeNull();
  });

  it("lancements suivants : logo fixe, fondu court", async () => {
    localStorage.setItem("natia_splash_seen", "6.7.0");
    await mount();
    expect(splash()!.querySelector(".natia-intro")).toBeNull();
    expect(splash()!.querySelector("svg")).not.toBeNull();
    await advance(350 + 350);
    expect(splash()).toBeNull();
  });
});
