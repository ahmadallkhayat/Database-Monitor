//! Metrics drivers — one implementation per engine behind a common trait.
//! Adding an engine = new module here + one arm in `create`.

mod demo;
mod mysql;
mod postgres;

use crate::types::{ConnectionConfig, MetricsSample};

pub trait Driver: Send {
    /// Open the connection; returns the server version string.
    fn connect(&mut self) -> Result<String, String>;
    /// Take one metrics sample (rates are computed against the previous call).
    fn sample(&mut self) -> Result<MetricsSample, String>;
}

/// `host`/`port` are the effective endpoint — the SSH tunnel's local end
/// when tunneling, the configured address otherwise.
pub fn create(cfg: &ConnectionConfig, host: String, port: u16) -> Box<dyn Driver> {
    match cfg.engine.as_str() {
        "mysql" => Box::new(mysql::MySqlDriver::new(cfg, host, port)),
        "demo" => Box::new(demo::DemoDriver::new()),
        _ => Box::new(postgres::PostgresDriver::new(cfg, host, port)),
    }
}

pub(crate) fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Per-second rate from two counter readings.
pub(crate) fn rate(cur: i64, prev: i64, elapsed_s: f64) -> f64 {
    if elapsed_s <= 0.0 {
        return 0.0;
    }
    ((cur - prev).max(0) as f64 / elapsed_s * 10.0).round() / 10.0
}
