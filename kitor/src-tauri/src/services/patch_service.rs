use crate::models::installed_patch;
use crate::services::{download_service, patch_lifecycle, registry_service};
use sea_orm::*;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use tauri::Emitter;

// Serialize lifecycle operations through database recording as well as file writes.
pub(crate) static PATCH_OPERATION: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

// Patch representation for API responses
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatchInfo {
    pub scummvm_id: String,
    pub game_title: String,
    pub title_he: Option<String>,
    pub language: String,
    pub version: String,
    pub author: String,
    pub download_url: String,
    pub source_type: registry_service::CatalogSourceType,
    pub checksum: Option<String>,
    pub file_size: Option<i64>,
    pub description: String,
    pub filename: Option<String>,
    pub post_install_script: Option<registry_service::PostInstallScript>,
    pub cover_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artwork: Option<serde_json::Value>,
    pub gog_id: Option<i64>,
    pub steam_app_id: Option<u32>,
    pub gog_installer_path: Option<String>,
    pub add_to_cart_url: Option<String>,
    pub platforms: Option<registry_service::Platforms>,
    pub supports_current_platform: bool,
    #[serde(default)]
    pub tags: Vec<registry_service::Tag>,
    #[serde(default)]
    pub translation_beta: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub added_on: Option<String>,
}

pub(super) fn patches_for_installation<'a>(
    definition: &'a registry_service::GameDefinition,
    target: &Path,
    installed: &[installed_patch::Model],
) -> Vec<&'a registry_service::PatchDefinition> {
    definition.patches_for_target(target, installed.iter()
        .filter(|patch| patch.status == "active")
        .filter_map(|patch| patch.backup_path.as_deref()))
}

pub async fn get_patches_for_game(
    db: &DatabaseConnection,
    game_id: i32,
) -> Result<Vec<PatchInfo>, String> {
    // Get game from DB to find its scummvm_id
    let game = crate::models::game::Entity::find_by_id(game_id)
        .one(db)
        .await
        .map_err(|e| format!("Database error: {}", e))?
        .ok_or("Game not found")?;

    // Load patches from registry for this game
    let registry = registry_service::load_registry()?;

    let game_def = registry
        .games
        .into_iter()
        .find(|g| g.scummvm_id == game.scummvm_id)
        .ok_or("Game not found in registry")?;

    let translation_beta = game_def.is_translation_beta();
    let installed = if game_def.patches.iter().any(|patch| !patch.fingerprints().is_empty()) {
        reconcile_patches(db, &game, &game_def.behavior, false).await?
    } else {
        Vec::new()
    };
    let target = game_def.behavior.install_target(Path::new(&game.install_path))?;
    let patches: Vec<PatchInfo> = patches_for_installation(&game_def, &target, &installed)
        .into_iter()
        .cloned()
        .map(|p| PatchInfo {
            scummvm_id: game_def.scummvm_id.clone(),
            game_title: game_def.title.clone(),
            title_he: game_def.title_he.clone(),
            language: p.language,
            version: p.version,
            author: p.author,
            download_url: p.download_url,
            source_type: p.source_type.into(),
            checksum: p.checksum,
            file_size: p.file_size,
            description: p.description,
            filename: p.filename,
            post_install_script: p.post_install_script,
            cover_url: game_def.cover_url.clone(),
            artwork: game_def.artwork.clone(),
            steam_app_id: game_def.steam_app_id,
            gog_id: game_def.gog.as_ref().map(|g| g.id),
            gog_installer_path: game_def
                .gog
                .as_ref()
                .and_then(|g| g.installers.as_ref())
                .and_then(|i| i.first().map(|inst| inst.path.clone())),
            add_to_cart_url: game_def.add_to_cart_url.clone(),
            platforms: game_def.platforms.clone(),
            supports_current_platform: game_def.supports_current_platform(),
            tags: game_def.tags.clone(),
            translation_beta,
            added_on: game_def.added_on.clone(),
        })
        .collect();

    Ok(patches)
}

