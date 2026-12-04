import { tr, type Lang } from "../i18n";
import { isoDate } from "./taskDates";
import { appendTaskToHtml } from "./tasks";
import { resolveTaskShortcuts } from "./taskRepeat";

// Mode réunion : transcription par morceaux, compte rendu par l'IA, puis note.
// Ce module ne contient que du texte (consignes, lecture de la réponse, HTML de la note) :
// l'enregistrement est dans meeting.ts.

/** Un morceau transcrit : début en secondes depuis le lancement, texte. */
export interface Segment { t: number; text: string }

export interface MeetingSummary { summary: string; decisions: string[]; tasks: string[] }

/** Phrases que Whisper « entend » dans le silence ou la musique (génériques de vidéos). */
const HALLUCINATIONS = [
  /sous-titr(age|es|é)/i,
  /amara\.org/i,
  /merci d'avoir regardé/i,
  /abonnez-vous/i,
  /thanks? (you )?for watching/i,
  /subtitles? by/i,
  /^\W*(merci|thank you)\W*$/i,
];

/** Texte d'un morceau, sans les phrases fantômes de Whisper. */
export function cleanSegment(text: string): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return "";
  return HALLUCINATIONS.some((re) => re.test(t)) && t.length < 90 ? "" : t;
}

/** 75 → « 01:15 » ; 3725 → « 1:02:05 ». */
export function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Transcription horodatée, une ligne par morceau. */
export function transcriptText(segments: Segment[]): string {
  return segments.filter((s) => s.text).map((s) => `[${fmtTime(s.t)}] ${s.text}`).join("\n");
}

/** Au-delà, la transcription est résumée par parties (petits modèles locaux : 8 k jetons). */
export const PART_CHARS = 9000;

