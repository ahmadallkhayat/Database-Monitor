import type { ReactNode } from "react";
import { Sparkline } from "./Sparkline";

export function StatTile({
  label,
  value,
  sub,
  spark,
}: {
  label: string;
  /** Preformatted display value — proportional figures, per the design system. */
  value: string;
  sub?: ReactNode;
  spark?: number[];
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-ink-3">{label}</div>
          <div className="mt-1 truncate text-2xl font-semibold text-ink">
            {value}
          </div>
          {sub && <div className="mt-1 text-[11px] text-ink-3">{sub}</div>}
        </div>
        {spark && spark.length >= 2 && (
          <div className="shrink-0 pt-1.5">
            <Sparkline values={spark} />
          </div>
        )}
      </div>
    </div>
  );
}