fn store_catalog_entry(game: &registry_service::GameDefinition) -> PatchInfo {
    PatchInfo {
        scummvm_id: game.scummvm_id.clone(),
        game_title: game.title.clone(),
        title_he: game.title_he.clone(),
        language: String::new(),
        version: String::new(),
        author: String::new(),
        download_url: String::new(),
        source_type: registry_service::CatalogSourceType::Store,
        checksum: None,
        file_size: None,
        description: String::new(),
        filename: None,
        post_install_script: None,
        cover_url: game.cover_url.clone(),
        artwork: game.artwork.clone(),
        gog_id: game.gog.as_ref().map(|gog| gog.id),
        steam_app_id: game.steam_app_id,
        gog_installer_path: game
            .gog
            .as_ref()
            .and_then(|gog| gog.installers.as_ref())
            .and_then(|installers| installers.first().map(|installer| installer.path.clone())),
        add_to_cart_url: game.add_to_cart_url.clone(),
        platforms: game.platforms.clone(),
        supports_current_platform: game.supports_current_platform(),
        tags: game.tags.clone(),
        translation_beta: game.is_translation_beta(),
        added_on: game.added_on.clone(),
    }
}

pub async fn get_all_patches(db: &DatabaseConnection) -> Result<Vec<PatchInfo>, String> {
    // Load all games from DB to include game_id in response
    let games = crate::models::game::Entity::find()
        .all(db)
        .await
        .map_err(|e| format!("Database error: {}", e))?;

    // Load patches from registry
    let registry = registry_service::load_registry()?;

    let mut all_patches = Vec::new();

    for game_def in registry.games {
        // Check if this game exists in user's library
        let _game_in_library = games.iter().find(|g| g.scummvm_id == game_def.scummvm_id);

        // A store listing lets someone buy a game before a translation exists.
        if game_def.patches.is_empty() {
            if game_def.gog.is_some() || game_def.steam_app_id.is_some() {
                all_patches.push(store_catalog_entry(&game_def));
            }
            continue;
        }

        let translation_beta = game_def.is_translation_beta();
        for patch in game_def.catalog_patches().cloned() {
            all_patches.push(PatchInfo {
                scummvm_id: game_def.scummvm_id.clone(),
                game_title: game_def.title.clone(),
                title_he: game_def.title_he.clone(),
                language: patch.language,
                version: patch.version,
                author: patch.author,
                download_url: patch.download_url,
                source_type: patch.source_type.into(),
                checksum: patch.checksum,
                file_size: patch.file_size,
                description: patch.description,
                filename: patch.filename,
                post_install_script: patch.post_install_script,
                cover_url: game_def.cover_url.clone(),
                artwork: game_def.artwork.clone(),
                steam_app_id: game_def.steam_app_id,
                gog_id: game_def.gog.as_ref().map(|g| g.id),
                gog_installer_path: game_def
                    .gog
                    .as_ref()
                    .and_then(|g| g.installers.as_ref())
                    .and_then(|i| i.first().map(|inst| inst.path.clone())),
                add_to_cart_url: game_def.add_to_cart_url.clone(),
                platforms: game_def.platforms.clone(),
                supports_current_platform: game_def.supports_current_platform(),
                tags: game_def.tags.clone(),
                translation_beta,
                added_on: game_def.added_on.clone(),
            });
        }
    }

    Ok(all_patches)
}

