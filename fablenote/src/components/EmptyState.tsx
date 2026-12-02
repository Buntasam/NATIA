import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Liste vide, partout la même : une icône, une phrase, au besoin une explication et le
 *  bouton qui mène à l'action utile. `compact` pour les petits panneaux latéraux. */
export default function EmptyState({ icon: Icon, title, hint, action, compact = false }: {
  icon: LucideIcon;
  title: string;
  hint?: ReactNode;
  action?: { label: string; onClick: () => void; shortcut?: string };
  compact?: boolean;
}) {
  if (compact) {
    return (
      <div className="flex items-start gap-2 px-3 py-2.5 text-muted">
        <Icon size={14} className="shrink-0 mt-px opacity-60" />
        <div className="min-w-0">
          <p className="text-xs text-secondary">{title}</p>
          {hint && <p className="text-[11px] leading-relaxed mt-0.5">{hint}</p>}
          {action && (
            <button onClick={action.onClick} className="mt-1.5 text-[11px] text-accent hover:underline">
              {action.label}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="natia-fade flex flex-col items-center justify-center text-center gap-2 py-12 px-6">
      <div className="w-11 h-11 rounded-full bg-hover flex items-center justify-center mb-1">
        <Icon size={20} className="text-muted" />
      </div>
      <p className="text-sm font-medium text-secondary">{title}</p>
      {hint && <p className="text-xs text-muted max-w-xs leading-relaxed">{hint}</p>}
      {action && (
        <button
          onClick={action.onClick}
          className="mt-2 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-accent/40 text-accent text-xs font-medium hover:bg-accent/10 transition-colors"
        >
          {action.label}
          {action.shortcut && <kbd className="text-[10px] text-muted font-normal">{action.shortcut}</kbd>}
        </button>
      )}
    </div>
  );
}
