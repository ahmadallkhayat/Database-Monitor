mod commands;
mod drivers;
mod monitor;
mod ssh_tunnel;
mod storage;
mod types;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(monitor::MonitorState::default())
        .invoke_handler(tauri::generate_handler![
            commands::list_connections,
            commands::save_connection,
            commands::delete_connection,
            commands::test_connection,
            commands::start_monitoring,
            commands::stop_monitoring
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