pub async fn download_and_install_patch<R: tauri::Runtime>(
    db: &DatabaseConnection,
    scummvm_id: String,
    language: String,
    version: String,
    app_handle: tauri::AppHandle<R>,
    app_data_dir: PathBuf,
    use_installed_steam_build: bool,
) -> Result<(), String> {
    let _operation = super::install_cancellation::interruptible(async {
        Ok(PATCH_OPERATION.lock().await)
    }).await?;
    println!(
        "[patch_service] Starting installation for {} (lang: {}, ver: {})",
        scummvm_id, language, version
    );

    // Emit progress: Starting
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "starting");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 0,
            "step": "Starting installation..."
        }),
    );

    // Get game from DB
    println!("[patch_service] Fetching game from database");
    let game = crate::models::game::Entity::find()
        .filter(crate::models::game::Column::ScummvmId.eq(&scummvm_id))
        .one(db)
        .await
        .map_err(|e| format!("Database error: {}", e))?
        .ok_or("Game not found in library")?;

    println!(
        "[patch_service] Game found: {} at {}",
        game.title, game.install_path
    );

    let game_path = Path::new(&game.install_path);
    let steam_managed = super::game_discovery_service::steam_install_root(game_path).is_some();
    if steam_managed && !use_installed_steam_build {
        // Keep the cached catalog available if refreshing the published catalog fails.
        super::install_cancellation::interruptible(async {
            let _ = super::registry_update_service::refresh().await;
            Ok(())
        }).await?;
    }

    // Get patch from registry
    println!("[patch_service] Loading patch registry");
    let registry = registry_service::load_registry()?;
    let game_def = registry
        .games
        .into_iter()
        .find(|g| g.scummvm_id == scummvm_id)
        .ok_or("Game not found in registry")?;

    if !game_def.supports_current_platform() {
        return Err("This patch does not support the current operating system".into());
    }

    let steam_check = super::steam_patch_update::check(
        game_path, &game_def, &language, &version, use_installed_steam_build,
    ).await?;
    if let Some(check) = steam_check.as_ref().filter(|check| check.needs_update) {
        let _ = app_handle.emit(
            "install-progress",
            serde_json::json!({
                "scummvm_id": scummvm_id,
                "progress": 0,
                "step": "Waiting for Steam. Select Update in Steam if prompted."
            }),
        );
        if check.build != check.installed_build {
            for installed in reconcile_patches(db, &game, &game_def.behavior, false).await? {
                if !super::steam_patch_update::can_restore_before_update(game_path, check) {
                    return Err("Steam is already changing game files. Finish the update in Steam, then retry the patch installation.".into());
                }
                super::install_cancellation::checkpoint()?;
                restore_backup_locked(db, installed.id).await.map_err(|error| {
                    format!("Could not restore the previous translation before updating in Steam: {error}")
                })?;
            }
        }
        super::install_cancellation::checkpoint()?;
        super::steam_patch_update::wait(game_path, check).await?;
    }

    let install_target = crate::services::game_service::detect_game_for_id(
        Path::new(&game.install_path),
        &game.scummvm_id,
    )?
    .filter(|detected| detected.scummvm_id == game.scummvm_id)
    .map(|detected| PathBuf::from(detected.install_path))
    .ok_or("Game data folder no longer matches the registered game")?;

    let selected_by_files = game_def.uses_file_matching(&language);
    let requires_confirmed_build = use_installed_steam_build || steam_check.as_ref()
        .is_some_and(|check| check.build != check.installed_build);
    let installed = if selected_by_files {
        reconcile_patches(db, &game, &game_def.behavior, false).await?
    } else {
        Vec::new()
    };
    let patch = if selected_by_files {
        let target = game_def.behavior.install_target(&install_target)?;
        patches_for_installation(&game_def, &target, &installed)
            .into_iter()
            .find(|patch| {
                patch.language == language && steam_check.as_ref().is_none_or(|check| {
                    if requires_confirmed_build {
                        super::steam_patch_update::supports(patch, check.build)
                    } else {
                        super::steam_patch_update::check_patch(patch, check.build).is_ok()
                    }
                })
            })
            .ok_or("Unsupported original version: no translation matches the installed game files")?
    } else {
        game_def.patches.iter()
            .find(|patch| patch.language == language && patch.version == version)
            .ok_or("Patch not found in registry")?
    };
    if let Some(check) = &steam_check {
        super::steam_patch_update::check_patch(patch, check.build)?;
    }
    let version = patch.version.clone();

    println!(
        "[patch_service] Patch found: {} by {}",
        patch.description, patch.author
    );

    // Emit progress: Preparing download
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "preparing download");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 10,
            "step": "Preparing download..."
        }),
    );

    // Create downloads directory
    let downloads_dir = app_data_dir.join("downloads");
    println!(
        "[patch_service] Creating downloads directory: {}",
        downloads_dir.display()
    );
    std::fs::create_dir_all(&downloads_dir)
        .map_err(|e| format!("Failed to create downloads directory: {}", e))?;

    // Download patch
    let file_name = patch.filename.clone().unwrap_or_else(|| {
        patch
            .download_url
            .split('/')
            .last()
            .unwrap_or("patch.zip")
            .to_string()
    });
    let download_path = downloads_dir.join(&file_name);
    if Path::new(&file_name).file_name().and_then(|s| s.to_str()) != Some(file_name.as_str())
        || file_name.contains(['/', '\\', ':'])
    {
        return Err("Unsafe patch download filename".into());
    }

    // Emit progress: Downloading
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "downloading");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 20,
            "step": "Downloading patch..."
        }),
    );

    println!(
        "[patch_service] Download destination: {}",
        download_path.display()
    );
    let source = super::package_source::PackageSource::resolve_for_target(
        patch, &game_def.behavior, &scummvm_id, &install_target,
    )?;
    let (download_url, checksum) = source.download_metadata(patch)?;
    println!("[patch_service] Downloading from: {}", download_url);
    match &source {
        super::package_source::PackageSource::Download
        | super::package_source::PackageSource::SpaceQuest4Scummvm
        | super::package_source::PackageSource::OwlboyMacSteam
        | super::package_source::PackageSource::OwlboyWindowsSteam => {
            download_service::download_patch_file(
                &download_url,
                &download_path,
                &app_handle,
                &scummvm_id,
            )
            .await?;
        }
        #[cfg(any(debug_assertions, target_os = "windows"))]
        super::package_source::PackageSource::LocalPreview(path) => {
            std::fs::copy(path, &download_path).map_err(|e| e.to_string())?;
        }
    }
    if let Some(checksum) = &checksum {
        if patch_lifecycle::hash(&download_path)? != checksum.to_lowercase() {
            return Err(
                "Downloaded translation checksum mismatch; game files were not changed".into(),
            );
        }
    } else if patch.release_revision > 0 {
        return Err("Published translation is missing its package checksum".into());
    }
    println!("[patch_service] Download complete");

    // Emit progress: Download complete
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "download complete");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 45,
            "step": "Download complete!"
        }),
    );

    let manifest_name = patch.install_manifest.as_deref().ok_or(
        "Patch has no file-change manifest; whole-folder installation is no longer supported",
    )?;
    if download_path.extension().and_then(|s| s.to_str()) != Some("zip")
    {
        return Err("Declarative patch packages must be ZIP archives".into());
    }
    // Package tools and source data never enter the game installation.
    let staging = tempfile::Builder::new()
        .prefix("kitor-package-")
        .tempdir()
        .map_err(|e| e.to_string())?;
    source.stage(
        staging.path(),
        &download_path,
        &scummvm_id,
        &language,
        &version,
        &install_target,
    )?;
    let install_target = game_def.behavior.validate_install_target(&install_target)?;
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 55,
            "step": "Checking patch files..."
        }),
    );
    if selected_by_files && !patches_for_installation(&game_def, &install_target, &installed)
        .iter().any(|candidate| std::ptr::eq(*candidate, patch))
    {
        return Err("Unsupported original version: game files changed during patch download".into());
    }
    let previous = get_installed_patches(db, game.id).await?;
    if previous.iter().any(|p| {
        p.backup_path
            .as_ref()
            .is_none_or(|p| !Path::new(p).join("manifest.json").is_file())
    }) {
        return Err("This installation has a legacy folder backup. Resolve the legacy installation before applying a new patch; its backup has been preserved.".into());
    }
    let package: patch_lifecycle::Package = serde_json::from_slice(
        &std::fs::read(patch_lifecycle::safe_path(staging.path(), manifest_name)?)
            .map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    if package.release_revision != patch.release_revision {
        return Err("Package revision does not match the registry".into());
    }
    let mut matching = Vec::new();
    for installed in &previous {
        let path = Path::new(
            installed
                .backup_path
                .as_deref()
                .ok_or("Missing installation manifest")?,
        );
        let (_, installed_language, status, _) = patch_lifecycle::recover_installation(path)?;
        if installed_language == language && status == "active" {
            matching.push(installed);
        }
    }
    if matching.len() > 1 {
        return Err("Multiple active translations require recovery before updating".into());
    }
    let report = |progress: u8, step: &str| {
        crate::services::diagnostics::record(
            &app_data_dir,
            "patch",
            &scummvm_id,
            &format!("install progress: {progress}%"),
        );
        let _ = app_handle.emit(
            "install-progress",
            serde_json::json!({
                "scummvm_id": scummvm_id, "progress": progress, "step": step
            }),
        );
    };
    super::install_cancellation::checkpoint()?;
    if let Some(check) = &steam_check {
        super::steam_patch_update::verify(game_path, check)?;
    }
    let backup_path = if let Some(installed) = matching.first() {
        let _ = app_handle.emit(
            "install-progress",
            serde_json::json!({
                "scummvm_id": scummvm_id, "progress": 55,
                "step": "Validating translation update and preserving recovery files..."
            }),
        );
        patch_lifecycle::update_with_progress(
            Path::new(installed.backup_path.as_deref().unwrap()),
            staging.path(),
            manifest_name,
            &install_target,
            &scummvm_id,
            &language,
            &version,
            patch_lifecycle::platform(),
            &report,
        )?
    } else {
        patch_lifecycle::install_with_progress(
            staging.path(),
            manifest_name,
            &install_target,
            &app_data_dir.join("patch-transactions"),
            &scummvm_id,
            &language,
            &version,
            patch_lifecycle::platform(),
            &report,
        )?
    };
    // Retrying the same version reuses the verified active transaction and its
    // originals. Do not insert a second database record for it.
    let already_recorded = previous
        .iter()
        .any(|p| p.backup_path.as_deref() == backup_path.to_str());

    // Emit progress: Finalizing
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "finalizing");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 90,
            "step": "Finalizing..."
        }),
    );

    // Record installation
    println!("[patch_service] Recording installation in database");
    let installed = installed_patch::ActiveModel {
        game_id: Set(game.id),
        scummvm_id: Set(scummvm_id.clone()),
        version: Set(version),
        installed_date: Set(crate::date_time::now_naive()),
        status: Set("active".to_string()),
        backup_path: Set(Some(backup_path.to_string_lossy().into_owned())),
        ..Default::default()
    };

    if !already_recorded {
        if let Err(error) = installed.insert(db).await {
            let recovery = patch_lifecycle::uninstall(&backup_path, &install_target);
            return Err(format!("Failed to record installation: {error}; rollback: {recovery:?}. Recovery manifest: {}", backup_path.display()));
        }
    } else {
        // The durable manifest is authoritative if the app exits between the
        // file commit and this write. Library loading reconciles the same row.
        get_installed_patches(db, game.id).await?;
    }
    println!("[patch_service] Installation recorded successfully");

    // Clean up download
    println!("[patch_service] Cleaning up download file");
    let _ = std::fs::remove_file(&download_path);

    // Emit progress: Complete
    crate::services::diagnostics::record(&app_data_dir, "patch", &scummvm_id, "complete");
    let _ = app_handle.emit(
        "install-progress",
        serde_json::json!({
            "scummvm_id": scummvm_id,
            "progress": 100,
            "step": "Installation complete!"
        }),
    );

    println!("[patch_service] Installation complete for {}", scummvm_id);
    Ok(())
}

