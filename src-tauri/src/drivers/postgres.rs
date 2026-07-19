use std::time::{Duration, Instant};

use postgres::{Client, NoTls};

use super::{now_ms, rate, Driver};
use crate::types::{ConnectionConfig, MetricsSample, SessionInfo};

struct Counters {
    xact_total: i64,
    xact_commit: i64,
    blks_read: i64,
    blks_hit: i64,
    tup_read: i64,
    tup_written: i64,
    at: Instant,
}

pub struct PostgresDriver {
    host: String,
    port: u16,
    user: String,
    password: String,
    database: String,
    client: Option<Client>,
    prev: Option<Counters>,
}

impl PostgresDriver {
    pub fn new(cfg: &ConnectionConfig, host: String, port: u16) -> Self {
        Self {
            host,
            port,
            user: cfg.user.clone(),
            password: cfg.password.clone(),
            database: if cfg.database.is_empty() {
                if cfg.user.is_empty() {
                    "postgres".into()
                } else {
                    cfg.user.clone()
                }
            } else {
                cfg.database.clone()
            },
            client: None,
            prev: None,
        }
    }
}

impl Driver for PostgresDriver {
    fn connect(&mut self) -> Result<String, String> {
        let mut pg = postgres::Config::new();
        pg.host(&self.host)
            .port(self.port)
            .user(&self.user)
            .dbname(&self.database)
            .application_name("database-monitor")
            .connect_timeout(Duration::from_secs(10));
        if !self.password.is_empty() {
            pg.password(&self.password);
        }
        let mut client = pg.connect(NoTls).map_err(|e| e.to_string())?;
        let row = client
            .query_one("SELECT current_setting('server_version')", &[])
            .map_err(|e| e.to_string())?;
        let version: String = row.get(0);
        self.client = Some(client);
        self.prev = None;
        Ok(format!("PostgreSQL {version}"))
    }

    fn sample(&mut self) -> Result<MetricsSample, String> {
        let client = self.client.as_mut().ok_or("not connected")?;
        let err = |e: postgres::Error| e.to_string();

        let t0 = Instant::now();
        client.simple_query("SELECT 1").map_err(err)?;
        let latency_ms = t0.elapsed().as_secs_f64() * 1000.0;

        let stats = client
            .query_one(
                "SELECT COALESCE(SUM(xact_commit + xact_rollback), 0)::bigint, \
                        COALESCE(SUM(xact_commit), 0)::bigint, \
                        COALESCE(SUM(blks_read), 0)::bigint, \
                        COALESCE(SUM(blks_hit), 0)::bigint, \
                        COALESCE(SUM(tup_returned + tup_fetched), 0)::bigint, \
                        COALESCE(SUM(tup_inserted + tup_updated + tup_deleted), 0)::bigint \
                 FROM pg_stat_database",
                &[],
            )
            .map_err(err)?;
        let cur = Counters {
            xact_total: stats.get(0),
            xact_commit: stats.get(1),
            blks_read: stats.get(2),
            blks_hit: stats.get(3),
            tup_read: stats.get(4),
            tup_written: stats.get(5),
            at: Instant::now(),
        };

        let act = client
            .query_one(
                "SELECT COUNT(*)::int, \
                        COUNT(*) FILTER (WHERE state = 'active')::int, \
                        COUNT(*) FILTER (WHERE state = 'idle')::int \
                 FROM pg_stat_activity WHERE pid <> pg_backend_pid()",
                &[],
            )
            .map_err(err)?;
        let total: i32 = act.get(0);
        let active: i32 = act.get(1);
        let idle: i32 = act.get(2);

        let max_conn: i32 = client
            .query_one(
                "SELECT setting::int FROM pg_settings WHERE name = 'max_connections'",
                &[],
            )
            .map_err(err)?
            .get(0);

        let db_size: i64 = client
            .query_one("SELECT pg_database_size(current_database())", &[])
            .map_err(err)?
            .get(0);

        let locks: i64 = client
            .query_one("SELECT COUNT(*) FROM pg_locks WHERE NOT granted", &[])
            .map_err(err)?
            .get(0);

        let uptime: f64 = client
            .query_one(
                "SELECT EXTRACT(EPOCH FROM now() - pg_postmaster_start_time())::float8",
                &[],
            )
            .map_err(err)?
            .get(0);

        let sessions = client
            .query(
                "SELECT pid::text, COALESCE(usename, ''), COALESCE(datname, ''), \
                        COALESCE(state, ''), \
                        COALESCE(EXTRACT(EPOCH FROM now() - query_start), 0)::float8, \
                        COALESCE(LEFT(query, 300), '') \
                 FROM pg_stat_activity \
                 WHERE pid <> pg_backend_pid() AND state IS NOT NULL AND state <> 'idle' \
                 ORDER BY 5 DESC LIMIT 50",
                &[],
            )
            .map_err(err)?
            .iter()
            .map(|r| SessionInfo {
                id: r.get(0),
                user: r.get(1),
                database: r.get(2),
                state: r.get(3),
                duration_s: r.get::<_, f64>(4).max(0.0),
                query: r.get(5),
            })
            .collect();

        let mut sample = MetricsSample {
            ts_ms: now_ms(),
            latency_ms: (latency_ms * 100.0).round() / 100.0,
            uptime_s: uptime.max(0.0) as u64,
            connections_total: total.max(0) as u32,
            connections_active: active.max(0) as u32,
            connections_idle: idle.max(0) as u32,
            max_connections: max_conn.max(0) as u32,
            db_size_bytes: db_size.max(0) as u64,
            locks_waiting: locks.max(0) as u32,
            sessions,
            ..Default::default()
        };

        if let Some(prev) = &self.prev {
            let dt = cur.at.duration_since(prev.at).as_secs_f64();
            sample.queries_per_s = rate(cur.xact_total, prev.xact_total, dt);
            sample.tx_per_s = rate(cur.xact_commit, prev.xact_commit, dt);
            sample.rows_read_per_s = rate(cur.tup_read, prev.tup_read, dt);
            sample.rows_written_per_s = rate(cur.tup_written, prev.tup_written, dt);
            let hits = (cur.blks_hit - prev.blks_hit).max(0) as f64;
            let reads = (cur.blks_read - prev.blks_read).max(0) as f64;
            if hits + reads > 0.0 {
                sample.cache_hit_ratio = Some(hits / (hits + reads));
            } else {
                // no block activity in this window — hit ratio is trivially perfect
                sample.cache_hit_ratio = Some(1.0);
            }
        }
        self.prev = Some(cur);

        Ok(sample)
    }
}
