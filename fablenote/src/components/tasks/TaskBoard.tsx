import { useRef, useState, type DragEvent } from "react";
import { CalendarClock, CheckSquare, Repeat, Square } from "lucide-react";
import type { TaskItem } from "../../lib/tasks";
import { dueOf, dueStatus, isoDate, withoutDue } from "../../lib/taskDates";
import { repeatOf, withoutRepeat } from "../../lib/taskRepeat";
import { useT } from "../../i18n";

// Vue « Tableau » des tâches : une colonne par échéance, plus « Faites ».
// Glisser une carte dans une colonne change son échéance (ou la coche).

export type Column = "overdue" | "today" | "upcoming" | "none" | "done";
const COLUMNS: Column[] = ["overdue", "today", "upcoming", "none", "done"];
/** Au-delà, la colonne « Faites » n'affiche que les premières. */
const MAX_DONE = 60;

export function columnOf(x: TaskItem, now = new Date()): Column {
  if (x.checked) return "done";
  const s = dueStatus(dueOf(x.text), now);
  return s === "week" || s === "later" ? "upcoming" : s;
}

/** Ce que fait le dépôt d'une carte dans une colonne. */
export function dropAction(x: TaskItem, to: Column, now = new Date()):
  | { kind: "check"; checked: boolean; due?: string | null }
  | { kind: "due"; due: string | null }
  | null {
  const from = columnOf(x, now);
  if (from === to || to === "overdue") return null;
  const today = isoDate(now);
  const tomorrow = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const due = dueOf(x.text);
  const target = to === "today" ? today
    : to === "upcoming" ? (due && due > today ? due : tomorrow)
    : to === "none" ? null
    : undefined;
  if (to === "done") return { kind: "check", checked: true };
  if (from === "done") return { kind: "check", checked: false, due: target };
  return { kind: "due", due: target ?? null };
}

/** Image de glisser : la carte « soulevée » (inclinée, ombrée) au lieu d'une copie plate. */
function liftedDragImage(e: DragEvent<HTMLElement>) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const card = e.currentTarget;
  const rect = card.getBoundingClientRect();
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;top:-1000px;left:-1000px;padding:12px;pointer-events:none";
  const clone = card.cloneNode(true) as HTMLElement;
  clone.style.cssText = `width:${rect.width}px;rotate:2deg;scale:1.03;box-shadow:0 10px 24px rgba(0,0,0,.18)`;
  holder.append(clone);
  document.body.append(holder);
  try { e.dataTransfer.setDragImage(holder, e.clientX - rect.left + 12, e.clientY - rect.top + 12); } catch { /* image par défaut */ }
  setTimeout(() => holder.remove(), 0);
}

export function TaskBoard({ tasks, onToggle, onDrop, onOpen, dueLabel }: {
  tasks: TaskItem[];
  onToggle: (x: TaskItem) => void;
  onDrop: (x: TaskItem, to: Column) => void;
  onOpen: (noteId: string) => void;
  dueLabel: (iso: string) => string;
}) {
  const t = useT();
  const dragged = useRef<TaskItem | null>(null);
  const [over, setOver] = useState<Column | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const TITLES: Record<Column, string> = {
    overdue: t("En retard"), today: t("Aujourd'hui"), upcoming: t("À venir"), none: t("Sans échéance"), done: t("Faites"),
  };
  const ACCENT: Record<Column, string> = {
    overdue: "text-red-500", today: "text-amber-600", upcoming: "text-accent", none: "text-muted", done: "text-green-600",
  };

  const byColumn = new Map<Column, TaskItem[]>(COLUMNS.map((c) => [c, []]));
  for (const x of tasks) byColumn.get(columnOf(x))!.push(x);
  for (const c of ["overdue", "today", "upcoming"] as Column[]) {
    byColumn.get(c)!.sort((a, b) => (dueOf(a.text) ?? "").localeCompare(dueOf(b.text) ?? ""));
  }

  return (
    <div className="flex-1 min-h-0 overflow-x-auto p-3">
      <div className="flex gap-2 h-full min-w-max">
        {COLUMNS.map((col) => {
          const items = byColumn.get(col)!;
          const shown = col === "done" ? items.slice(0, MAX_DONE) : items;
          const canDrop = col !== "overdue";
          return (
            <section
              key={col}
              aria-label={TITLES[col]}
              onDragOver={(e) => { if (canDrop && dragged.current) { e.preventDefault(); setOver(col); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const x = dragged.current;
                dragged.current = null;
                if (x && canDrop) onDrop(x, col);
              }}
              className={`w-56 shrink-0 flex flex-col rounded-lg border transition-[border-color,background-color,box-shadow] duration-150 ${
                over === col ? "border-accent/60 bg-accent/5 ring-2 ring-accent/15" : "border-border bg-base/40"
              }`}
            >
              <p className={`px-3 py-2 text-xs font-semibold ${ACCENT[col]}`}>
                {TITLES[col]} <span className="font-normal text-muted">({items.length})</span>
              </p>
              <div className="flex-1 overflow-y-auto px-2 pb-2 flex flex-col gap-1.5">
                {shown.map((x) => {
                  const due = dueOf(x.text);
                  const repeat = repeatOf(x.text);
                  const cardKey = `${x.note_id}:${x.index}`;
                  return (
                    <div
                      key={cardKey}
                      draggable
                      data-natia-live=""
                      onDragStart={(e) => {
                        dragged.current = x;
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", x.text);
                        liftedDragImage(e);
                        // Après la capture de l'image : la carte d'origine reste en pointillés.
                        requestAnimationFrame(() => setDraggingKey(cardKey));
                      }}
                      onDragEnd={() => { dragged.current = null; setOver(null); setDraggingKey(null); }}
                      className={`group px-2 py-1.5 rounded-md bg-panel border border-border shadow-sm cursor-grab active:cursor-grabbing ${draggingKey === cardKey ? "natia-card-dragging" : ""}`}
                    >
                      <div className="flex items-start gap-1.5">
                        <button
                          role="checkbox"
                          aria-checked={x.checked}
                          onClick={() => onToggle(x)}
                          className={`mt-0.5 shrink-0 ${x.checked ? "text-accent" : "text-muted hover:text-primary"}`}
                        >
                          {x.checked ? <CheckSquare size={13} /> : <Square size={13} />}
                        </button>
                        <span className="text-xs leading-snug break-words min-w-0">
                          <span className={`natia-strike ${x.checked ? "is-done text-muted" : "text-primary"}`}>
                            {withoutRepeat(withoutDue(x.text))}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 pl-5 text-[10px] text-muted min-w-0">
                        {due && <span className="flex items-center gap-0.5 shrink-0"><CalendarClock size={9} />{dueLabel(due)}</span>}
                        {repeat && <span className="flex items-center gap-0.5 shrink-0" title={repeat}><Repeat size={9} /></span>}
                        <button onClick={() => onOpen(x.note_id)} className="truncate hover:text-accent text-left min-w-0">
                          {x.note_title || t("Sans titre")}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {items.length > shown.length && (
                  <p className="text-[10px] text-muted text-center py-1">{t("… et {n} autres", { n: items.length - shown.length })}</p>
                )}
                {items.length === 0 && canDrop && (
                  <p className="text-[10px] text-muted/70 text-center py-3">{t("Glissez une tâche ici")}</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
