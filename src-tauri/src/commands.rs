use tauri::{AppHandle, State};

use crate::monitor::{emit_status, MonitorState};
use crate::ssh_tunnel::SshTunnel;
use crate::storage;
use crate::types::ConnectionConfig;

#[tauri::command]
pub fn list_connections(app: AppHandle) -> Result<Vec<ConnectionConfig>, String> {
    storage::load(&app)
}

#[tauri::command]
pub fn save_connection(
    app: AppHandle,
    config: ConnectionConfig,
) -> Result<Vec<ConnectionConfig>, String> {
    let mut list = storage::load(&app)?;
    match list.iter_mut().find(|c| c.id == config.id) {
        Some(slot) => *slot = config,
        None => list.push(config),
    }
    storage::save_all(&app, &list)?;
    Ok(list)
}

#[tauri::command]
pub fn delete_connection(app: AppHandle, id: String) -> Result<Vec<ConnectionConfig>, String> {
    let mut list = storage::load(&app)?;
    list.retain(|c| c.id != id);
    storage::save_all(&app, &list)?;
    Ok(list)
}

/// Opens a throwaway connection (tunneling if configured) and returns the
/// server version. Runs on a blocking thread so the UI stays responsive.
#[tauri::command]
pub async fn test_connection(config: ConnectionConfig) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut _tunnel: Option<SshTunnel> = None;
        let (host, port) = if config.use_ssh && config.engine != "demo" {
            let ssh = config
                .ssh
                .clone()
                .ok_or_else(|| "SSH is enabled but not configured".to_string())?;
            let t = SshTunnel::open(&ssh, &config.host, config.port)?;
            let p = t.local_port;
            _tunnel = Some(t);
            ("127.0.0.1".to_string(), p)
        } else {
            (config.host.clone(), config.port)
        };
        let mut driver = crate::drivers::create(&config, host, port);
        driver.connect()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn start_monitoring(
    app: AppHandle,
    state: State<MonitorState>,
    config: ConnectionConfig,
    interval_ms: u64,
) -> Result<(), String> {
    state.start(app, config, interval_ms);
    Ok(())
}

#[tauri::command]
pub fn stop_monitoring(app: AppHandle, state: State<MonitorState>) -> Result<(), String> {
    state.stop_current();
    emit_status(&app, "stopped", None, None);
    Ok(())
}
