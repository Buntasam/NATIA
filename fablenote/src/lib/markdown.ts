import { calloutType } from "../extensions/Callout";
// ─── Markdown → HTML (léger, sans dépendance) ────────────────────────────────

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Formule dans le texte, à la manière d'Obsidian : « $x^2$ » (pas « 5 $ et 10 $ »). */
const INLINE_MATH = /(^|[^$\w])\$(?=\S)([^$\n]*?\S)\$(?![\w$])/g;
const mathSpan = (latex: string) => `<span data-type="inline-math" data-latex="${escAttr(latex)}">${escAttr(latex)}</span>`;
const mathBlock = (latex: string) => `<div data-type="block-math" data-latex="${escAttr(latex)}">${escAttr(latex)}</div>`;

export function inlineMd(text: string): string {
  // Les formules sont mises de côté : « a*b*c » n'y devient pas de l'italique.
  const math: string[] = [];
  return text
    .replace(INLINE_MATH, (_m, before: string, latex: string) => `${before}\u{E000}${math.push(latex) - 1}\u{E001}`)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/__(.*?)__/g, "<u>$1</u>")
    .replace(/`(.*?)`/g, "<code>$1</code>")
    .replace(/\u{E000}(\d+)\u{E001}/gu, (_m, n: string) => mathSpan(math[Number(n)]));
}

export function markdownToHtml(md: string): string {
  const lines = md.split("\n");
  const result: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.startsWith("```")) {
      // Le langage est gardé : ```mermaid devient un diagramme.
      const lang = line.slice(3).trim().match(/^[\w+-]+/)?.[0] ?? "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      result.push(`<pre><code${lang ? ` class="language-${lang}"` : ""}>${escAttr(codeLines.join("\n"))}</code></pre>`);
      i++;
      continue;
    }

    // Formule en bloc : « $$ » seul sur sa ligne jusqu'au « $$ » suivant, ou « $$x$$ » sur une ligne.
    const oneLine = line.trim().match(/^\$\$(.+)\$\$$/);
    if (oneLine) { result.push(mathBlock(oneLine[1].trim())); i++; continue; }
    if (line.trim() === "$$") {
      const mathLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== "$$") { mathLines.push(lines[i]); i++; }
      result.push(mathBlock(mathLines.join("\n").trim()));
      i++;
      continue;
    }

    if (line.startsWith("# ")) { result.push(`<h1>${inlineMd(line.slice(2))}</h1>`); i++; continue; }
    if (line.startsWith("## ")) { result.push(`<h2>${inlineMd(line.slice(3))}</h2>`); i++; continue; }
    if (line.startsWith("### ")) { result.push(`<h3>${inlineMd(line.slice(4))}</h3>`); i++; continue; }
    if (line.startsWith("#### ")) { result.push(`<h4>${inlineMd(line.slice(5))}</h4>`); i++; continue; }
    if (line.startsWith("---")) { result.push("<hr>"); i++; continue; }

    // Callout Obsidian : « > [!info] Titre » puis des lignes « > … ».
    const callout = line.match(/^>\s*\[!(\w+)\][+-]?\s*(.*)$/);
    if (callout) {
      const body: string[] = callout[2] ? [`<p><strong>${inlineMd(callout[2])}</strong></p>`] : [];
      i++;
      while (i < lines.length && lines[i].startsWith(">")) {
        const text = lines[i].replace(/^>\s?/, "");
        if (text.trim()) body.push(`<p>${inlineMd(text)}</p>`);
        i++;
      }
      result.push(`<div data-callout="${calloutType(callout[1])}">${body.join("") || "<p></p>"}</div>`);
      continue;
    }

    if (line.startsWith("> ")) {
      result.push(`<blockquote><p>${inlineMd(line.slice(2))}</p></blockquote>`);
      i++;
      continue;
    }

    if (line.match(/^[-*] /)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^[-*] /)) {
        items.push(`<li><p>${inlineMd(lines[i].slice(2))}</p></li>`);
        i++;
      }
      result.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (line.match(/^\d+\. /)) {
      const items: string[] = [];
      while (i < lines.length && lines[i].match(/^\d+\. /)) {
        items.push(`<li><p>${inlineMd(lines[i].replace(/^\d+\. /, ""))}</p></li>`);
        i++;
      }
      result.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    if (line.trim() === "") { i++; continue; }

    result.push(`<p>${inlineMd(line)}</p>`);
    i++;
  }

  return result.join("");
}
