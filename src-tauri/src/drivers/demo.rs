//! Synthetic data source — exercises the full event pipeline without a
//! real database (like Grafana's TestData). Useful for demos and UI work.

use std::time::Instant;

use super::{now_ms, Driver};
use crate::types::{MetricsSample, SessionInfo};

pub struct DemoDriver {
    start: Instant,
    rng: u64,
}

impl DemoDriver {
    pub fn new() -> Self {
        Self {
            start: Instant::now(),
            rng: now_ms() | 1,
        }
    }

    /// xorshift64* — deterministic, dependency-free noise in [0, 1).
    fn rand(&mut self) -> f64 {
        let mut x = self.rng;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.rng = x;
        (x.wrapping_mul(0x2545F4914F6CDD1D) >> 11) as f64 / (1u64 << 53) as f64
    }
}

const DEMO_QUERIES: &[(&str, &str, &str)] = &[
    ("app", "orders", "SELECT o.id, o.total FROM orders o WHERE o.status = 'pending' ORDER BY o.created_at DESC LIMIT 100"),
    ("app", "orders", "UPDATE inventory SET reserved = reserved + 1 WHERE sku = $1 AND available > 0"),
    ("report", "warehouse", "SELECT date_trunc('hour', ts) AS h, count(*) FROM events GROUP BY 1 ORDER BY 1"),
    ("app", "billing", "INSERT INTO invoices (customer_id, amount, due_at) VALUES ($1, $2, $3) RETURNING id"),
    ("etl", "warehouse", "COPY staging_events FROM STDIN WITH (FORMAT csv)"),
    ("app", "auth", "SELECT u.id, u.email FROM users u JOIN sessions s ON s.user_id = u.id WHERE s.token = $1"),
];

impl Driver for DemoDriver {
    fn connect(&mut self) -> Result<String, String> {
        Ok("Demo engine (synthetic)".into())
    }

    fn sample(&mut self) -> Result<MetricsSample, String> {
        let t = self.start.elapsed().as_secs_f64();

        let qps = 820.0 + 260.0 * (t / 23.0).sin() + 90.0 * (t / 7.0).sin() + self.rand() * 60.0;
        let tx = qps * (0.38 + 0.04 * (t / 31.0).sin());
        let active = (7.0 + 5.0 * (t / 41.0).sin() + self.rand() * 3.0).max(1.0);
        let idle = 18.0 + self.rand() * 5.0;
        let cache = (0.962 + 0.02 * (t / 53.0).sin() + self.rand() * 0.006).clamp(0.0, 1.0);
        let rows_read = qps * (20.0 + 6.0 * (t / 17.0).sin());
        let rows_written = qps * (3.2 + 0.8 * (t / 29.0).sin());
        let locks = if self.rand() > 0.94 {
            (self.rand() * 3.0).ceil() as u32
        } else {
            0
        };

        let n_sessions = 3 + (self.rand() * 4.0) as usize;
        let sessions = (0..n_sessions)
            .map(|i| {
                let (user, db, query) =
                    DEMO_QUERIES[(self.rand() * DEMO_QUERIES.len() as f64) as usize % DEMO_QUERIES.len()];
                SessionInfo {
                    id: (41200 + i as u32 * 7).to_string(),
                    user: user.into(),
                    database: db.into(),
                    state: if i == 0 { "active".into() } else { ["active", "idle in transaction"][(self.rand() * 2.0) as usize % 2].into() },
                    duration_s: (self.rand() * 40.0 * self.rand()).max(0.05),
                    query: query.into(),
                }
            })
            .collect();

        Ok(MetricsSample {
            ts_ms: now_ms(),
            latency_ms: ((0.4 + self.rand() * 0.5) * 100.0).round() / 100.0,
            uptime_s: 86_400 * 12 + t as u64,
            connections_total: (active + idle) as u32,
            connections_active: active as u32,
            connections_idle: idle as u32,
            max_connections: 100,
            queries_per_s: (qps * 10.0).round() / 10.0,
            tx_per_s: (tx * 10.0).round() / 10.0,
            rows_read_per_s: rows_read.round(),
            rows_written_per_s: rows_written.round(),
            cache_hit_ratio: Some(cache),
            db_size_bytes: 5_368_709_120 + (t as u64) * 4096,
            locks_waiting: locks,
            sessions,
        })
    }
}
