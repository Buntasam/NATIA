import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

// Écran de démarrage : à chaque lancement, l'animation du logo attend que l'écran soit peint,
// joue en entier (même si l'app est prête avant), puis s'efface.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLDivElement | null = null;

function setReducedMotion(reduce: boolean) {
  window.matchMedia = ((q: string) => ({ matches: reduce && q.includes("reduce"), media: q })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  setReducedMotion(false);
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
}
const splash = () => host!.firstElementChild as HTMLElement | null;
const advance = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });
const orbitEnd = () => {
  const end = new Event("animationend", { bubbles: true }) as AnimationEvent;
  Object.defineProperty(end, "animationName", { value: "natia-orbit" });
  return act(async () => { splash()!.querySelector(".natia-sat")!.dispatchEvent(end); });
};

describe("écran de démarrage", () => {
  it("l'animation démarre une fois peinte et va jusqu'au bout", async () => {
    await mount();
    const wrapper = () => splash()!.querySelector(".natia-intro")!.parentElement!;
    expect(wrapper().classList.contains("natia-paused")).toBe(true);   // pas encore peint
    await advance(40);                                                     // deux images
    expect(wrapper().classList.contains("natia-paused")).toBe(false);

    // Même si l'app est prête tout de suite, l'écran reste jusqu'à la fin de l'anneau.
    await advance(2000);
    expect(splash()).not.toBeNull();
    expect(splash()!.classList.contains("natia-splash-out")).toBe(false);

    await orbitEnd();
    await advance(250);
    expect(splash()!.classList.contains("natia-splash-out")).toBe(true);
    await advance(350);
    expect(splash()).toBeNull();
  });

  it("rejoue l'animation à chaque lancement", async () => {
    await mount();
    await advance(40);
    await orbitEnd();
    await advance(600);
    expect(splash()).toBeNull();
    act(() => root?.unmount());
    host?.remove();

    await mount();
    expect(splash()!.querySelector(".natia-intro")).not.toBeNull();
  });

  it("sans signal de fin, l'écran s'efface quand même", async () => {
    await mount();
    await advance(40);
    await advance(3000 + 250 + 350);
    expect(splash()).toBeNull();
  });

  it("animations réduites par Windows : logo fixe, puis fondu", async () => {
    setReducedMotion(true);
    await mount();
    expect(splash()!.querySelector(".natia-intro")).toBeNull();
    expect(splash()!.querySelector("svg")).not.toBeNull();
    await advance(600 + 350);
    expect(splash()).toBeNull();
  });
});
