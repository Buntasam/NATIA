// Envoi d'une page, d'une sélection ou d'un lien à NATIA par la messagerie native du navigateur :
// le navigateur lance NATIA (natia.exe) et lui passe le message ; seule cette extension y a droit
// (identifiant fixé par la clé du manifeste). Rien ne passe par internet.

export const HOST = "com.natia.clipper";

/**
 * Exécutée DANS la page (chrome.scripting) : titre, adresse, texte sélectionné et contenu
 * principal, sans menus, publicités ni scripts. Doit rester autonome (aucune variable extérieure).
 */
export function readPage() {
  const absolute = (root) => {
    root.querySelectorAll("a[href]").forEach((a) => { try { a.setAttribute("href", new URL(a.getAttribute("href"), location.href).href); } catch { a.removeAttribute("href"); } });
    return root;
  };
  const clean = (root) => {
    root.querySelectorAll("script,style,noscript,template,iframe,object,embed,nav,aside,footer,form,button,input,select,textarea,svg,canvas,video,audio,dialog,[hidden],[aria-hidden='true'],[role='navigation'],[role='banner'],[role='complementary']").forEach((e) => e.remove());
    return root;
  };
  const sel = window.getSelection();
  let selection = "";
  if (sel && sel.rangeCount && !sel.isCollapsed) {
    const box = document.createElement("div");
    for (let i = 0; i < sel.rangeCount; i++) box.append(sel.getRangeAt(i).cloneContents());
    selection = clean(absolute(box)).innerHTML;
  }
  // Contenu principal : <article>, <main>, sinon le bloc qui contient le plus de paragraphes.
  let root = document.querySelector("article") || document.querySelector("main") || document.querySelector("[role='main']");
  if (!root) {
    let best = document.body, score = 0;
    for (const el of document.querySelectorAll("div, section")) {
      let s = 0;
      for (const p of el.querySelectorAll(":scope > p")) s += p.textContent.length;
      if (s > score) { score = s; best = el; }
    }
    root = best;
  }
  const page = clean(absolute(root.cloneNode(true))).innerHTML;
  return { title: document.title, url: location.href, selection, page };
}

/** Envoie le contenu à NATIA. Réponse : { ok, locked } ou une erreur. */
export function send(clip) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage(HOST, clip, (res) => {
      if (chrome.runtime.lastError) reject(new Error("not-connected"));
      else if (!res || !res.ok) reject(new Error(res?.error || "not-connected"));
      else resolve(res);
    });
  });
}

/** Lit l'onglet `tabId` (page web ordinaire seulement). */
export async function read(tabId) {
  const [result] = await chrome.scripting.executeScript({ target: { tabId }, func: readPage });
  if (!result?.result) throw new Error("cannot-read");
  return result.result;
}

/** Message à envoyer pour `kind` (« page », « selection » ou « link »). */
export function buildClip(kind, data, title) {
  const html = kind === "page" ? data.page : kind === "selection" ? data.selection : "";
  return { kind, title: (title || data.title || data.url).slice(0, 300), url: data.url, html };
}
