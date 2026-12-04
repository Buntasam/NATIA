import { buildClip, read, send } from "./clip.js";

// Menus du clic droit : envoyer la page, la sélection ou un lien.

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "natia-page", title: chrome.i18n.getMessage("menuPage"), contexts: ["page"] });
    chrome.contextMenus.create({ id: "natia-selection", title: chrome.i18n.getMessage("menuSelection"), contexts: ["selection"] });
    chrome.contextMenus.create({ id: "natia-link", title: chrome.i18n.getMessage("menuLink"), contexts: ["link"] });
  });
});

/** Petit retour sur l'icône de l'extension : ✓ ou !. */
function badge(tabId, ok) {
  chrome.action.setBadgeBackgroundColor({ tabId, color: ok ? "#16a34a" : "#dc2626" });
  chrome.action.setBadgeText({ tabId, text: ok ? "✓" : "!" });
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: "" }), 3000);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  try {
    let clip;
    if (info.menuItemId === "natia-link") {
      clip = { kind: "link", title: (info.selectionText || info.linkUrl).slice(0, 300), url: info.linkUrl, html: "" };
    } else {
      const data = await read(tab.id);
      clip = buildClip(info.menuItemId === "natia-selection" ? "selection" : "page", data, data.title);
    }
    await send(clip);
    badge(tab.id, true);
  } catch {
    badge(tab.id, false);
  }
});
