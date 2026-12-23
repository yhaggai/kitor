use tauri::{AppHandle, State};
use crate::models::installed_patch;
use crate::services::{patch_service, registry_service};
use crate::AppState;
use std::path::Path;

#[tauri::command]
pub fn get_registry_artwork() -> Result<std::collections::BTreeMap<String, serde_json::Value>, String> {
    Ok(registry_service::load_registry()?.artwork.unwrap_or_default())
}

#[tauri::command]
pub async fn refresh_patch_registry() -> Result<(), String> {
    crate::services::registry_update_service::refresh().await
}

#[tauri::command]
pub async fn get_patches_for_game(
    game_id: i32,
    state: State<'_, AppState>,
) -> Result<Vec<patch_service::PatchInfo>, String> {
    patch_service::get_patches_for_game(&state.db, game_id).await
}

#[tauri::command]
pub async fn get_all_patches(state: State<'_, AppState>) -> Result<Vec<patch_service::PatchInfo>, String> {
    patch_service::get_all_patches(&state.db).await
}

#[derive(serde::Serialize)]
pub struct CatalogGame {
    translation_beta: bool,
    scummvm_id: String,
    tags: Vec<registry_service::Tag>,
    title: String,
    title_he: Option<String>,
    cover_url: Option<String>,
    steam_app_id: u32,
    platforms: Option<registry_service::Platforms>,
    supports_current_platform: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    added_on: Option<String>,
}

#[tauri::command]
pub fn get_catalog_games_without_patches() -> Result<Vec<CatalogGame>, String> {
    Ok(registry_service::load_registry()?
        .games
        .into_iter()
        .filter(|game| game.discover_without_patch && game.patches.is_empty())
        .filter_map(|game| {
            Some(CatalogGame {
                translation_beta: game.is_translation_beta(),
                supports_current_platform: game.supports_current_platform(),
                platforms: game.platforms,
                tags: game.tags,
                steam_app_id: game.steam_app_id?,
                scummvm_id: game.scummvm_id,
                title: game.title,
                title_he: game.title_he,
                cover_url: game.cover_url,
                added_on: game.added_on,
            })
        })
        .collect())
}

#[tauri::command]
pub async fn download_and_install_patch(
    scummvm_id: String,
    language: String,
    version: String,
    app_handle: AppHandle,
    state: State<'_, AppState>,
    run_id: Option<String>,
    use_installed_steam_build: Option<bool>,
    updates: State<'_, crate::services::app_updates::AppUpdates>,
) -> Result<(), String> {
    let _activity = updates.activity()?;
    use crate::services::diagnostics;
    let target = scummvm_id.clone();
    diagnostics::record(&state.app_data_dir, "patch", &target, "started");
    let result = crate::services::install_cancellation::scope(
        run_id,
        patch_service::download_and_install_patch(
            &state.db,
            scummvm_id,
            language,
            version,
            app_handle,
            state.app_data_dir.clone(),
            use_installed_steam_build.unwrap_or(false),
        ),
    )
    .await;
    diagnostics::record(&state.app_data_dir, "patch", &target, diagnostics::outcome(&result));
    result
}

#[tauri::command]
pub async fn get_installed_patches(
    game_id: i32,
    state: State<'_, AppState>,
) -> Result<Vec<installed_patch::Model>, String> {
    patch_service::get_installed_patches(&state.db, game_id).await
}

#[tauri::command]
pub async fn restore_backup(
    installed_patch_id: i32,
    state: State<'_, AppState>,
    updates: State<'_, crate::services::app_updates::AppUpdates>,
) -> Result<(), String> {
    let _activity = updates.activity()?;
    patch_service::restore_backup(&state.db, installed_patch_id).await
}

#[tauri::command]
pub async fn get_purchase_guide(
    scummvm_id: String,
) -> Result<String, String> {
    let registry = registry_service::load_registry()?;
    
    let game = registry.games
        .iter()
        .find(|g| g.scummvm_id == scummvm_id)
        .ok_or("Game not found in registry")?;
    
    let guide_filename = game.purchase_guide
        .as_ref()
        .ok_or("No purchase guide available")?;
    
    let guide_path = if cfg!(debug_assertions) {
        Path::new("../patches/guides").join(guide_filename)
    } else {
        Path::new("patches/guides").join(guide_filename)
    };
    
    std::fs::read_to_string(&guide_path)
        .map_err(|e| format!("Failed to read guide: {}", e))
}
#[tauri::command]
pub fn get_os() -> String {
    crate::services::patch_lifecycle::platform().to_string()
}

#[tauri::command]
pub async fn open_gog_client(game_id: i64) -> Result<(), String> {
    if game_id <= 0 {
        return Err("Invalid GOG game ID".to_string());
    }
    tauri_plugin_opener::open_url(
        format!("goggalaxy://openGameView/{}", game_id),
        None::<&str>,
    ).map_err(|e| format!("Could not open GOG Galaxy. Make sure it is installed: {}", e))
}

#[tauri::command]
pub async fn open_steam_client(app_id: u32, steam: State<'_, crate::services::steam_service::SteamState>) -> Result<(), String> {
    if app_id == 0 {
        return Err("Invalid Steam app ID".to_string());
    }
    crate::services::steam_service::restore_key(&steam).await;
    tauri_plugin_opener::open_url(
        crate::services::steam_service::game_url(&steam, app_id).await,
        None::<&str>,
    ).map_err(|e| format!("Could not open Steam. Make sure it is installed: {}", e))
}
