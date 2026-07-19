import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center">
      <div className="grid h-11 w-11 place-items-center rounded-card border border-border bg-raised text-ink-3">
        {icon}
      </div>
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {body && <p className="mt-1 max-w-sm text-xs text-ink-3">{body}</p>}
      </div>
      {action}
    </div>
  );
}
