use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use rand::TryRng;
use std::{fs, io::ErrorKind, path::Path};
use tauri::State;

use crate::AppState;

const ID_FILE: &str = "analytics-installation-id";

fn installation_id(dir: &Path) -> std::io::Result<Option<String>> {
    match fs::read_to_string(dir.join(ID_FILE)) {
        Ok(id) => Ok(Some(id)),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error),
    }
}

#[tauri::command]
pub fn analytics_enabled(state: State<'_, AppState>) -> Result<bool, String> {
    installation_id(&state.app_data_dir)
        .map(|id| id.is_some())
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_analytics_enabled(state: State<'_, AppState>, enabled: bool) -> Result<(), String> {
    let path = state.app_data_dir.join(ID_FILE);
    if !enabled {
        return match fs::remove_file(path) {
            Ok(()) => Ok(()),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
            Err(error) => Err(error.to_string()),
        };
    }
    if analytics_enabled(state)? {
        return Ok(());
    }
    let mut bytes = [0; 16];
    rand::rngs::SysRng
        .try_fill_bytes(&mut bytes)
        .map_err(|error| error.to_string())?;
    fs::write(path, URL_SAFE_NO_PAD.encode(bytes)).map_err(|error| error.to_string())
}

#[cfg(not(debug_assertions))]
pub fn record_open(dir: &Path, version: String) {
    use std::time::{Duration, SystemTime, UNIX_EPOCH};

    let Ok(Some(client_id)) = installation_id(dir) else {
        return;
    };
    let Ok(endpoint) = super::contributions::identity::endpoint() else {
        return;
    };
    let Ok(timestamp) = SystemTime::now().duration_since(UNIX_EPOCH) else {
        return;
    };
    tauri::async_runtime::spawn(async move {
        let _ = reqwest::Client::new()
            .post(format!("{endpoint}/analytics/app-open"))
            .timeout(Duration::from_secs(5))
            .json(&serde_json::json!({
                "client_id": client_id,
                "operating_system": std::env::consts::OS,
                "app_version": version,
                "timestamp_micros": timestamp.as_micros() as u64,
            }))
            .send()
            .await;
    });
}
