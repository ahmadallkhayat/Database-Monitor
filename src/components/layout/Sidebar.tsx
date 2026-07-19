import { Activity, Database } from "lucide-react";
import type { Monitor } from "../../hooks/useMonitor";
import { ENGINE_LABEL } from "../../lib/types";
import { StatusDot } from "../ui/Badge";

export type View = "connections" | "dashboard";

const NAV: Array<{ view: View; label: string; icon: typeof Database }> = [
  { view: "connections", label: "Connections", icon: Database },
  { view: "dashboard", label: "Dashboard", icon: Activity },
];

export function Sidebar({
  view,
  onNavigate,
  monitor,
}: {
  view: View;
  onNavigate: (v: View) => void;
  monitor: Monitor;
}) {
  const { status, active } = monitor;

  const footer = (() => {
    if (!active || status.state === "idle") {
      return <span className="text-xs text-ink-3">No active session</span>;
    }
    const dot =
      status.state === "running"
        ? ("good" as const)
        : status.state === "connecting"
          ? ("connecting" as const)
          : status.state === "error"
            ? ("critical" as const)
            : ("idle" as const);
    return (
      <div className="flex items-center gap-2 overflow-hidden">
        <StatusDot state={dot} />
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-ink-2">
            {active.name}
          </div>
          <div className="text-[11px] text-ink-3">
            {ENGINE_LABEL[active.engine]}
          </div>
        </div>
      </div>
    );
  })();

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-border">
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <div className="grid h-7 w-7 place-items-center rounded-md bg-accent-deep">
          <Database size={15} className="text-ink" />
        </div>
        <span className="text-[13px] font-semibold tracking-tight text-ink">
          Database Monitor
        </span>
      </div>

      <nav className="flex-1 space-y-0.5 p-2">
        {NAV.map(({ view: v, label, icon: Icon }) => (
          <button
            key={v}
            type="button"
            onClick={() => onNavigate(v)}
            className={`flex w-full items-center gap-2.5 rounded-control px-2.5 py-2 text-[13px] font-medium transition-colors ${
              view === v
                ? "bg-raised text-ink"
                : "text-ink-3 hover:bg-raised/60 hover:text-ink-2"
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </nav>

      <div className="border-t border-border p-3">{footer}</div>
    </aside>
  );
}
