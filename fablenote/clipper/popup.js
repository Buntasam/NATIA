import { buildClip, read, send } from "./clip.js";

const $ = (id) => document.getElementById(id);
const msg = (key) => chrome.i18n.getMessage(key);
document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = msg(el.dataset.i18n); });
document.documentElement.lang = chrome.i18n.getUILanguage();

const status = (text, kind = "") => { $("status").textContent = text; $("status").className = kind; };
const buttons = ["page", "selection", "link"].map($);

let tab = null;
let data = null;

async function init() {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  $("title").value = tab?.title ?? "";
  try {
    data = await read(tab.id);
    $("title").value = data.title || tab.title || "";
    $("selection").disabled = !data.selection;
    // Du texte est sélectionné : c'est probablement ce qu'on veut envoyer.
    if (data.selection) { $("selection").classList.add("primary"); $("page").classList.remove("primary"); }
  } catch {
    // Page interne du navigateur : seul le lien peut être envoyé.
    data = { title: tab?.title ?? "", url: tab?.url ?? "", selection: "", page: "" };
    $("page").disabled = true;
    $("selection").disabled = true;
    status(msg("cannotRead"));
  }
  $("title").select();
}

async function go(kind) {
  if (kind === "selection" && !data.selection) { status(msg("noSelection"), "error"); return; }
  buttons.forEach((b) => (b.disabled = true));
  status(msg("sending"));
  try {
    await send(buildClip(kind, data, $("title").value.trim()));
    status(msg("sent"), "ok");
    setTimeout(() => window.close(), 1200);
  } catch {
    status(msg("notConnected"), "error");
    buttons.forEach((b) => (b.disabled = false));
  }
}

$("page").addEventListener("click", () => go("page"));
$("selection").addEventListener("click", () => go("selection"));
$("link").addEventListener("click", () => go("link"));
$("title").addEventListener("keydown", (e) => { if (e.key === "Enter") go(data?.selection ? "selection" : "page"); });
init();
