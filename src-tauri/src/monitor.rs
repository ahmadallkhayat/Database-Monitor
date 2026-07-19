//! The sampling engine: one background thread per session, pushing
//! `monitor://sample` and `monitor://status` events to the frontend.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter};

use crate::drivers;
use crate::ssh_tunnel::SshTunnel;
use crate::types::{ConnectionConfig, MonitorStatus};

#[derive(Default)]
pub struct MonitorState {
    /// Stop flag of the currently running loop, if any.
    current: Mutex<Option<Arc<AtomicBool>>>,
}

impl MonitorState {
    /// Signal the running loop (if any) to exit. It stops silently — status
    /// events for user-initiated stops are emitted by the command layer, so
    /// a restart can't be clobbered by the old loop's shutdown.
    pub fn stop_current(&self) {
        if let Some(flag) = self.current.lock().unwrap().take() {
            flag.store(true, Ordering::Relaxed);
        }
    }

    pub fn start(&self, app: AppHandle, cfg: ConnectionConfig, interval_ms: u64) {
        let mut guard = self.current.lock().unwrap();
        if let Some(flag) = guard.take() {
            flag.store(true, Ordering::Relaxed);
        }
        let stop = Arc::new(AtomicBool::new(false));
        *guard = Some(stop.clone());
        thread::spawn(move || run_loop(app, cfg, interval_ms.clamp(250, 60_000), stop));
    }
}

pub fn emit_status(
    app: &AppHandle,
    state: &str,
    message: Option<String>,
    server_version: Option<String>,
) {
    let _ = app.emit(
        "monitor://status",
        MonitorStatus {
            state: state.into(),
            message,
            server_version,
        },
    );
}

fn run_loop(app: AppHandle, cfg: ConnectionConfig, interval_ms: u64, stop: Arc<AtomicBool>) {
    emit_status(&app, "connecting", None, None);

    // Keep the tunnel alive for the whole session; dropping it tears it down.
    let mut _tunnel: Option<SshTunnel> = None;
    let (host, port) = if cfg.use_ssh && cfg.engine != "demo" {
        let Some(ssh) = cfg.ssh.clone() else {
            emit_status(&app, "error", Some("SSH is enabled but not configured".into()), None);
            return;
        };
        match SshTunnel::open(&ssh, &cfg.host, cfg.port) {
            Ok(t) => {
                let p = t.local_port;
                _tunnel = Some(t);
                ("127.0.0.1".to_string(), p)
            }
            Err(e) => {
                if !stop.load(Ordering::Relaxed) {
                    emit_status(&app, "error", Some(e), None);
                }
                return;
            }
        }
    } else {
        (cfg.host.clone(), cfg.port)
    };

    let mut driver = drivers::create(&cfg, host, port);
    match driver.connect() {
        Ok(version) => {
            if stop.load(Ordering::Relaxed) {
                return;
            }
            emit_status(&app, "running", None, Some(version));
        }
        Err(e) => {
            if !stop.load(Ordering::Relaxed) {
                emit_status(&app, "error", Some(e), None);
            }
            return;
        }
    }

    loop {
        if stop.load(Ordering::Relaxed) {
            return;
        }
        let started = Instant::now();
        match driver.sample() {
            Ok(sample) => {
                let _ = app.emit("monitor://sample", sample);
            }
            Err(e) => {
                if !stop.load(Ordering::Relaxed) {
                    emit_status(&app, "error", Some(e), None);
                }
                return;
            }
        }

        // Sleep the remainder of the interval, checking the stop flag often.
        let elapsed = started.elapsed().as_millis() as u64;
        let mut remaining = interval_ms.saturating_sub(elapsed);
        while remaining > 0 {
            if stop.load(Ordering::Relaxed) {
                return;
            }
            let step = remaining.min(100);
            thread::sleep(Duration::from_millis(step));
            remaining -= step;
        }
    }
}
