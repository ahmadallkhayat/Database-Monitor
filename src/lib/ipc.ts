/** Typed wrappers around the Tauri IPC bridge — the only file that
 *  talks to the Rust side directly. */

import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { ConnectionConfig, MetricsSample, MonitorStatus } from "./types";

export function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

// ---- Connection store ------------------------------------------------

export function listConnections(): Promise<ConnectionConfig[]> {
  return invoke("list_connections");
}

export function saveConnection(
  config: ConnectionConfig,
): Promise<ConnectionConfig[]> {
  return invoke("save_connection", { config });
}

export function deleteConnection(id: string): Promise<ConnectionConfig[]> {
  return invoke("delete_connection", { id });
}

/** Resolves with the server version string, rejects with the error text. */
export function testConnection(config: ConnectionConfig): Promise<string> {
  return invoke("test_connection", { config });
}

// ---- Monitoring ------------------------------------------------------

export function startMonitoring(
  config: ConnectionConfig,
  intervalMs: number,
): Promise<void> {
  return invoke("start_monitoring", { config, intervalMs });
}

export function stopMonitoring(): Promise<void> {
  return invoke("stop_monitoring");
}

export function onSample(
  cb: (sample: MetricsSample) => void,
): Promise<UnlistenFn> {
  return listen<MetricsSample>("monitor://sample", (e) => cb(e.payload));
}

export function onStatus(
  cb: (status: MonitorStatus) => void,
): Promise<UnlistenFn> {
  return listen<MonitorStatus>("monitor://status", (e) => cb(e.payload));
}
