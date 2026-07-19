import { useEffect, useState } from "react";
import type { ConnectionConfig } from "./lib/types";
import { isTauri, listConnections } from "./lib/ipc";
import { useMonitor } from "./hooks/useMonitor";
import { Sidebar, type View } from "./components/layout/Sidebar";
import { ConnectionsView } from "./features/connections/ConnectionsView";
import { DashboardView } from "./features/dashboard/DashboardView";

function App() {
  const [view, setView] = useState<View>("connections");
  const [connections, setConnections] = useState<ConnectionConfig[]>([]);
  const monitor = useMonitor();

  useEffect(() => {
    if (isTauri()) {
      listConnections().then(setConnections).catch(() => {});
    }
  }, []);

  function connect(c: ConnectionConfig) {
    setView("dashboard");
    void monitor.start(c);
  }

  return (
    <div className="flex h-full flex-col">
      {!isTauri() && (
        <div className="border-b border-warning/30 bg-warning/10 px-4 py-1.5 text-[11px] text-warning">
          Browser preview — the native bridge is unavailable. Run dev.bat for
          the desktop app.
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <Sidebar view={view} onNavigate={setView} monitor={monitor} />
        <main className="min-w-0 flex-1 overflow-hidden">
          {view === "connections" ? (
            <ConnectionsView
              connections={connections}
              setConnections={setConnections}
              onConnect={connect}
            />
          ) : (
            <DashboardView monitor={monitor} />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
