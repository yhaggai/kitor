use crate::services::{games::comi_hd, patch_lifecycle};
use std::sync::atomic::{AtomicBool, Ordering};
use std::{fs, path::Path, process::Command};

const NAME: &str = "The Curse of Monkey Island Remastered";
const GAME: &str = "curse-of-monkey-island";
const VERSION: &str = "2.5.5-kitor2";
const URL: &str = "https://github.com/yhaggai/kitor/releases/download/patch-curse-of-monkey-island-he-v2.5.5-kitor2/COMI-HD-Hebrew-2.5.5-kitor2.zip";
const DIGEST: &str = "56ec5b527800a12682cb8fa891d7192f3c3fe627802262077982599259bff9cf";
static INSTALLING: AtomicBool = AtomicBool::new(false);

fn error(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[cfg(target_os = "macos")]
fn unpack(archive: &Path, staging: &Path) -> Result<(), String> {
    let mount = tempfile::tempdir().map_err(error)?;
    let status = Command::new("/usr/bin/hdiutil")
        .args(["attach", "-readonly", "-nobrowse", "-mountpoint"])
        .arg(mount.path())
        .arg(archive)
        .status()
        .map_err(error)?;
    if !status.success() {
        return Err("Cannot mount remaster installer".into());
    }
    let app = format!("{NAME}.app");
    let copied = Command::new("/usr/bin/ditto")
        .arg(mount.path().join(&app))
        .arg(staging.join(app))
        .status();
    let detached = Command::new("/usr/bin/hdiutil")
        .arg("detach")
        .arg(mount.path())
        .status()
        .map_err(error)?;
    if !detached.success() || !copied.map_err(error)?.success() {
        return Err("Cannot finish copying the remaster".into());
    }
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn unpack(archive: &Path, staging: &Path) -> Result<(), String> {
    zip::ZipArchive::new(fs::File::open(archive).map_err(error)?)
        .map_err(error)?
        .extract(staging)
        .map_err(error)
}

async fn install(base: &Path) -> Result<(), String> {
    if INSTALLING.swap(true, Ordering::AcqRel) {
        return Err("Launcher setup already in progress".into());
    }
    struct Guard;
    impl Drop for Guard {
        fn drop(&mut self) {
            INSTALLING.store(false, Ordering::Release);
        }
    }
    let _guard = Guard;
    fs::create_dir_all(base).map_err(error)?;
    let (platform, digest, file) = if cfg!(windows) {
        (
            "windows",
            "be3f575899c826c718d393aafcb8d3a8e80585d983634d26eb397e8374cad6d6",
            "launcher.zip",
        )
    } else {
        (
            "mac",
            "aacf84435529865a4906b2b1c8b6c29fd727d3a1172ab36a12a0243827577b85",
            "launcher.dmg",
        )
    };
    let staging = tempfile::tempdir_in(base).map_err(error)?;
    let archive = staging.path().join(file);
    let mut response = reqwest::Client::new()
        .get(format!(
            "https://thecurseofmonkeyisland.com/launcher/{platform}"
        ))
        .timeout(std::time::Duration::from_secs(180))
        .send()
        .await
        .map_err(error)?
        .error_for_status()
        .map_err(error)?;
    let mut output = fs::File::create(&archive).map_err(error)?;
    let mut total = 0;
    while let Some(chunk) = response.chunk().await.map_err(error)? {
        total += chunk.len();
        if total > 64 * 1024 * 1024 {
            return Err("Unexpected launcher size".into());
        }
        std::io::Write::write_all(&mut output, &chunk).map_err(error)?;
    }
    drop(output);
    if patch_lifecycle::hash(&archive)? != digest {
        return Err("The launcher download has changed. Check for a Kitor update.".into());
    }
    let destination = base.join("installed");
    tokio::task::spawn_blocking(move || {
        let payload = staging.path().join("payload");
        fs::create_dir(&payload).map_err(error)?;
        unpack(&archive, &payload)?;
        fs::rename(payload, destination).map_err(error)
    })
    .await
    .map_err(error)?
}

#[tauri::command]
pub async fn comi_remaster(
    state: tauri::State<'_, crate::AppState>,
    action: String,
    app: tauri::AppHandle,
) -> Result<String, String> {
    if !cfg!(any(windows, target_os = "macos")) {
        return Ok("unsupported".into());
    }
    let base = state.app_data_dir.join("comi-remaster");
    let installed = base.join("installed");
    if !installed.exists() {
        if action != "install" {
            return Ok("missing".into());
        }
        install(&base).await?;
    }
    let check = installed.clone();
    let request = action.clone();
    let status = tokio::task::spawn_blocking(move || setup(&check, &request))
        .await
        .map_err(error)??;
    if action == "play" && status == "ready" {
        use sea_orm::ColumnTrait;
        let filter = crate::models::game::Column::ScummvmId.eq(GAME);
        crate::services::game_service::record_play(&state.db, filter).await;
    }
    if status != "patch" || action != "apply" {
        return Ok(status);
    }
    let temp = tempfile::tempdir_in(&base).map_err(error)?;
    let archive = temp.path().join("hebrew.zip");
    crate::services::download_service::download_patch_file(URL, &archive, &app, GAME).await?;
    tokio::task::spawn_blocking(move || {
        let root = game_root(&installed);
        install_patch(
            &root,
            &archive,
            &temp.path().join("package"),
            &base.join("backups"),
        )?;
        setup(&installed, "status")
    })
    .await
    .map_err(error)?
}

fn game_root(installed: &Path) -> std::path::PathBuf {
    if cfg!(windows) {
        installed.join(NAME)
    } else {
        installed.join(format!("{NAME}.app"))
    }
}

fn install_patch(
    root: &Path,
    archive: &Path,
    package: &Path,
    storage: &Path,
) -> Result<(), String> {
    if patch_lifecycle::hash(archive)? != DIGEST {
        return Err("Hebrew patch checksum mismatch".into());
    }
    fs::create_dir_all(package).map_err(error)?;
    use crate::services::package_source::{PackageSource, ResolvedPackage};
    ResolvedPackage::from(PackageSource::Download)
        .stage(package, archive, GAME, "he", VERSION, root)?;
    if let Some((dir, game)) = preview(root)? {
        patch_lifecycle::uninstall(&dir, &game)?;
    }
    patch_lifecycle::install_with_progress(
        package,
        "patch.json",
        root,
        storage,
        GAME,
        "he",
        VERSION,
        patch_lifecycle::platform(),
        &|_, _| {},
    )?;
    Ok(())
}

fn preview(root: &Path) -> Result<Option<(std::path::PathBuf, std::path::PathBuf)>, String> {
    let game = if cfg!(windows) {
        root.join("Game")
    } else {
        root.join("Contents/Resources/Game")
    };
    let backups = comi_hd::profile(root)?.join("artwork-backups");
    Ok(
        patch_lifecycle::active_remaster_patch(&backups, &game, "curse-of-monkey-island-hd")?
            .map(|dir| (dir, game)),
    )
}

fn setup(installed: &Path, action: &str) -> Result<String, String> {
    let (root, resources, engine, launcher) = if cfg!(windows) {
        let root = game_root(installed);
        (
            root.clone(),
            root.clone(),
            root.join("scummvm.exe"),
            root.join("The Curse of Monkey Island HD.exe"),
        )
    } else {
        let root = game_root(installed);
        (
            root.clone(),
            root.join("Contents/Resources"),
            root.join("Contents/MacOS/scummvm"),
            root,
        )
    };
    let storage = installed.with_file_name("backups");
    let active = patch_lifecycle::active_remaster_patch(&storage, &root, GAME)?;
    if action == "remove" {
        if let Some(dir) = active {
            patch_lifecycle::uninstall(&dir, &root)?;
        }
        return Ok("patch".into());
    }
    let manifest = resources.join("release.json");
    if !engine.is_file()
        || !manifest.is_file()
        || !resources
            .join("Game/lang/he/dialogue-font/4x/FONT0.png")
            .is_file()
        || !resources.join("Game/game/COMI.LA2").is_file()
        || !resources.join("Game/lang/he/LANGUAGE.TAB").is_file()
        || (active.is_none() && preview(&root)?.is_none() && !release_ready(&resources)?)
    {
        if action == "install" {
            #[cfg(target_os = "macos")]
            let mut command = {
                let mut cmd = Command::new("/usr/bin/open");
                cmd.arg(launcher);
                cmd
            };
            #[cfg(not(target_os = "macos"))]
            let mut command = Command::new(launcher);
            command.current_dir(&root).spawn().map_err(error)?;
        }
        return Ok("waiting".into());
    }
    let Some(dir) = active else {
        return Ok("patch".into());
    };
    let issues = patch_lifecycle::verify_installed_cached(&dir, &root, GAME, VERSION)?;
    if !issues.is_empty() {
        return Err(issues.join("\n"));
    }
    if action != "play" {
        return Ok("ready".into());
    }
    let mut command = Command::new(engine);
    command.current_dir(resources);
    comi_hd::prepare(&root, &mut command)?;
    command.spawn().map_err(error)?;
    Ok("ready".into())
}

fn release_ready(resources: &Path) -> Result<bool, String> {
    let manifest = resources.join("release.json");
    #[derive(serde::Deserialize)]
    struct Release {
        files: Vec<Entry>,
    }
    #[derive(serde::Deserialize)]
    struct Entry {
        path: String,
        bytes: u64,
    }
    let release: Release =
        serde_json::from_slice(&fs::read(manifest).map_err(error)?).map_err(error)?;
    let game = resources.join("Game");
    if release.files.is_empty()
        || release.files.iter().any(|entry| {
            fs::metadata(game.join(&entry.path)).map_or(true, |m| m.len() != entry.bytes)
        })
    {
        return Ok(false);
    }
    Ok(true)
}

#[cfg(test)]
mod tests;
