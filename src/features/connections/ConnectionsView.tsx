import { useState } from "react";
import { Database, Pencil, Play, Plus, Trash2 } from "lucide-react";
import type { ConnectionConfig } from "../../lib/types";
import { ENGINE_LABEL, emptyConnection } from "../../lib/types";
import { deleteConnection, saveConnection } from "../../lib/ipc";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { ConnectionForm } from "./ConnectionForm";

export function ConnectionsView({
  connections,
  setConnections,
  onConnect,
}: {
  connections: ConnectionConfig[];
  setConnections: (list: ConnectionConfig[]) => void;
  onConnect: (c: ConnectionConfig) => void;
}) {
  const [editing, setEditing] = useState<ConnectionConfig | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startNew() {
    setIsNew(true);
    setEditing(emptyConnection());
  }

  async function handleSave(cfg: ConnectionConfig) {
    try {
      setConnections(await saveConnection(cfg));
      setEditing(null);
      setError(null);
    } catch (e) {
      setError(String(e));
    }
  }

  async function handleDelete(c: ConnectionConfig) {
    if (!window.confirm(`Delete connection "${c.name}"?`)) return;
    try {
      setConnections(await deleteConnection(c.id));
      if (editing?.id === c.id) setEditing(null);
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1 overflow-y-auto p-5">
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-base font-semibold text-ink">Connections</h1>
            <Button
              variant="primary"
              icon={<Plus size={14} />}
              onClick={startNew}
            >
              New connection
            </Button>
          </div>

          {error && (
            <div className="mb-4 rounded-card border border-critical/40 bg-critical/10 px-4 py-2.5 text-xs text-critical">
              {error}
            </div>
          )}

          {connections.length === 0 ? (
            <EmptyState
              icon={<Database size={18} />}
              title="No connections yet"
              body="Add a local database, tunnel to a remote one over SSH, or start with the demo data source to explore the dashboard."
              action={
                <Button
                  variant="primary"
                  icon={<Plus size={14} />}
                  onClick={startNew}
                >
                  New connection
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {connections.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-4 rounded-card border border-border bg-surface px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-ink">
                        {c.name}
                      </span>
                      <Badge>{ENGINE_LABEL[c.engine]}</Badge>
                      {c.useSsh && c.engine !== "demo" && (
                        <Badge tone="accent">SSH</Badge>
                      )}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-3">
                      {c.engine === "demo"
                        ? "Synthetic data source"
                        : `${c.user || "—"}@${c.host}:${c.port}${c.database ? ` / ${c.database}` : ""}`}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Pencil size={13} />}
                      onClick={() => {
                        setIsNew(false);
                        setEditing(c);
                      }}
                      aria-label="Edit"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={13} />}
                      className="hover:text-critical"
                      onClick={() => void handleDelete(c)}
                      aria-label="Delete"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<Play size={13} />}
                      onClick={() => onConnect(c)}
                    >
                      Connect
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {editing && (
        <ConnectionForm
          key={editing.id}
          initial={editing}
          isNew={isNew}
          onSave={(c) => void handleSave(c)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
