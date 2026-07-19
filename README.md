# Database Monitor — native desktop app for PostgreSQL & MySQL

A **native Windows desktop application** that connects to PostgreSQL and MySQL databases and streams live performance metrics in real time. Built with Tauri 2, React 19, and Tailwind CSS v4.

- **PostgreSQL** — connections, queries/transactions, cache hit ratio, locks, sessions
- **MySQL** — connections, queries, cache hit ratio, locks, sessions
- **Demo mode** — synthetic data source to explore the dashboard without a real database
- **SSH tunneling** — connect to remote databases through SSH (password or key authentication)

![Stack](https://img.shields.io/badge/Frontend-React_19_·_TypeScript_·_Tailwind_CSS_v4-3b82f6)
![Stack](https://img.shields.io/badge/Backend-Tauri_2_·_Rust-60a5fa)
![Platform](https://img.shields.io/badge/Platform-Windows_11-0078d4)

---

## Features

| Feature | Description |
|---------|-------------|
| **Connection manager** | Save, edit, delete database connection profiles |
| **Live metrics dashboard** | Real-time charts for throughput, connections, row activity, cache hit ratio |
| **Configurable sampling** | Choose between 1s, 2s, or 5s intervals |
| **Time windows** | View the last 1 minute, 5 minutes, or 15 minutes of data |
| **Stat tiles** | At-a-glance numbers for QPS/TPS, active connections, cache hit ratio, lock contention |
| **Session viewer** | See active database sessions with user, database, state, duration, and running query |
| **SSH tunneling** | Connect through SSH with password or private key |
| **Demo data source** | Explore the full dashboard without a real database |

---

## Screenshots

*Connections view* — manage your database connection profiles.

*Dashboard* — real-time charts and metrics for a running monitoring session.

---

## Run it

### Development (native window + hot reload)

Double-click **`dev.bat`** — or run:

```powershell
npm run tauri dev
```

A desktop window opens. Edit anything in `src/` and the UI updates live.

### Build the native installer

Double-click **`build.bat`** — or run:

```powershell
npm run tauri build
```

Output lands in:

| Artifact | Location |
|----------|----------|
| MSI installer | `src-tauri/target/release/bundle/msi/Database Monitor_0.1.0_x64_en-US.msi` |
| NSIS setup .exe | `src-tauri/target/release/bundle/nsis/Database Monitor_0.1.0_x64-setup.exe` |
| Raw executable | `src-tauri/target/release/Database Monitor.exe` |

The first build compiles the Rust dependencies and can take several minutes; later builds are fast.

---

## Prerequisites (already handled on this machine)

To build the native app on a Windows 11 machine you need:

1. **Node.js** — https://nodejs.org
2. **Rust** (rustup) — https://rustup.rs  (`winget install Rustlang.Rustup`)
3. **Microsoft C++ Build Tools** — the MSVC linker + Windows SDK
   (`winget install Microsoft.VisualStudio.2022.BuildTools` with the
   *Desktop development with C++* workload)
4. **WebView2 runtime** — preinstalled on Windows 11

Then, from this folder: `npm install` once, and you're ready.

---

## Project layout

| What | Where |
|------|-------|
| React UI | `src/App.tsx` |
| Dashboard & charts | `src/features/dashboard/` |
| Connection management | `src/features/connections/` |
| UI components | `src/components/ui/`, `src/components/charts/`, `src/components/layout/` |
| Type definitions | `src/lib/types.ts` |
| IPC wrappers (Rust bridge) | `src/lib/ipc.ts` |
| Formatters | `src/lib/format.ts` |
| Monitor hook | `src/hooks/useMonitor.ts` |
| Rust entry / commands | `src-tauri/src/lib.rs`, `src-tauri/src/main.rs` |
| Backend commands | `src-tauri/src/commands.rs` |
| Metrics sampling loop | `src-tauri/src/monitor.rs` |
| DB drivers (Postgres, MySQL, Demo) | `src-tauri/src/drivers/` |
| SSH tunnel | `src-tauri/src/ssh_tunnel.rs` |
| Connection persistence | `src-tauri/src/storage.rs` |
| Type definitions (Rust) | `src-tauri/src/types.rs` |
| App window & bundle config | `src-tauri/tauri.conf.json` |
| Rust dependencies | `src-tauri/Cargo.toml` |

---

## How it works

The **Rust backend** manages all database connections and metrics sampling. When you start a monitoring session, a background thread opens a database connection (optionally through an SSH tunnel) and periodically queries engine-level status tables (`pg_stat_activity`, `pg_stat_bgwriter`, `SHOW GLOBAL STATUS`, etc.). Each sample is emitted as a Tauri event to the frontend.

The **React frontend** listens for these events and renders them as real-time line charts, stat tiles, and a session table. The UI is built with React 19 and Tailwind CSS v4, using `lucide-react` for icons.

```
┌─────────────────────────────────────────────────────────────┐
│  React UI (WebView2)                                        │
│  ┌──────────┐  ┌──────────────────────────────────────────┐ │
│  │ Sidebar  │  │  Dashboard view / Connections view       │ │
│  │          │  │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐       │ │
│  │          │  │  │Tile │ │Tile │ │Tile │ │Tile │       │ │
│  │          │  │  └─────┘ └─────┘ └─────┘ └─────┘       │ │
│  │          │  │  ┌──────────────────┐ ┌────────────────┐ │ │
│  │          │  │  │   Line charts    │ │   Sessions    │ │ │
│  │          │  │  └──────────────────┘ └────────────────┘ │ │
│  └──────────┘  └──────────────────────────────────────────┘ │
│                        ↕ Tauri IPC (events + commands)      │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Rust Backend                                            ││
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐             ││
│  │  │PostgreSQL│  │  MySQL   │  │   Demo   │             ││
│  │  │  driver  │  │  driver  │  │  driver  │             ││
│  │  └──────────┘  └──────────┘  └──────────┘             ││
│  │  ┌──────────────────┐  ┌──────────────────┐           ││
│  │  │  SSH Tunnel      │  │  Sample loop     │           ││
│  │  └──────────────────┘  └──────────────────┘           ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

---

## How the UI talks to Rust

The frontend communicates with the Rust backend through Tauri's IPC bridge:

```ts
// src/lib/ipc.ts
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// Commands (request → response)
const connections = await invoke<ConnectionConfig[]>("list_connections");
await invoke("save_connection", { config });
await invoke("test_connection", { config });
await invoke("start_monitoring", { config, intervalMs: 1000 });

// Events (streaming from backend)
listen<MetricsSample>("monitor://sample", (e) => renderSample(e.payload));
listen<MonitorStatus>("monitor://status", (e) => updateStatus(e.payload));
```

```rust
// src-tauri/src/commands.rs
#[tauri::command]
fn list_connections(app: AppHandle) -> Result<Vec<ConnectionConfig>, String> {
    storage::load(&app)
}

#[tauri::command]
fn start_monitoring(
    app: AppHandle,
    state: State<MonitorState>,
    config: ConnectionConfig,
    interval_ms: u64,
) -> Result<(), String> {
    state.start(app, config, interval_ms);
    Ok(())
}
```

---

## Supported databases

| Engine | Driver (Rust) | Metrics collected |
|--------|---------------|-------------------|
| PostgreSQL | `postgres` crate | TPS, connections (active/idle/total/max), cache hit ratio, locks waiting, rows read/written, database size, uptime, active sessions |
| MySQL | `mysql` crate | QPS, connections (active/idle/total/max), cache hit ratio, locks waiting, rows read/written, database size, uptime, active sessions |
| Demo | Synthetic (built-in) | Generates realistic-looking metrics for dashboard exploration |