pub async fn get_installed_patches(
    db: &DatabaseConnection,
    game_id: i32,
) -> Result<Vec<installed_patch::Model>, String> {
    let game = crate::services::game_service::get_game_by_id(db, game_id)
        .await?
        .ok_or("Game not found")?;
    let behavior = super::game_behavior::for_game(&game.scummvm_id)?;
    reconcile_patches(db, &game, &behavior, false).await
}

pub(super) async fn reconcile_patches(
    db: &DatabaseConnection,
    game: &crate::models::game::Model,
    behavior: &super::game_behavior::GameBehavior,
    use_cached_verification: bool,
) -> Result<Vec<installed_patch::Model>, String> {
    let game_id = game.id;
    // Removing a game preserves its patch and recovery records. A rescan gives
    // it a new game ID, so recover the association using the journal's exact
    // installation identity rather than the title or a potentially reused ID.
    let candidates = installed_patch::Entity::find()
        .filter(installed_patch::Column::ScummvmId.eq(&game.scummvm_id))
        .all(db)
        .await
        .map_err(|e| format!("Failed to fetch installed patches: {}", e))?;
    if candidates.is_empty() {
        return Ok(Vec::new());
    }
    let target = behavior.install_target(Path::new(&game.install_path))?;
    let mut installed = Vec::new();
    for mut row in candidates {
        let associated = row.game_id == game_id;
        let Some(path) = row
            .backup_path
            .as_deref()
            .map(Path::new)
            .filter(|p| p.join("manifest.json").is_file())
        else {
            if associated {
                row.status = "unverified".into();
                installed.push(row);
            }
            continue;
        };
        match patch_lifecycle::matches_installation(path, &target, &game.scummvm_id) {
            Ok(false) => continue,
            // Preserve damaged records already associated with this game, but
            // never guess which installation owns an unreadable orphan record.
            Err(_) => {
                if associated {
                    row.status = "unverified".into();
                    installed.push(row);
                }
                continue;
            }
            Ok(true) => {}
        }
        let (version, _, status, _) = patch_lifecycle::recover_installation(path)?;
        if status == "superseded" { continue; }
        if status == "restored" {
            installed_patch::Entity::delete_by_id(row.id)
                .exec(db)
                .await
                .map_err(|e| format!("Failed to remove restored patch record: {e}"))?;
            continue;
        }
        if !associated && status != "active" {
            continue;
        }
        if status == "active" {
            let verify = if use_cached_verification {
                patch_lifecycle::verify_installed_cached
            } else {
                patch_lifecycle::verify_installed
            };
            match verify(path, &target, &game.scummvm_id, &version) {
                Ok(problems) if problems.is_empty() => {}
                result => {
                    if patch_lifecycle::matches_original_files(path, &target).unwrap_or(false) {
                        patch_lifecycle::archive_replaced_installation(path, &target)?;
                        // The path now contains the original game again. Keep recovery
                        // data, but do not associate its old translation with this install.
                        continue;
                    }
                    if patch_lifecycle::can_reinstall_after_store_restore(path, &target)
                        .unwrap_or(false)
                    {
                        // Leave the journal available for selective cleanup on install.
                        continue;
                    }
                    row.status = if result.is_ok() { "damaged" } else { "unverified" }.into();
                    installed.push(row);
                    continue;
                }
            }
        }
        if !associated || row.status != status || (status == "active" && row.version != version) {
            let mut model: installed_patch::ActiveModel = row.clone().into();
            model.game_id = Set(game_id);
            model.version = Set(version);
            model.status = Set(status);
            row = model.update(db).await.map_err(|e| {
                format!("Translation is installed; database reconciliation failed: {e}")
            })?;
        }
        installed.push(row);
    }
    Ok(installed)
}

