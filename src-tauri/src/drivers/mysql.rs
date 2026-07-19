use std::collections::HashMap;
use std::time::Instant;

use mysql::prelude::Queryable;
use mysql::{Conn, OptsBuilder};

use super::{now_ms, rate, Driver};
use crate::types::{ConnectionConfig, MetricsSample, SessionInfo};

struct Counters {
    questions: i64,
    tx: i64,
    pool_reads: i64,
    pool_read_requests: i64,
    rows_read: i64,
    rows_written: i64,
    at: Instant,
}

pub struct MySqlDriver {
    host: String,
    port: u16,
    user: String,
    password: String,
    database: String,
    conn: Option<Conn>,
    prev: Option<Counters>,
}

impl MySqlDriver {
    pub fn new(cfg: &ConnectionConfig, host: String, port: u16) -> Self {
        Self {
            host,
            port,
            user: cfg.user.clone(),
            password: cfg.password.clone(),
            database: cfg.database.clone(),
            conn: None,
            prev: None,
        }
    }
}

fn counter(map: &HashMap<String, String>, key: &str) -> i64 {
    map.get(key).and_then(|v| v.parse::<i64>().ok()).unwrap_or(0)
}

impl Driver for MySqlDriver {
    fn connect(&mut self) -> Result<String, String> {
        let mut opts = OptsBuilder::new()
            .ip_or_hostname(Some(self.host.clone()))
            .tcp_port(self.port)
            .user(Some(self.user.clone()))
            .pass(Some(self.password.clone()));
        if !self.database.is_empty() {
            opts = opts.db_name(Some(self.database.clone()));
        }
        let mut conn = Conn::new(opts).map_err(|e| e.to_string())?;
        let version: String = conn
            .query_first("SELECT VERSION()")
            .map_err(|e| e.to_string())?
            .unwrap_or_default();
        self.conn = Some(conn);
        self.prev = None;
        Ok(format!("MySQL {version}"))
    }

    fn sample(&mut self) -> Result<MetricsSample, String> {
        let conn = self.conn.as_mut().ok_or("not connected")?;
        let err = |e: mysql::Error| e.to_string();

        let t0 = Instant::now();
        conn.query_drop("SELECT 1").map_err(err)?;
        let latency_ms = t0.elapsed().as_secs_f64() * 1000.0;

        let status: Vec<(String, String)> =
            conn.query("SHOW GLOBAL STATUS").map_err(err)?;
        let map: HashMap<String, String> = status.into_iter().collect();
        let cur = Counters {
            questions: counter(&map, "Questions"),
            tx: counter(&map, "Com_commit") + counter(&map, "Com_rollback"),
            pool_reads: counter(&map, "Innodb_buffer_pool_reads"),
            pool_read_requests: counter(&map, "Innodb_buffer_pool_read_requests"),
            rows_read: counter(&map, "Innodb_rows_read"),
            rows_written: counter(&map, "Innodb_rows_inserted")
                + counter(&map, "Innodb_rows_updated")
                + counter(&map, "Innodb_rows_deleted"),
            at: Instant::now(),
        };

        let threads_connected = counter(&map, "Threads_connected");
        let threads_running = counter(&map, "Threads_running");
        let uptime = counter(&map, "Uptime");
        let locks = counter(&map, "Innodb_row_lock_current_waits");

        let max_conn: i64 = conn
            .query_first::<(String, String), _>("SHOW VARIABLES LIKE 'max_connections'")
            .map_err(err)?
            .and_then(|(_, v)| v.parse().ok())
            .unwrap_or(0);

        let db_size: u64 = if self.database.is_empty() {
            conn.query_first(
                "SELECT CAST(COALESCE(SUM(data_length + index_length), 0) AS UNSIGNED) \
                 FROM information_schema.tables",
            )
            .map_err(err)?
            .unwrap_or(0)
        } else {
            conn.exec_first(
                "SELECT CAST(COALESCE(SUM(data_length + index_length), 0) AS UNSIGNED) \
                 FROM information_schema.tables WHERE table_schema = ?",
                (self.database.clone(),),
            )
            .map_err(err)?
            .unwrap_or(0)
        };

        let sessions: Vec<SessionInfo> = conn
            .query_map(
                "SELECT id, IFNULL(user, ''), IFNULL(db, ''), \
                        IFNULL(NULLIF(state, ''), command), IFNULL(time, 0), \
                        IFNULL(LEFT(info, 300), '') \
                 FROM information_schema.processlist \
                 WHERE IFNULL(command, '') NOT IN ('Sleep', 'Daemon', 'Binlog Dump') \
                 ORDER BY time DESC LIMIT 50",
                |(id, user, db, state, time, info): (u64, String, String, String, i64, String)| {
                    SessionInfo {
                        id: id.to_string(),
                        user,
                        database: db,
                        state,
                        duration_s: time.max(0) as f64,
                        query: info,
                    }
                },
            )
            .map_err(err)?;

        let mut sample = MetricsSample {
            ts_ms: now_ms(),
            latency_ms: (latency_ms * 100.0).round() / 100.0,
            uptime_s: uptime.max(0) as u64,
            connections_total: threads_connected.max(0) as u32,
            connections_active: threads_running.max(0) as u32,
            connections_idle: (threads_connected - threads_running).max(0) as u32,
            max_connections: max_conn.max(0) as u32,
            db_size_bytes: db_size,
            locks_waiting: locks.max(0) as u32,
            sessions,
            ..Default::default()
        };

        if let Some(prev) = &self.prev {
            let dt = cur.at.duration_since(prev.at).as_secs_f64();
            sample.queries_per_s = rate(cur.questions, prev.questions, dt);
            sample.tx_per_s = rate(cur.tx, prev.tx, dt);
            sample.rows_read_per_s = rate(cur.rows_read, prev.rows_read, dt);
            sample.rows_written_per_s = rate(cur.rows_written, prev.rows_written, dt);
            let requests = (cur.pool_read_requests - prev.pool_read_requests).max(0) as f64;
            let misses = (cur.pool_reads - prev.pool_reads).max(0) as f64;
            if requests > 0.0 {
                sample.cache_hit_ratio = Some(((requests - misses) / requests).max(0.0));
            } else {
                sample.cache_hit_ratio = Some(1.0);
            }
        }
        self.prev = Some(cur);

        Ok(sample)
    }
}
