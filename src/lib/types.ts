/** Shared types — mirrored by the Rust structs in src-tauri/src/types.rs */

export type Engine = "postgres" | "mysql" | "demo";

export type SshAuthMethod = "password" | "key";

export interface SshConfig {
  host: string;
  port: number;
  user: string;
  authMethod: SshAuthMethod;
  password?: string | null;
  keyPath?: string | null;
  keyPassphrase?: string | null;
}

export interface ConnectionConfig {
  id: string;
  name: string;
  engine: Engine;
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  useSsh: boolean;
  ssh?: SshConfig | null;
}

export interface SessionInfo {
  id: string;
  user: string;
  database: string;
  state: string;
  durationS: number;
  query: string;
}

export interface MetricsSample {
  tsMs: number;
  latencyMs: number;
  uptimeS: number;
  connectionsTotal: number;
  connectionsActive: number;
  connectionsIdle: number;
  maxConnections: number;
  /** Engine's primary throughput: MySQL = questions/s, Postgres = transactions/s */
  queriesPerS: number;
  txPerS: number;
  rowsReadPerS: number;
  rowsWrittenPerS: number;
  /** 0..1, null when the engine can't report it yet */
  cacheHitRatio: number | null;
  dbSizeBytes: number;
  locksWaiting: number;
  sessions: SessionInfo[];
}

export type MonitorStateKind =
  | "idle"
  | "connecting"
  | "running"
  | "error"
  | "stopped";

export interface MonitorStatus {
  state: MonitorStateKind;
  message?: string | null;
  serverVersion?: string | null;
}

export const ENGINE_LABEL: Record<Engine, string> = {
  postgres: "PostgreSQL",
  mysql: "MySQL",
  demo: "Demo",
};

export const DEFAULT_PORT: Record<Engine, number> = {
  postgres: 5432,
  mysql: 3306,
  demo: 0,
};

export function emptyConnection(): ConnectionConfig {
  return {
    id: crypto.randomUUID(),
    name: "",
    engine: "postgres",
    host: "localhost",
    port: DEFAULT_PORT.postgres,
    database: "",
    user: "",
    password: "",
    useSsh: false,
    ssh: {
      host: "",
      port: 22,
      user: "",
      authMethod: "password",
      password: "",
      keyPath: "",
      keyPassphrase: "",
    },
  };
}