pub async fn restore_backup(
    db: &DatabaseConnection,
    installed_patch_id: i32,
) -> Result<(), String> {
    let _operation = PATCH_OPERATION.lock().await;
    restore_backup_locked(db, installed_patch_id).await
}

async fn restore_backup_locked(
    db: &DatabaseConnection,
    installed_patch_id: i32,
) -> Result<(), String> {
    let installed = installed_patch::Entity::find_by_id(installed_patch_id)
        .one(db)
        .await
        .map_err(|e| format!("Database error: {}", e))?
        .ok_or("Installed patch not found")?;

    let backup_path = installed.backup_path.clone().ok_or("No backup available")?;

    let game = crate::models::game::Entity::find_by_id(installed.game_id)
        .one(db)
        .await
        .map_err(|e| format!("Database error: {}", e))?
        .ok_or("Game not found")?;

    // Use the recorded installation root even if the patch removed a detection
    // signature. The journal validates that this is the correct installation.
    let target = super::game_behavior::for_game(&game.scummvm_id)?
        .install_target(Path::new(&game.install_path))?;
    patch_lifecycle::uninstall(Path::new(&backup_path), &target)?;

    // Delete installed patch record
    installed_patch::Entity::delete_by_id(installed_patch_id)
        .exec(db)
        .await
        .map_err(|e| format!("Failed to delete installed patch record: {}", e))?;

    Ok(())
}

#[cfg(test)]
mod restore_tests;

#[cfg(test)]
#[path = "patch_service/store_catalog_tests.rs"]
mod store_catalog_tests;
