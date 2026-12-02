import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { installMotion } from "./motion";

// jsdom n'anime rien : on simule element.animate() et une hauteur de 20 px par élément.
const animated: { el: Element; frames: Keyframe[] }[] = [];
let finish: (() => void)[] = [];

beforeAll(() => {
  Element.prototype.animate = function (this: Element, frames: Keyframe[] | PropertyIndexedKeyframes | null) {
    animated.push({ el: this, frames: frames as Keyframe[] });
    let resolve!: () => void;
    const finished = new Promise<void>((r) => { resolve = r; });
    finish.push(resolve);
    return { finished } as unknown as Animation;
  } as typeof Element.prototype.animate;
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 20 });
  installMotion();
});
afterEach(() => {
  document.body.innerHTML = "";
  animated.length = 0;
  finish = [];
});

const tick = () => new Promise((r) => setTimeout(r, 0));
const ghosts = () => [...document.querySelectorAll("[data-natia-ghost]")];
function el(html: string): HTMLElement {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

describe("animations de sortie", () => {
  it("une fenêtre qui se ferme laisse un fantôme inerte le temps du fondu", async () => {
    const modal = el(`<div class="fixed inset-0 bg-black/50"><div class="shadow-2xl"><input id="champ"></div></div>`);
    (modal.querySelector("input") as HTMLInputElement).value = "texte saisi";
    document.body.append(modal);
    await tick();
    modal.remove();
    await tick();
    const [g] = ghosts();
    expect(g).toBeTruthy();
    expect(g.hasAttribute("inert")).toBe(true);
    expect(g.querySelector("#champ")).toBeNull();                       // pas d'identifiant en double
    expect((g.querySelector("input") as HTMLInputElement).value).toBe("texte saisi");
    finish.forEach((f) => f());
    await tick();
    expect(ghosts()).toHaveLength(0);
  });

  it("une note supprimée se replie à sa place ; une suppression en bloc ne s'anime pas", async () => {
    const list = el(`<div>${Array.from({ length: 8 }, (_, i) => `<div data-natia-live id="n${i}">note ${i}</div>`).join("")}</div>`);
    document.body.append(list);
    await tick();
    list.querySelector("#n3")!.remove();
    await tick();
    const [g] = ghosts();
    expect(g?.textContent).toBe("note 3");
    expect(g.previousElementSibling?.id).toBe("n2");
    expect(g.nextElementSibling?.id).toBe("n4");
    g.remove();

    ["#n0", "#n1", "#n2", "#n4", "#n5"].forEach((s) => list.querySelector(s)!.remove());
    await tick();
    expect(ghosts()).toHaveLength(0);
  });

  it("une note ajoutée se déplie ; un déplacement ne laisse pas de fantôme", async () => {
    const list = el(`<div><div data-natia-live id="a">a</div><div data-natia-live id="b">b</div></div>`);
    document.body.append(list);
    await tick();
    animated.length = 0;
    const added = el(`<div data-natia-live id="c">c</div>`);
    list.append(added);
    await tick();
    expect(animated.map((a) => a.el)).toEqual([added]);

    list.append(list.querySelector("#a")!);   // déplacé (tri), pas supprimé
    await tick();
    expect(ghosts()).toHaveLength(0);
  });

  it("rien dans l'éditeur, rien pour un élément ordinaire", async () => {
    const editor = el(`<div class="ProseMirror"><div class="absolute shadow-xl">menu</div></div>`);
    const plain = el(`<div class="p-2">texte</div>`);
    document.body.append(editor, plain);
    await tick();
    editor.firstElementChild!.remove();
    plain.remove();
    await tick();
    expect(ghosts()).toHaveLength(0);
  });

  it("un message en bas d'écran et un menu se ferment aussi en fondu", async () => {
    const toast = el(`<div class="fixed bottom-4" role="status">Note supprimée</div>`);
    const host = el(`<div class="relative"><div class="absolute shadow-xl">menu</div></div>`);
    document.body.append(toast, host);
    await tick();
    toast.remove();
    host.firstElementChild!.remove();
    await tick();
    expect(ghosts().map((g) => g.textContent)).toEqual(["Note supprimée", "menu"]);
  });
});
