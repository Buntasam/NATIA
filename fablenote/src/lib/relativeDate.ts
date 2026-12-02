import { create } from "zustand";
import { locale, tr } from "../i18n";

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
  if (diff < 6 * 86_400_000) return d.toLocaleDateString(locale(), { weekday: "long" });
  const sameYear = d.getFullYear() === today.getFullYear();
  return d.toLocaleDateString(locale(), sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

/** Date complète, pour l'infobulle. */
export function fullDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(locale(), { dateStyle: "long", timeStyle: "short" });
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
