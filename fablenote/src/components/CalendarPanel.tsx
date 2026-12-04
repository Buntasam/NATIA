import { useEffect, useState } from "react";
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Square, X } from "lucide-react";
import EmptyState from "./EmptyState";
import { invoke } from "@tauri-apps/api/core";
import { useStore } from "../store";
import { useLocale, useT } from "../i18n";
import { TaskItem, getAllTasks } from "../lib/tasks";
import { dueOf, withoutDue } from "../lib/taskDates";
import { useDialogFocus } from "../lib/useDialogFocus";

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Jours de la semaine (lundi en premier) dans la langue de l'interface. */
function weekdayNames(loc: string): string[] {
  // 1er janvier 2024 = lundi
  return Array.from({ length: 7 }, (_, i) =>
    capitalize(new Date(2024, 0, 1 + i).toLocaleDateString(loc, { weekday: "short" }).replace(".", "")));
}

function monthName(loc: string, year: number, month: number): string {
  return capitalize(new Date(year, month, 1).toLocaleDateString(loc, { month: "long" }));
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

interface ReminderItem {
  note_id: string;
  note_title: string;
  due_date: string;
  done: boolean;
  text: string;
}

interface Props {
  onClose: () => void;
}

export default function CalendarPanel({ onClose }: Props) {
  const { notes, selectNote, activeNote, createNote, updateNote } = useStore();
  const t = useT();
  const dialogRef = useDialogFocus();
  const loc = useLocale();
  const today = new Date();
  const [view, setView] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date | null>(today);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);

  const year = view.getFullYear();
  const month = view.getMonth();

  useEffect(() => {
    invoke<ReminderItem[]>("get_all_reminders")
      .then(setReminders)
      .catch(() => {});
    getAllTasks().then((all) => setTasks(all.filter((x) => !x.checked && dueOf(x.text)))).catch(() => {});
  }, []);

  // Build calendar grid (Mon-start)
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells: (Date | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= lastDay.getDate(); d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);

  const getKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  // Index notes by date
  const notesByDate: Record<string, typeof notes> = {};
  for (const n of notes) {
    const d = new Date(n.updated_at);
    notesByDate[getKey(d)] = [...(notesByDate[getKey(d)] ?? []), n];
  }

  // Index reminders by date
  const remindersByDate: Record<string, ReminderItem[]> = {};
  for (const r of reminders) {
    if (!r.due_date || r.done) continue;
    const d = new Date(r.due_date);
    if (isNaN(d.getTime())) continue;
    remindersByDate[getKey(d)] = [...(remindersByDate[getKey(d)] ?? []), r];
  }

  // Tâches à faire, par échéance
  const tasksByDate: Record<string, TaskItem[]> = {};
  for (const x of tasks) {
    const [y, m, d] = dueOf(x.text)!.split("-").map(Number);
    const k = getKey(new Date(y, m - 1, d));
    tasksByDate[k] = [...(tasksByDate[k] ?? []), x];
  }
  const selectedTasks = selected ? (tasksByDate[getKey(selected)] ?? []) : [];

  const selectedNotes = selected ? (notesByDate[getKey(selected)] ?? []) : [];
  const selectedReminders = selected ? (remindersByDate[getKey(selected)] ?? []) : [];

  const handleAddReminder = async (date: Date) => {
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T09:00`;
    const title = t("Rappel du {date}", { date: date.toLocaleDateString(loc, { day: "numeric", month: "long" }) });
    const html = `<div data-type="reminder" data-due="${iso}" data-done="false">${t("Rappel")}</div>`;
    try {
      const note = await createNote();
      await updateNote(note.id, title, html, [], null);
      selectNote(note.id);
      onClose();
    } catch {
      // ignore
    }
  };

  return (
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Calendrier")} className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/30" onClick={onClose} />
      <div className="relative z-10 bg-panel border border-border rounded-xl shadow-2xl w-[480px] max-h-[80vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setView(new Date(year, month - 1, 1))}
              aria-label={t("Mois précédent")}
              className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="font-semibold text-primary min-w-32 text-center">
              {monthName(loc, year, month)} {year}
            </span>
            <button
              onClick={() => setView(new Date(year, month + 1, 1))}
              aria-label={t("Mois suivant")}
              className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setView(new Date(today.getFullYear(), today.getMonth(), 1)); setSelected(today); }}
              className="text-xs px-2 py-1 rounded bg-hover text-secondary hover:text-primary transition-colors"
            >
              {t("Aujourd'hui")}
            </button>
            <button onClick={onClose} aria-label={t("Fermer")} className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="px-4 pt-3 shrink-0">
          <div className="grid grid-cols-7 mb-1">
            {weekdayNames(loc).map((d) => (
              <div key={d} className="text-center text-xs font-medium text-muted py-1">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((day, i) => {
              if (!day) return <div key={i} />;
              const key = getKey(day);
              const noteCount = notesByDate[key]?.length ?? 0;
              const remCount = remindersByDate[key]?.length ?? 0;
              const taskCount = tasksByDate[key]?.length ?? 0;
              const isToday = sameDay(day, today);
              const isSel = selected && sameDay(day, selected);
              return (
                <button
                  key={i}
                  onClick={() => setSelected(day)}
                  className={`relative flex flex-col items-center justify-center aspect-square rounded-lg text-sm transition-colors ${
                    isSel
                      ? "bg-accent text-white"
                      : isToday
                      ? "bg-accent/15 text-accent font-semibold"
                      : noteCount > 0 || remCount > 0 || taskCount > 0
                      ? "hover:bg-hover text-primary"
                      : "hover:bg-hover text-muted"
                  }`}
                >
                  {day.getDate()}
                  {/* Dots: blue=notes, orange=reminders */}
                  {(noteCount > 0 || remCount > 0 || taskCount > 0) && (
                    <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {noteCount > 0 && (
                        <span className={`w-1 h-1 rounded-full ${isSel ? "bg-white" : "bg-accent"}`} />
                      )}
                      {remCount > 0 && (
                        <span className={`w-1 h-1 rounded-full ${isSel ? "bg-white" : "bg-orange-400"}`} />
                      )}
                      {taskCount > 0 && (
                        <span className={`w-1 h-1 rounded-full ${isSel ? "bg-white" : "bg-emerald-500"}`} />
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected day content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 border-t border-border mt-3">
          {selected && (
            <>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-muted uppercase tracking-wider">
                  {selected.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}
                </p>
                <button
                  onClick={() => handleAddReminder(selected)}
                  title={t("Créer un rappel ce jour")}
                  className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-hover text-muted hover:text-primary hover:bg-accent/10 hover:text-accent transition-colors"
                >
                  <Bell size={10} />
                  {t("+ Rappel")}
                </button>
              </div>

              {/* Reminders */}
              {selectedReminders.length > 0 && (
                <div className="mb-2 space-y-1">
                  <p className="text-[10px] text-orange-400 uppercase tracking-wider font-medium mb-1">{t("Rappels")}</p>
                  {selectedReminders.map((r, i) => {
                    const due = new Date(r.due_date);
                    const time = due.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
                    return (
                      <button
                        key={i}
                        onClick={() => { selectNote(r.note_id); onClose(); }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-hover transition-colors flex items-start gap-2"
                      >
                        <Bell size={11} className="text-orange-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-primary truncate">{r.text}</p>
                          <p className="text-[10px] text-muted">{time} · {r.note_title}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tâches à faire ce jour */}
              {selectedTasks.length > 0 && (
                <div className="mb-2 space-y-1">
                  <p className="text-[10px] text-emerald-500 uppercase tracking-wider font-medium mb-1">{t("Tâches")}</p>
                  {selectedTasks.map((x) => (
                    <button
                      key={`${x.note_id}:${x.index}`}
                      onClick={() => { selectNote(x.note_id); onClose(); }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-hover transition-colors flex items-start gap-2"
                    >
                      <Square size={11} className="text-emerald-500 shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-primary truncate">{withoutDue(x.text)}</p>
                        <p className="text-[10px] text-muted truncate">{x.note_title}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Notes */}
              {selectedNotes.length === 0 && selectedReminders.length === 0 && selectedTasks.length === 0 ? (
                <EmptyState compact icon={CalendarDays} title={t("Aucune note ni rappel ce jour")} />
              ) : selectedNotes.length > 0 && (
                <>
                  {selectedReminders.length > 0 && (
                    <p className="text-[10px] text-muted uppercase tracking-wider font-medium mb-1">{t("Notes modifiées")}</p>
                  )}
                  <div className="space-y-1">
                    {selectedNotes.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => { selectNote(n.id); onClose(); }}
                        className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                          activeNote?.id === n.id ? "bg-active" : "hover:bg-hover"
                        }`}
                      >
                        <p className="text-sm text-primary truncate">{n.title || t("Sans titre")}</p>
                        {n.folder && (
                          <p className="text-xs text-muted truncate">📁 {n.folder}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Legend */}
        <div className="px-4 py-2 border-t border-border flex items-center gap-3 shrink-0">
          <span className="flex items-center gap-1 text-[10px] text-muted">
            <span className="w-2 h-2 rounded-full bg-accent inline-block" /> {t("Notes")}
          </span>
          <span className="flex items-center gap-1 text-[10px] text-muted">
            <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" /> {t("Rappels")}
          </span>
          <span className="flex items-center gap-1 text-[10px] text-muted">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> {t("Tâches")}
          </span>
        </div>
      </div>
    </div>
  );
}
