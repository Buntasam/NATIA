import { dueOf, isoDate, resolveDueShortcut } from "./taskDates";

// Tâches récurrentes : « 🔁 chaque lundi » dans le texte de la tâche. Quand on la coche,
// une copie non cochée est ajoutée juste après, avec l'échéance suivante.
// À la saisie, « @chaque lundi », « @tous les jours », « @toutes les 2 semaines »,
// « @every month »… deviennent « 🔁 … » (plus une première échéance s'il n'y en a pas).

export type RepeatUnit = "day" | "week" | "month" | "year";
export interface RepeatRule { every: number; unit: RepeatUnit; weekday?: number }

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

const WEEKDAYS: Record<string, number> = {
  dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};
const UNITS: Record<string, RepeatUnit> = {
  jour: "day", jours: "day", day: "day", days: "day",
  semaine: "week", semaines: "week", week: "week", weeks: "week",
  mois: "month", month: "month", months: "month",
  an: "year", ans: "year", annee: "year", annees: "year", year: "year", years: "year",
};
const ADJECTIVES: Record<string, RepeatUnit> = {
  quotidien: "day", quotidienne: "day", daily: "day",
  hebdo: "week", hebdomadaire: "week", weekly: "week",
  mensuel: "month", mensuelle: "month", monthly: "month",
  annuel: "year", annuelle: "year", yearly: "year",
};

/** Règle d'une phrase (« chaque lundi », « tous les 2 jours », « every month »), ou null. */
export function parseRule(phrase: string): RepeatRule | null {
  const p = fold(phrase);
  if (p in ADJECTIVES) return { every: 1, unit: ADJECTIVES[p] };
  const m = p.match(/^(?:chaque|tous les|toutes les|every)\s+(?:(\d{1,3})\s+)?([a-z]+)$/);
  if (!m) return null;
  const every = m[1] ? Number(m[1]) : 1;
  if (every < 1) return null;
  const word = m[2];
  if (word in UNITS) return { every, unit: UNITS[word] };
  // « tous les lundis », « every mondays »
  const day = word.replace(/s$/, "");
  if (day in WEEKDAYS && !m[1]) return { every: 1, unit: "week", weekday: WEEKDAYS[day] };
  return null;
}

const REPEAT_RE = /🔁\s?(.+?)(?=\s*(?:📅|@\d{4}-\d{2}-\d{2})|\s*$)/u;

/** Phrase de récurrence d'une tâche (« chaque lundi »), si elle est valable. */
export function repeatOf(text: string): string | null {
  const phrase = text.match(REPEAT_RE)?.[1]?.trim();
  return phrase && parseRule(phrase) ? phrase : null;
}

/** Texte sans la récurrence (pour l'affichage). */
export function withoutRepeat(text: string): string {
  return text.replace(REPEAT_RE, "").replace(/\s{2,}/g, " ").trim();
}

const parseIso = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };

/** Date suivante après `from` (pas le même jour). */
export function step(rule: RepeatRule, from: Date): Date {
  const [y, m, d] = [from.getFullYear(), from.getMonth(), from.getDate()];
  if (rule.weekday !== undefined) {
    const diff = (rule.weekday - from.getDay() + 7) % 7 || 7;
    return new Date(y, m, d + diff);
  }
  if (rule.unit === "day") return new Date(y, m, d + rule.every);
  if (rule.unit === "week") return new Date(y, m, d + 7 * rule.every);
  // Mois et années : même jour, ou le dernier du mois s'il n'existe pas (31 → 30, 29 février → 28).
  const months = rule.unit === "month" ? rule.every : 12 * rule.every;
  const last = new Date(y, m + months + 1, 0).getDate();
  return new Date(y, m + months, Math.min(d, last));
}

/** Prochaine échéance : après l'échéance actuelle (ou aujourd'hui), et forcément après aujourd'hui. */
export function nextDue(phrase: string, due: string | null, today = new Date()): string | null {
  const rule = parseRule(phrase);
  if (!rule) return null;
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let next = step(rule, due ? parseIso(due) : now);
  for (let i = 0; next <= now && i < 5000; i++) next = step(rule, next);
  return isoDate(next);
}

/** Première échéance d'une nouvelle tâche récurrente : aujourd'hui, ou le prochain jour nommé. */
function firstDue(rule: RepeatRule, today: Date): string {
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (rule.weekday !== undefined && now.getDay() !== rule.weekday) return isoDate(step(rule, now));
  return isoDate(now);
}

const SHORTCUT_RE = /@((?:chaque|tous les|toutes les|every)\s+(?:\d{1,3}\s+)?[\p{L}]+|quotidienne?|hebdo(?:madaire)?|mensuelle?|annuelle?|daily|weekly|monthly|yearly)/iu;

/**
 * Raccourcis d'une tâche saisie : récurrence (« @chaque lundi » → « 🔁 chaque lundi »)
 * puis échéance (« @demain » → « 📅 … »). Une tâche récurrente sans date reçoit sa première échéance.
 */
export function resolveTaskShortcuts(text: string, now = new Date()): string {
  const found: { rule: RepeatRule | null } = { rule: null };
  let out = text.replace(SHORTCUT_RE, (whole, phrase: string) => {
    found.rule = parseRule(phrase);
    return found.rule ? `🔁 ${phrase.trim()}` : whole;
  });
  out = resolveDueShortcut(out, now);
  if (found.rule && !dueOf(out)) out = `${out} 📅 ${firstDue(found.rule, now)}`;
  return out;
}
