import type { SessionInfo } from "../../lib/types";
import { formatDuration } from "../../lib/format";
import { Card } from "../../components/ui/Card";

export function SessionsTable({ sessions }: { sessions: SessionInfo[] }) {
  return (
    <Card
      title="Active sessions"
      right={
        <span className="text-[11px] text-ink-3">
          {sessions.length} active
        </span>
      }
      bodyClassName="p-0"
    >
      {sessions.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-ink-3">
          No active sessions
        </div>
      ) : (
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full table-fixed text-xs">
            <thead className="sticky top-0 bg-surface">
              <tr className="border-b border-border text-left text-[11px] font-medium text-ink-3">
                <th className="w-16 px-4 py-2">ID</th>
                <th className="w-28 px-2 py-2">User</th>
                <th className="w-28 px-2 py-2">Database</th>
                <th className="w-24 px-2 py-2">State</th>
                <th className="w-20 px-2 py-2 text-right">Duration</th>
                <th className="px-4 py-2">Query</th>
              </tr>
            </thead>
            <tbody style={{ fontVariantNumeric: "tabular-nums" }}>
              {sessions.map((s, i) => (
                <tr
                  key={`${s.id}-${i}`}
                  className="border-b border-border/60 text-ink-2 last:border-0"
                >
                  <td className="truncate px-4 py-2 text-ink-3">{s.id}</td>
                  <td className="truncate px-2 py-2">{s.user || "—"}</td>
                  <td className="truncate px-2 py-2">{s.database || "—"}</td>
                  <td className="truncate px-2 py-2">{s.state || "—"}</td>
                  <td className="px-2 py-2 text-right">
                    {formatDuration(s.durationS)}
                  </td>
                  <td className="px-4 py-2">
                    <div
                      className="truncate font-mono text-[11px] text-ink-3"
                      title={s.query}
                    >
                      {s.query || "—"}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
