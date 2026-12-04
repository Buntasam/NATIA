import { beforeEach, describe, expect, it } from "vitest";
import { useLang } from "../i18n";
import {
  cleanSegment, fmtTime, meetingHtml, mergePrompt, parseSummary, splitForSummary, summaryPrompt, transcriptText,
} from "./meetingSummary";
import { findCut, rms, RATE } from "./meeting";

describe("mode réunion : découpe de l'audio", () => {
  it("attend 30 secondes avant de couper", () => {
    expect(findCut(new Float32Array(RATE * 29))).toBeNull();
  });

  it("coupe dans le silence entre 20 et 30 secondes", () => {
    const buf = new Float32Array(RATE * 31).map((_, i) => Math.sin(i / 3) * 0.3);
    // Silence à 24 s.
    buf.fill(0, RATE * 24, RATE * 24 + RATE / 5);
    const cut = findCut(buf)!;
    expect(cut / RATE).toBeGreaterThanOrEqual(24);
    expect(cut / RATE).toBeLessThan(24.3);
  });

  it("mesure le volume", () => {
    expect(rms(new Float32Array(100))).toBe(0);
    expect(rms(new Float32Array(100).fill(0.5))).toBeCloseTo(0.5);
  });
});

describe("mode réunion : texte", () => {
  beforeEach(() => useLang.setState({ lang: "fr" }));
  it("écarte les phrases fantômes de Whisper", () => {
    expect(cleanSegment("Sous-titrage Société Radio-Canada")).toBe("");
    expect(cleanSegment("Merci.")).toBe("");
    expect(cleanSegment("  On valide le budget   pour mars. ")).toBe("On valide le budget pour mars.");
  });

  it("formate les horodatages", () => {
    expect(fmtTime(75)).toBe("01:15");
    expect(fmtTime(3725)).toBe("1:02:05");
    expect(transcriptText([{ t: 0, text: "Bonjour" }, { t: 31, text: "Point budget" }])).toBe("[00:00] Bonjour\n[00:31] Point budget");
  });

  it("découpe une longue transcription entre deux lignes", () => {
    const lines = Array.from({ length: 50 }, (_, i) => `[${i}] ${"mot ".repeat(50)}`);
    const parts = splitForSummary(lines.join("\n"), 1000);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 1000)).toBe(true);
    expect(parts.join("\n")).toBe(lines.join("\n"));
    // Une ligne unique trop longue est coupée quand même.
    expect(splitForSummary("x".repeat(2500), 1000).map((p) => p.length)).toEqual([1000, 1000, 500]);
  });

  it("donne la date du jour pour les échéances", () => {
    const today = new Date(2026, 11, 4);
    expect(summaryPrompt("[00:00] Bonjour", "fr", today)).toContain("2026-12-04");
    expect(mergePrompt(["a", "b"], "en", today)).toContain("Part 2");
  });

  it("lit le compte rendu de l'IA", () => {
    const raw = `RÉSUMÉ:
L'équipe a fait le point sur le lancement.
Le budget est validé.

DÉCISIONS:
- Lancer la version 2 en janvier
- **Garder** le prestataire actuel

TÂCHES:
- [ ] Envoyer le devis à Paul @2026-12-10
2. Préparer la démo`;
    expect(parseSummary(raw)).toEqual({
      summary: "L'équipe a fait le point sur le lancement. Le budget est validé.",
      decisions: ["Lancer la version 2 en janvier", "Garder le prestataire actuel"],
      tasks: ["Envoyer le devis à Paul @2026-12-10", "Préparer la démo"],
    });
  });

  it("accepte les titres Markdown, l'anglais et « aucune »", () => {
    const raw = "## Summary\nWe met.\n**Decisions :**\n- none\n### Tasks:\n- Book the room";
    expect(parseSummary(raw)).toEqual({ summary: "We met.", decisions: [], tasks: ["Book the room"] });
  });

  it("garde tout le texte si l'IA ne suit pas le format", () => {
    expect(parseSummary("Une réunion  courte sur le budget.").summary).toBe("Une réunion courte sur le budget.");
  });

  it("construit la note : compte rendu, tâches cochables, transcription", () => {
    const html = meetingHtml({
      duration: 95,
      summary: { summary: "Point <rapide>.", decisions: ["Valider"], tasks: ["Appeler Marc @2026-12-10"] },
      segments: [{ t: 0, text: "Bonjour à tous" }, { t: 30, text: "" }],
      now: new Date(2026, 11, 4),
    });
    expect(html).toContain("01:35");
    expect(html).toContain("<h2>Résumé</h2><p>Point &lt;rapide&gt;.</p>");
    expect(html).toContain('<ul data-type="taskList">');
    expect(html).toContain("Appeler Marc");
    expect(html).toContain("<strong>00:00</strong> Bonjour à tous");
    expect(html.match(/<strong>/g)!.length).toBe(1);
  });

  it("sans IA : seulement la transcription", () => {
    const html = meetingHtml({ duration: 10, summary: null, segments: [] });
    expect(html).not.toContain("Résumé");
    expect(html).toContain("Aucune parole détectée");
  });
});
