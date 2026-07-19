//! Shared data types — mirrored by src/lib/types.ts on the frontend.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SshConfig {
    pub host: String,
    #[serde(default = "default_ssh_port")]
    pub port: u16,
    #[serde(default)]
    pub user: String,
    /// "password" | "key"
    #[serde(default)]
    pub auth_method: String,
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub key_path: Option<String>,
    #[serde(default)]
    pub key_passphrase: Option<String>,
}

fn default_ssh_port() -> u16 {
    22
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionConfig {
    pub id: String,
    pub name: String,
    /// "postgres" | "mysql" | "demo"
    pub engine: String,
    #[serde(default)]
    pub host: String,
    #[serde(default)]
    pub port: u16,
    #[serde(default)]
    pub database: String,
    #[serde(default)]
    pub user: String,
    #[serde(default)]
    pub password: String,
    #[serde(default)]
    pub use_ssh: bool,
    #[serde(default)]
    pub ssh: Option<SshConfig>,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionInfo {
    pub id: String,
    pub user: String,
    pub database: String,
    pub state: String,
    pub duration_s: f64,
    pub query: String,
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MetricsSample {
    pub ts_ms: u64,
    pub latency_ms: f64,
    pub uptime_s: u64,
    pub connections_total: u32,
    pub connections_active: u32,
    pub connections_idle: u32,
    pub max_connections: u32,
    /// Engine's primary throughput: MySQL = questions/s, Postgres = transactions/s.
    pub queries_per_s: f64,
    pub tx_per_s: f64,
    pub rows_read_per_s: f64,
    pub rows_written_per_s: f64,
    /// 0..1; None until two samples exist (rates need a delta).
    pub cache_hit_ratio: Option<f64>,
    pub db_size_bytes: u64,
    pub locks_waiting: u32,
    pub sessions: Vec<SessionInfo>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorStatus {
    /// "connecting" | "running" | "error" | "stopped"
    pub state: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub server_version: Option<String>,
}