/** Découpe la transcription en parties d'au plus `max` caractères, entre deux lignes. */
export function splitForSummary(text: string, max = PART_CHARS): string[] {
  const parts: string[] = [];
  let cur = "";
  for (const line of text.split("\n")) {
    if (cur && cur.length + line.length + 1 > max) { parts.push(cur); cur = ""; }
    // Une ligne seule trop longue (morceau sans pause) est coupée net.
    for (let i = 0; i < line.length; i += max) {
      const piece = line.slice(i, i + max);
      if (cur && cur.length + piece.length + 1 > max) { parts.push(cur); cur = ""; }
      cur = cur ? `${cur}\n${piece}` : piece;
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

const FORMAT_FR = `Réponds EXACTEMENT avec ces trois rubriques, dans cet ordre, sans autre texte :
RÉSUMÉ:
(un paragraphe de 3 à 6 phrases)
DÉCISIONS:
- (une décision par ligne ; écris « - aucune » s'il n'y en a pas)
TÂCHES:
- (une action par ligne, commençant par un verbe à l'infinitif, avec la personne concernée si elle est nommée ; si une échéance est donnée, ajoute-la à la fin au format @AAAA-MM-JJ ; écris « - aucune » s'il n'y en a pas)`;

const FORMAT_EN = `Answer EXACTLY with these three sections, in this order, with no other text:
SUMMARY:
(one paragraph of 3 to 6 sentences)
DECISIONS:
- (one decision per line; write "- none" if there are none)
TASKS:
- (one action per line, starting with a verb, with the person in charge if named; if a deadline is given, add it at the end as @YYYY-MM-DD; write "- none" if there are none)`;

export function summarySystem(lang: Lang): string {
  return lang === "en"
    ? "You write clear, factual meeting minutes from an automatic transcript. The transcript may contain recognition errors: fix obvious ones, never invent facts, names or dates."
    : "Tu rédiges des comptes rendus de réunion clairs et factuels à partir d'une transcription automatique. Elle peut contenir des erreurs de reconnaissance : corrige les évidentes, n'invente jamais de faits, de noms ni de dates.";
}

/** Compte rendu d'une transcription assez courte pour être lue d'un coup. */
export function summaryPrompt(transcript: string, lang: Lang, today = new Date()): string {
  const date = isoDate(today);
  return lang === "en"
    ? `Today is ${date}. Here is the transcript of a meeting (timestamps in brackets).\n\n${FORMAT_EN}\n\nTranscript:\n${transcript}`
    : `Nous sommes le ${date}. Voici la transcription d'une réunion (horodatage entre crochets).\n\n${FORMAT_FR}\n\nTranscription :\n${transcript}`;
}

/** Notes sur une partie d'une longue réunion (première passe). */
export function partPrompt(part: string, index: number, total: number, lang: Lang): string {
  return lang === "en"
    ? `Here is part ${index + 1} of ${total} of a meeting transcript. List, as short bullet points, the topics discussed, the decisions made and the actions to do (with the person in charge and the deadline if given). No introduction.\n\nTranscript:\n${part}`
    : `Voici la partie ${index + 1} sur ${total} de la transcription d'une réunion. Liste, en puces courtes, les sujets abordés, les décisions prises et les actions à faire (avec la personne concernée et l'échéance si elles sont données). Pas d'introduction.\n\nTranscription :\n${part}`;
}

/** Compte rendu final à partir des notes de chaque partie (seconde passe). */
export function mergePrompt(notes: string[], lang: Lang, today = new Date()): string {
  const date = isoDate(today);
  const joined = notes.map((n, i) => `--- ${lang === "en" ? "Part" : "Partie"} ${i + 1} ---\n${n.trim()}`).join("\n\n");
  return lang === "en"
    ? `Today is ${date}. Here are notes taken on each part of a meeting, in order. Write the minutes of the whole meeting.\n\n${FORMAT_EN}\n\nNotes:\n${joined}`
    : `Nous sommes le ${date}. Voici des notes prises sur chaque partie d'une réunion, dans l'ordre. Rédige le compte rendu de toute la réunion.\n\n${FORMAT_FR}\n\nNotes :\n${joined}`;
}

/** Titre de rubrique : le mot seul, ou suivi de « : » (avec ou sans # ou gras Markdown). */
const heading = (words: string) => new RegExp(String.raw`^(?:#+\s*)?\**\s*(?:${words})\s*\**\s*(?::|$)\s*\**\s*(.*)$`, "i");
const HEAD = {
  summary: heading("résumé|resume|summary"),
  decisions: heading("décisions?|decisions?"),
  tasks: heading("tâches|taches|tasks|actions?"),
};
const NONE = /^(aucune?|none|néant|rien|n\/a)\.?$/i;
const bullet = (line: string) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*(?:\[[ xX]?\]\s*)?/, "").replace(/\*\*/g, "").trim();

/** Lit la réponse de l'IA. Sans rubriques reconnues, tout le texte devient le résumé. */
export function parseSummary(raw: string): MeetingSummary {
  const out: MeetingSummary = { summary: "", decisions: [], tasks: [] };
  let section: keyof typeof HEAD | null = null;
  const summary: string[] = [];
  let found = false;
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    const trimmed = line.trim();
    const head = (Object.keys(HEAD) as (keyof typeof HEAD)[]).find((k) => HEAD[k].test(trimmed));
    if (head) {
      section = head; found = true;
      const rest = trimmed.match(HEAD[head])![1].trim();
      if (rest) line_(head, rest);
      continue;
    }
    if (!trimmed) continue;
    line_(section, trimmed);
  }
  function line_(sec: keyof typeof HEAD | null, text: string) {
    if (sec === "decisions" || sec === "tasks") {
      const item = bullet(text);
      if (!item || NONE.test(item)) return;
      const list = sec === "decisions" ? out.decisions : out.tasks;
      if (!list.includes(item) && list.length < 30) list.push(item);
    } else {
      summary.push(text);
    }
  }
  out.summary = summary.join(" ").replace(/\s+/g, " ").trim();
  if (!found) out.summary = raw.trim().replace(/\s+/g, " ");
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Titre par défaut : « Réunion du 4 décembre 2026 à 14:30 ». */
export function meetingTitle(start: Date, loc: string): string {
  const day = start.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" });
  const time = start.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
  return tr("Réunion du {day} à {time}", { day, time });
}

/** Contenu de la note : compte rendu (s'il y en a un), puis la transcription horodatée. */
export function meetingHtml(opts: { duration: number; summary: MeetingSummary | null; segments: Segment[]; now?: Date }): string {
  let html = `<p><em>${esc(tr("Durée : {d}", { d: fmtTime(opts.duration) }))}</em></p>`;
  const s = opts.summary;
  if (s) {
    if (s.summary) html += `<h2>${esc(tr("Résumé"))}</h2><p>${esc(s.summary)}</p>`;
    if (s.decisions.length) html += `<h2>${esc(tr("Décisions"))}</h2><ul>${s.decisions.map((d) => `<li><p>${esc(d)}</p></li>`).join("")}</ul>`;
    if (s.tasks.length) {
      html += `<h2>${esc(tr("Tâches"))}</h2>`;
      html = s.tasks.reduce((h, task) => appendTaskToHtml(h, resolveTaskShortcuts(task, opts.now)), html);
    }
  }
  const lines = opts.segments.filter((x) => x.text);
  html += `<h2>${esc(tr("Transcription"))}</h2>`;
  html += lines.length
    ? lines.map((x) => `<p><strong>${fmtTime(x.t)}</strong> ${esc(x.text)}</p>`).join("")
    : `<p><em>${esc(tr("Aucune parole détectée"))}</em></p>`;
  return html;
}
