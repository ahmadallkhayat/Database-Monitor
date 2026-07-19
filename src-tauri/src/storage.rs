//! Persists saved connections as JSON in the app's config directory.
//! NOTE: credentials are stored in plain text for now — moving them to the
//! OS credential store (Windows Credential Manager) is a planned follow-up.

use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::types::ConnectionConfig;

fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("config dir: {e}"))?;
    Ok(dir.join("connections.json"))
}

pub fn load(app: &AppHandle) -> Result<Vec<ConnectionConfig>, String> {
    let path = store_path(app)?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| format!("connections.json is corrupt: {e}"))
}

pub fn save_all(app: &AppHandle, list: &[ConnectionConfig]) -> Result<(), String> {
    let path = store_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let raw = serde_json::to_string_pretty(list).map_err(|e| e.to_string())?;
    fs::write(&path, raw).map_err(|e| e.to_string())
}
