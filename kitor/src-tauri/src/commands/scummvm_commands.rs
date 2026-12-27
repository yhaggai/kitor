use std::collections::HashSet;
use std::sync::{LazyLock, Mutex};
use tauri::ipc::{Channel, JavaScriptChannelId};
use tauri::State;
use crate::services::scummvm_service;
use crate::AppState;
use crate::models::game;
use sea_orm::ColumnTrait;

static LAUNCHING_OR_RUNNING: LazyLock<Mutex<HashSet<i32>>> =
    LazyLock::new(|| Mutex::new(HashSet::new()));

struct GameLaunch {
    game_id: i32,
    on_exit: Option<Channel<()>>,
}

impl Drop for GameLaunch {
    fn drop(&mut self) {
        LAUNCHING_OR_RUNNING.lock().unwrap().remove(&self.game_id);
        if let Some(channel) = &self.on_exit {
            let _ = channel.send(());
        }
    }
}

#[tauri::command]
pub async fn launch_game(
    game_id: i32,
    on_exit: Option<JavaScriptChannelId>,
    translation_language: Option<String>,
    webview: tauri::Webview,
    state: State<'_, AppState>,
    app_handle: tauri::AppHandle,
) -> Result<Option<String>, String> {
    use crate::services::diagnostics;
    if !LAUNCHING_OR_RUNNING.lock().unwrap().insert(game_id) {
        return Err("This game is already launching or running.".into());
    }
    let launch = GameLaunch {
        game_id,
        on_exit: on_exit.map(|channel| channel.channel_on(webview)),
    };
    let target = game_id.to_string();
    diagnostics::record(&state.app_data_dir, "launch", &target, "started");
    let result = scummvm_service::launch_game(
        &state.db,
        game_id,
        translation_language,
        &state.app_data_dir,
        &app_handle,
        move || drop(launch),
    )
    .await;
    diagnostics::record(&state.app_data_dir, "launch", &target, diagnostics::outcome(&result));
    result?;
    Ok(crate::services::game_service::record_play(&state.db, game::Column::Id.eq(game_id)).await)
}

#[tauri::command]
pub async fn download_scummvm_binary(
    state: State<'_, AppState>,
    app_handle: tauri::AppHandle,
    run_id: Option<String>,
    updates: State<'_, crate::services::app_updates::AppUpdates>,
) -> Result<(), String> {
    let _activity = updates.activity()?;
    crate::services::install_cancellation::scope(
        run_id,
        scummvm_service::download_scummvm(&state.db, &state.app_data_dir, &app_handle),
    )
    .await
}

#[tauri::command]
pub async fn check_scummvm_status(
    state: State<'_, AppState>,
) -> Result<scummvm_service::ScummVMStatus, String> {
    scummvm_service::check_scummvm_status(&state.db, &state.app_data_dir).await
}

#[tauri::command]
pub async fn uninstall_scummvm(
    state: State<'_, AppState>,
    updates: State<'_, crate::services::app_updates::AppUpdates>,
) -> Result<(), String> {
    let _activity = updates.activity()?;
    scummvm_service::uninstall_scummvm(&state.db, &state.app_data_dir).await
}

#[tauri::command]
pub async fn get_latest_scummvm_version() -> Result<String, String> {
    scummvm_service::get_latest_scummvm_version().await
}

#[tauri::command]
pub async fn open_scummvm(
    state: State<'_, AppState>,
    app_handle: tauri::AppHandle,
) -> Result<(), String> {
    scummvm_service::open_scummvm_app(&state.db, &state.app_data_dir, &app_handle).await
}

#[tauri::command]
pub async fn open_scummvm_folder(
    state: State<'_, AppState>,
) -> Result<(), String> {
    scummvm_service::open_scummvm_folder(&state.app_data_dir).await
}
