# Database Monitor — native Windows app (Tauri + React + Tailwind)

A **native desktop application** for Windows 11, built with:

- **Tauri 2** — Rust core, compiles to a single native `.exe` (no bundled browser, no server)
- **React 19 + TypeScript + Vite** — the user interface
- **Tailwind CSS v4** — styling, via the official `@tailwindcss/vite` plugin
- Renders through the OS **WebView2** runtime (preinstalled on Windows 11)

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
| Tailwind entry / theme | `src/App.css` |
| Vite + Tailwind config | `vite.config.ts` |
| Rust entry / commands | `src-tauri/src/lib.rs`, `src-tauri/src/main.rs` |
| App window & bundle config | `src-tauri/tauri.conf.json` |
| Rust dependencies | `src-tauri/Cargo.toml` |

## How the UI talks to Rust

The **Ping Rust** button calls a Rust command over Tauri's IPC bridge:

```ts
// src/App.tsx
import { invoke } from "@tauri-apps/api/core";
await invoke<string>("greet", { name });
```

```rust
// src-tauri/src/lib.rs
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {name}! You've been greeted from Rust!")
}
```

Add your own `#[tauri::command]` functions and register them in the
`invoke_handler` to expose native capabilities (filesystem, DB drivers, etc.) to the React UI.
