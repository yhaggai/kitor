use super::{
    game_discovery_service::{steam_install_root, steam_installation},
    install_cancellation, patch_lifecycle,
    registry_service::{GameDefinition, PatchDefinition, Platform, Store},
};
use std::{path::Path, time::Duration};

const CONTINUE_INSTALLED: &str = "Steam installed build is supported:";

fn steam_builds(patch: &PatchDefinition) -> impl Iterator<Item = u64> + '_ {
    patch.supported_builds.iter().filter_map(|entry| {
        let platform = match entry.platform {
            Platform::Windows => "windows",
            Platform::MacOS => "osx",
            Platform::Linux => "linux",
        };
        if entry.store != Store::Steam || platform != patch_lifecycle::platform() {
            return None;
        }
        entry.build_id.as_deref()?.parse().ok()
    })
}

pub(super) fn supports(patch: &PatchDefinition, build: u64) -> bool {
    steam_builds(patch).any(|supported| supported == build)
}

pub(super) fn check_patch(patch: &PatchDefinition, build: u64) -> Result<(), String> {
    if steam_builds(patch).next().is_some() && !supports(patch, build) {
        return Err(format!(
            "This patch does not support installed Steam build {build}."
        ));
    }
    Ok(())
}

async fn latest_build(app_id: u32) -> Result<u64, String> {
    let unavailable = "Could not verify the latest Steam build. Check your connection and retry.";
    let response: serde_json::Value = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|_| unavailable)?
        .get(format!("https://api.steamcmd.net/v1/info/{app_id}"))
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|_| unavailable)?
        .json()
        .await
        .map_err(|_| unavailable)?;
    response["data"][app_id.to_string().as_str()]["depots"]["branches"]["public"]["buildid"]
        .as_str()
        .and_then(|id| id.parse().ok())
        .filter(|id| *id > 0)
        .ok_or_else(|| unavailable.to_owned())
}

pub(super) struct Check {
    pub app_id: u32,
    pub build: u64,
    pub needs_update: bool,
    pub installed_build: u64,
}

pub(super) async fn check(
    path: &Path,
    game: &GameDefinition,
    language: &str,
    version: &str,
    use_installed: bool,
) -> Result<Option<Check>, String> {
    let Some(app_id) = game.steam_app_id else {
        return Ok(None);
    };
    if steam_install_root(path).is_none() {
        return Ok(None);
    }
    let installed = steam_installation(path, app_id).ok_or(
        "Could not verify the local Steam installation. Check the game in Steam and retry.",
    )?;
    let matches_request = |patch: &&PatchDefinition| {
        patch.language == language
            && (game.uses_file_matching(language) || patch.version == version)
    };
    let installed_supported = game
        .patches
        .iter()
        .filter(matches_request)
        .any(|patch| supports(patch, installed.build));

    let unchanged = Check {
        app_id,
        build: installed.build,
        needs_update: false,
        installed_build: installed.build,
    };
    if use_installed || !installed.public_branch {
        if use_installed && !installed_supported {
            return Err(
                "The installed Steam build is no longer confirmed compatible with this patch."
                    .into(),
            );
        }
        verify(path, &unchanged)?;
        return Ok(Some(unchanged));
    }
    let latest = match install_cancellation::interruptible(latest_build(app_id)).await {
        Ok(latest) => latest,
        Err(error)
            if installed_supported && installed.ready && error != "Installation cancelled" =>
        {
            return Err(format!("{CONTINUE_INSTALLED} {error}"));
        }
        Err(error) => return Err(error),
    };
    if latest == installed.build && installed.ready {
        return Ok(Some(unchanged));
    }
    if latest != installed.build
        && !game
            .patches
            .iter()
            .filter(matches_request)
            .any(|patch| supports(patch, latest))
    {
        let reason = format!("This patch has no confirmed support for Steam build {latest}.");
        return Err(if installed.ready && installed_supported {
            format!("{CONTINUE_INSTALLED} {reason}")
        } else {
            reason
        });
    }
    Ok(Some(Check {
        app_id,
        build: latest,
        needs_update: true,
        installed_build: installed.build,
    }))
}

pub(super) fn can_restore_before_update(path: &Path, check: &Check) -> bool {
    steam_installation(path, check.app_id).is_some_and(|installation| {
        installation.idle
            && installation.public_branch
            && installation.build == check.installed_build
    })
}

pub(super) async fn wait(path: &Path, check: &Check) -> Result<(), String> {
    tauri_plugin_opener::open_url(
        format!("steam://nav/games/details/{}", check.app_id),
        None::<&str>,
    )
    .map_err(|_| "Could not open Steam. Update the game in Steam and retry.")?;
    install_cancellation::interruptible(async {
        let deadline = tokio::time::Instant::now() + Duration::from_secs(60 * 60);
        while tokio::time::Instant::now() < deadline {
            if let Some(installation) = steam_installation(path, check.app_id) {
                if !installation.public_branch {
                    return Err(
                        "The Steam branch changed. Verify your game in Steam and retry.".into(),
                    );
                }
                if installation.ready && installation.build == check.build {
                    return Ok(());
                }
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
        Err(
            "Steam did not finish installing the expected build. Check Steam Downloads and retry."
                .into(),
        )
    })
    .await
}

pub(super) fn verify(path: &Path, check: &Check) -> Result<(), String> {
    if steam_installation(path, check.app_id)
        .is_some_and(|installation| installation.ready && installation.build == check.build)
    {
        Ok(())
    } else {
        Err("The Steam game is updating or its build changed. Finish the update in Steam and retry.".into())
    }
}
