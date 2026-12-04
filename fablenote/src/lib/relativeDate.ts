import { create } from "zustand";
import { locale, tr } from "../i18n";

// Créer un Intl.DateTimeFormat coûte cher (toLocaleString en crée un à chaque appel) : avec
// des milliers de notes dans la liste, on garde un formateur par langue et par format.
const formats = new Map<string, Intl.DateTimeFormat>();
function format(kind: "weekday" | "short" | "shortYear" | "full", d: Date): string {
  const loc = locale();
  const key = `${loc}|${kind}`;
  let f = formats.get(key);
  if (!f) {
    const opts: Intl.DateTimeFormatOptions =
      kind === "weekday" ? { weekday: "long" }
      : kind === "short" ? { day: "numeric", month: "short" }
      : kind === "shortYear" ? { day: "numeric", month: "short", year: "numeric" }
      : { dateStyle: "long", timeStyle: "short" };
    f = new Intl.DateTimeFormat(loc, opts);
    formats.set(key, f);
  }
  return f.format(d);
}

/** Date de modification lisible d'un coup d'œil : « à l'instant », « il y a 5 min »,
 *  « il y a 2 h », « hier », le jour de la semaine, puis la date. */
export function relativeDate(iso: string, now = Date.now()): string {
  const d = new Date(iso);
  const t = d.getTime();
  if (Number.isNaN(t)) return "";
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return tr("à l'instant");
  if (min < 60) return tr("il y a {n} min", { n: min });
  const today = new Date(now);
  const sameDay = d.toDateString() === today.toDateString();
  if (sameDay) return tr("il y a {n} h", { n: Math.floor(min / 60) });
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return tr("hier");
  if (diff < 6 * 86_400_000) return format("weekday", d);
  const sameYear = d.getFullYear() === today.getFullYear();
  return format(sameYear ? "short" : "shortYear", d);
}

/** Date complète, pour l'infobulle. */
export function fullDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : format("full", d);
}

/** Horloge partagée, avancée chaque minute : les dates relatives restent justes sans un
 *  minuteur par ligne. */
export const useMinute = create<{ now: number }>(() => ({ now: Date.now() }));
let ticking = false;
export function startMinuteClock() {
  if (ticking || typeof window === "undefined") return;
  ticking = true;
  setInterval(() => useMinute.setState({ now: Date.now() }), 60_000);
}
