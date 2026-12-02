// Animations de sortie et de liste, pour toute l'interface.
//
// React retire un élément d'un coup : pour qu'une fenêtre, un menu ou un message se ferme en
// douceur, on observe le DOM et on remet à sa place, le temps d'un fondu, une copie inerte de
// l'élément qui vient de partir (un « fantôme »). Aucun composant n'a besoin de le savoir.
//
//  - fenêtres, fonds assombris, menus, messages : fondu de sortie (≈ 120 ms) ;
//  - blocs qui se déplient (.natia-expand : dossiers, tags) : se replient à la fermeture ;
//  - lignes « vivantes » ([data-natia-live] : notes de la barre latérale, cartes du Kanban) :
//    une ligne ajoutée se déplie, une ligne supprimée se replie. Seulement quand quelques
//    lignes changent à la fois (pas pendant une recherche ou au chargement de la liste).
//
// Coupé si Windows réduit les animations. Jamais dans l'éditeur (ProseMirror gère son DOM).

const EASE = "cubic-bezier(.22, 1, .36, 1)";
const GHOST = "data-natia-ghost";
const LIVE = "data-natia-live";
/** Au-delà, c'est un changement de liste en bloc (recherche, chargement) : pas d'animation. */
const MAX_LIVE = 3;

type Kind = "fade-modal" | "fade-menu" | "fade-toast" | "collapse";

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const SHADOWS = ["shadow-2xl", "shadow-xl", "shadow-lg"];

function kindOf(el: HTMLElement): Kind | null {
  const c = el.classList;
  if (el.hasAttribute(LIVE) || c.contains("natia-expand")) return "collapse";
  const fixed = c.contains("fixed");
  if (fixed && (el.getAttribute("role") === "status" || el.getAttribute("role") === "alert")) return "fade-toast";
  if (fixed && [...c].some((x) => x.startsWith("bg-black/"))) return "fade-modal";
  if ((fixed || c.contains("absolute")) && SHADOWS.some((s) => c.contains(s))) {
    return c.contains("shadow-2xl") ? "fade-modal" : "fade-menu";
  }
  return null;
}

/** Copie inerte : sans identifiants, sans cadres, avec les valeurs saisies et les dessins. */
function ghostOf(el: HTMLElement): HTMLElement {
  const g = el.cloneNode(true) as HTMLElement;
  g.setAttribute(GHOST, "");
  g.setAttribute("aria-hidden", "true");
  g.setAttribute("inert", "");
  g.removeAttribute(LIVE);
  g.classList.add("natia-ghost");
  g.style.pointerEvents = "none";
  g.querySelectorAll("iframe, embed, object, video, audio").forEach((n) => n.remove());
  g.querySelectorAll("[id]").forEach((n) => { if (!(n instanceof SVGElement)) n.removeAttribute("id"); });
  if (!(g instanceof SVGElement)) g.removeAttribute("id");
  const from = el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
  const to = g.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select");
  from.forEach((src, i) => { const dst = to[i]; if (dst) { dst.value = src.value; if ("checked" in src) (dst as HTMLInputElement).checked = (src as HTMLInputElement).checked; } });
  const canvasFrom = el.querySelectorAll("canvas");
  const canvasTo = g.querySelectorAll("canvas");
  canvasFrom.forEach((src, i) => { try { canvasTo[i]?.getContext("2d")?.drawImage(src, 0, 0); } catch { /* dessin non copiable */ } });
  return g;
}

function play(g: HTMLElement, kind: Kind) {
  let frames: Keyframe[];
  let duration = 120;
  if (kind === "collapse") {
    const h = g.offsetHeight;
    g.style.overflow = "clip";
    frames = [{ height: `${h}px`, opacity: 1 }, { height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", marginBottom: "0px" }];
    duration = 160;
  } else if (kind === "fade-toast") {
    frames = [{ opacity: 1 }, { opacity: 0, translate: "0 6px" }];
  } else if (kind === "fade-menu") {
    frames = [{ opacity: 1 }, { opacity: 0, scale: "0.98", translate: "0 -3px" }];
    duration = 100;
  } else {
    frames = [{ opacity: 1 }, { opacity: 0, scale: "0.98" }];
  }
  const anim = g.animate(frames, { duration, easing: EASE, fill: "forwards" });
  const done = () => g.remove();
  anim.finished.then(done, done);
  // Filet de sécurité : le fantôme ne reste jamais.
  setTimeout(done, duration + 200);
}

function leave(el: HTMLElement, kind: Kind, parent: Node, next: Node | null) {
  if (!parent.isConnected) return;
  const inFlow = kind === "collapse";
  // Dans le flux, le fantôme doit reprendre exactement sa place ; sinon on s'abstient.
  if (inFlow && next && next.parentNode !== parent) return;
  const g = ghostOf(el);
  parent.insertBefore(g, inFlow ? next : next && next.parentNode === parent ? next : null);
  play(g, kind);
}

function enter(el: HTMLElement) {
  const h = el.offsetHeight;
  if (!h) return;
  const prev = el.style.overflow;
  el.style.overflow = "clip";
  const anim = el.animate(
    [{ height: "0px", opacity: 0, paddingTop: "0px", paddingBottom: "0px" }, { height: `${h}px`, opacity: 1 }],
    { duration: 180, easing: EASE },
  );
  const done = () => { el.style.overflow = prev; };
  anim.finished.then(done, done);
}

const isGhost = (n: Node) => n instanceof Element && n.hasAttribute(GHOST);
const inEditor = (n: Node) => (n instanceof Element ? n : n.parentElement)?.closest(".ProseMirror, [contenteditable='true']") != null;

function onMutations(records: MutationRecord[]) {
  if (reduced() || document.hidden) return;
  const removed: { el: HTMLElement; kind: Kind; parent: Node; next: Node | null }[] = [];
  const added: HTMLElement[] = [];
  let liveRemoved = 0;
  for (const r of records) {
    if (r.type !== "childList" || inEditor(r.target)) continue;
    r.removedNodes.forEach((n) => {
      if (!(n instanceof HTMLElement) || isGhost(n) || n.isConnected) return; // déplacé, pas retiré
      const kind = kindOf(n);
      if (!kind) return;
      if (n.hasAttribute(LIVE)) liveRemoved++;
      removed.push({ el: n, kind, parent: r.target, next: r.nextSibling });
    });
    r.addedNodes.forEach((n) => {
      if (n instanceof HTMLElement && !isGhost(n) && n.isConnected && n.hasAttribute(LIVE)) added.push(n);
    });
  }
  for (const x of removed) {
    if (x.el.hasAttribute(LIVE) && liveRemoved > MAX_LIVE) continue;
    leave(x.el, x.kind, x.parent, x.next);
  }
  if (added.length <= MAX_LIVE) added.forEach(enter);
}

let installed = false;
/** À appeler une fois au démarrage de chaque fenêtre. */
export function installMotion() {
  if (installed || typeof MutationObserver === "undefined" || typeof Element.prototype.animate !== "function") return;
  installed = true;
  new MutationObserver(onMutations).observe(document.body, { childList: true, subtree: true });
}
