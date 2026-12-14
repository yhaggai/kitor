use crate::{
    services::contributions::{self, Contributions, EditorData, Preview, Submission},
    AppState,
};
use std::collections::BTreeMap;
use tauri::State;
fn account_root(app: &AppState, expected: &str) -> Result<std::path::PathBuf, String> {
    let user = contributions::identity::contributor()?;
    if user.id != expected {
        return Err("Account changed. Reopen your draft.".into());
    }
    Ok(app.app_data_dir.join("contributors").join(user.id))
}

#[derive(serde::Deserialize, serde::Serialize)]
pub struct NakdanWord {
    word: String,
    options: Option<Vec<String>>,
}

#[tauri::command]
pub async fn suggest_translation_niqqud(text: String) -> Result<Vec<NakdanWord>, String> {
    if text.trim().is_empty() || text.chars().count() > 8_000 {
        return Err("Invalid translation line length.".into());
    }

    reqwest::Client::new()
        .post("https://nakdan-2-0.loadbalancer.dicta.org.il/api")
        .timeout(std::time::Duration::from_secs(12))
        .json(&serde_json::json!({
            "task": "nakdan",
            "genre": "modern",
            "data": text,
            "addmorph": false,
            "keepqq": false
        }))
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|_| "Could not reach Dicta.")?
        .json()
        .await
        .map_err(|_| "Could not read Dicta suggestions.".into())
}

#[tauri::command]
pub async fn open_translation_draft(
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: Option<String>,
) -> Result<EditorData, String> {
    let config = contributions::csv_text::catalog(catalog_id.as_deref().unwrap_or("drifter"))?;
    let _lock = state.gate.lock().await;
    contributions::open(&account_root(&app, &contributor_id)?, config).await
}
#[tauri::command]
pub async fn save_translation_draft(
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: Option<String>,
    revision: u64,
    edits: BTreeMap<String, String>,
) -> Result<u64, String> {
    let config = contributions::csv_text::catalog(catalog_id.as_deref().unwrap_or("drifter"))?;
    let _lock = state.gate.lock().await;
    contributions::save(
        &account_root(&app, &contributor_id)?,
        config,
        revision,
        edits,
    )
}
#[tauri::command]
pub async fn preview_translation_submission(
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: Option<String>,
) -> Result<Preview, String> {
    let config = contributions::csv_text::catalog(catalog_id.as_deref().unwrap_or("drifter"))?;
    let _lock = state.gate.lock().await;
    contributions::preview(&account_root(&app, &contributor_id)?, config)
}
#[tauri::command]
pub async fn submit_translation_draft(
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: Option<String>,
    revision: u64,
    digest: String,
    email_opt_in: Option<bool>,
) -> Result<Submission, String> {
    let config = contributions::csv_text::catalog(catalog_id.as_deref().unwrap_or("drifter"))?;
    let _lock = state.gate.lock().await;
    let token = contributions::identity::token_for(&contributor_id)?;
    contributions::submit(
        &account_root(&app, &contributor_id)?,
        config,
        revision,
        &digest,
        &token,
        email_opt_in.unwrap_or(false),
    )
    .await
}
#[tauri::command]
pub async fn contribution_bot_status() -> Result<contributions::BotStatus, String> {
    contributions::bot_status().await
}

#[tauri::command]
pub async fn export_translation_csv(
    handle: tauri::AppHandle,
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: String,
) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let config = contributions::csv_text::catalog(&catalog_id)?;
    let csv = {
        let _lock = state.gate.lock().await;
        contributions::export_csv(&account_root(&app, &contributor_id)?, config)?
    };
    tauri::async_runtime::spawn_blocking(move || {
        let Some(file) = handle
            .dialog()
            .file()
            .set_file_name(format!("{catalog_id}.csv"))
            .add_filter("CSV", &["csv"])
            .blocking_save_file()
        else {
            return Ok(false);
        };
        std::fs::write(file.into_path().map_err(|e| e.to_string())?, csv)
            .map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn import_translation_csv(
    app: State<'_, AppState>,
    state: State<'_, Contributions>,
    contributor_id: String,
    catalog_id: String,
    revision: u64,
    csv: String,
) -> Result<(u64, BTreeMap<String, String>), String> {
    let config = contributions::csv_text::catalog(&catalog_id)?;
    let _lock = state.gate.lock().await;
    contributions::import_csv(
        &account_root(&app, &contributor_id)?,
        config,
        revision,
        &csv,
    )
}
