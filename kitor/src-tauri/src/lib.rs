use sea_orm::DatabaseConnection;
use std::path::PathBuf;
use tauri::Manager;

mod commands;
mod date_time;
mod db;
mod models;
mod services;

pub struct StartupFailure(&'static str);

pub struct AppState {
    pub db: DatabaseConnection,
    pub app_data_dir: PathBuf,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(services::app_updates::AppUpdates::default())
        .manage(services::contributions::Contributions::default())
        .manage(services::contributions::identity::Identity::default())
        .setup(|app| {
            // macOS title bars follow the native application's appearance.
            app.set_theme(Some(tauri::Theme::Dark));

            let app_data_dir = match app.path().app_data_dir() {
                Ok(path) => path,
                Err(error) => {
                    eprintln!("Failed to get app data directory: {error}");
                    app.manage(StartupFailure("app_data_directory"));
                    return Ok(());
                }
            };

            // Initialize database
            #[cfg(debug_assertions)]
            let setup_started = std::time::Instant::now();
            #[cfg(debug_assertions)]
            eprintln!("[startup] initializing database");
            #[cfg(not(debug_assertions))]
            services::analytics::record_open(&app_data_dir, app.package_info().version.to_string());

            // Initialize database
            #[cfg(debug_assertions)]
            let setup_started = std::time::Instant::now();
            #[cfg(debug_assertions)]
            eprintln!("[startup] initializing database");
            services::registry_service::updates::initialize(&app_data_dir);
            services::registry_service::signed_registry::initialize(&app_data_dir);
            let db = match tauri::async_runtime::block_on(db::init_db(&app_data_dir)) {
                Ok(db) => db,
                Err(error) => {
                    eprintln!("Failed to initialize database: {error}");
                    app.manage(StartupFailure("database_initialization"));
                    return Ok(());
                }
            };

            let mut steam = services::steam_service::SteamState::default();
            steam.session.get_mut().steam_id =
                services::steam_service::load_identity(&app_data_dir);
            app.manage(steam);

            // Store state
            app.manage(AppState { db, app_data_dir });
            #[cfg(debug_assertions)]
            eprintln!(
                "[startup] backend ready after {:?}",
                setup_started.elapsed()
            );

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::contribution_commands::export_translation_csv,
            commands::contribution_commands::import_translation_csv,
            services::analytics::analytics_enabled,
            services::analytics::set_analytics_enabled,
            commands::contribution_commands::export_translation_csv,
            commands::contribution_commands::import_translation_csv,
            commands::contribution_commands::open_translation_draft,
            commands::contribution_commands::suggest_translation_niqqud,
            commands::contribution_commands::save_translation_draft,
            commands::contribution_commands::preview_translation_submission,
            commands::contribution_commands::submit_translation_draft,
            commands::contribution_commands::contribution_bot_status,
            services::contributions::identity::contributor_status,
            services::contributions::identity::contributor_email_preference,
            services::contributions::identity::contributor_sign_in,
            services::contributions::identity::contributor_poll,
            services::contributions::identity::contributor_cancel,
            services::contributions::identity::contributor_sign_out,
            commands::app_update_commands::check_app_update,
            commands::app_update_commands::install_app_update,
            commands::app_update_commands::restart_after_app_update,
            // Game commands
            commands::game_commands::get_all_games,
            commands::game_commands::refresh_game,
            commands::game_commands::open_game_folder,
            commands::game_commands::scan_games,
            commands::game_commands::scan_installed_games,
            commands::game_commands::add_game_manually,
            commands::game_commands::detect_game_in_folder,
            commands::game_commands::remove_game,
            commands::game_commands::get_game_by_id,
            commands::game_commands::get_games_with_patches,
            // ScummVM commands
            commands::scummvm_commands::launch_game,
            commands::scummvm_commands::download_scummvm_binary,
            commands::scummvm_commands::check_scummvm_status,
            commands::scummvm_commands::uninstall_scummvm,
            commands::scummvm_commands::get_latest_scummvm_version,
            commands::scummvm_commands::open_scummvm,
            commands::scummvm_commands::open_scummvm_folder,
            // Patch commands
            commands::patch_commands::get_patches_for_game,
            commands::patch_commands::get_all_patches,
            commands::patch_commands::get_catalog_games_without_patches,
            commands::patch_commands::refresh_patch_registry,
            commands::description_commands::fetch_game_descriptions,
            commands::patch_commands::download_and_install_patch,
            commands::patch_commands::get_installed_patches,
            commands::patch_commands::restore_backup,
            commands::backup_commands::list_game_backups,
            commands::backup_commands::open_backup_folder,
            commands::backup_commands::delete_game_backup,
            commands::backup_commands::game_storage_options,
            commands::backup_commands::open_game_backup_folder,
            commands::backup_commands::uninstall_game,
            commands::patch_commands::get_purchase_guide,
            commands::patch_commands::get_os,
            commands::patch_commands::open_gog_client,
            commands::patch_commands::open_steam_client,
            commands::steam_commands::get_steam_status,
            commands::steam_commands::get_native_steam_status,
            commands::steam_commands::connect_native_steam,
            commands::steam_commands::connect_native_steam_password,
            commands::steam_commands::submit_native_steam_guard,
            commands::steam_commands::cancel_native_steam_login,
            commands::steam_commands::disconnect_native_steam,
            commands::steam_commands::download_steam_windows_game,
            commands::steam_commands::get_steam_download_capabilities,
            commands::steam_commands::set_steam_api_key,
            commands::steam_commands::refresh_steam_library,
            commands::steam_commands::connect_steam,
            commands::steam_commands::disconnect_steam,
            // GOG commands
            commands::gog_commands::login_to_gog,
            commands::gog_commands::complete_gog_login,
            commands::gog_commands::check_gog_auth_status,
            commands::gog_commands::logout_from_gog,
            commands::gog_commands::get_gog_user_games,
            commands::gog_commands::get_gog_game_installers,
            commands::gog_commands::get_gog_install_capabilities,
            commands::gog_commands::install_gog_game,
            services::install_cancellation::begin_game_install,
            services::install_cancellation::cancel_game_install,
            services::install_cancellation::end_game_install,
            commands::gog_commands::get_game_install_root,
            commands::bug_report_commands::save_bug_report,
            commands::bug_report_commands::collect_bug_diagnostics,
            // Window commands
            commands::window_commands::get_startup_failure,
            commands::window_commands::close_splashscreen,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
