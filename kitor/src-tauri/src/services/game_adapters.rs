//! ScummVM preparation and compatibility exports for shared runtime capabilities.
use super::game_behavior::LaunchProfile;
use std::path::{Path, PathBuf};

pub use super::game_detection::detect;
pub use super::native_launch::native_command;

pub fn scummvm_paths(
    profile: &LaunchProfile,
    root: &Path,
    staging: &Path,
) -> Result<(PathBuf, Option<PathBuf>), String> {
    use super::game_behavior::LaunchPreparation;
    let use_root = matches!(
        profile.preparation,
        Some(LaunchPreparation::TentacleClassic)
    ) && super::games::tentacle::detect_classic(root).is_some();
    let data = if use_root {
        root.to_path_buf()
    } else {
        profile
            .subdirectory
            .as_ref()
            .map(|p| super::patch_lifecycle::safe_path(root, p))
            .transpose()?
            .unwrap_or(root.to_path_buf())
    };
    let Some(file) = &profile.scummvm_detection_file else {
        return Ok((data, None));
    };
    // ScummVM detects the game from this file alone and reads other assets
    // through --extrapath. Refresh it after patch installation or restoration.
    let source = super::patch_lifecycle::safe_path(&data, file)?;
    if !source.is_file() {
        return Err(format!("ScummVM detection file missing: {file}"));
    }
    let launch = super::patch_lifecycle::safe_path(staging, "scummvm-detection")?;
    std::fs::create_dir_all(&launch).map_err(|e| e.to_string())?;
    let destination = super::patch_lifecycle::safe_path(&launch, file)?;
    let staged_file = tempfile::NamedTempFile::new_in(&launch).map_err(|e| e.to_string())?;
    std::fs::copy(source, staged_file.path()).map_err(|e| e.to_string())?;
    staged_file.persist(destination).map_err(|e| e.to_string())?;
    Ok((launch, Some(data)))
}

/// Opt-in previews supplied by the same adapters that build their registry entries.
#[cfg(any(debug_assertions, target_os = "windows"))]
pub fn preview_archive(id: &str, url: &str) -> Result<Option<PathBuf>, String> {
    if url != format!("local-preview://{id}") {
        return Ok(None);
    }
    match id {
        #[cfg(debug_assertions)]
        "disco-elysium" => super::games::disco_elysium::preview_archive()?
            .ok_or_else(|| "Local preview is not enabled".into()).map(Some),
        #[cfg(target_os = "windows")]
        super::games::full_throttle_remastered::GAME => super::games::full_throttle_remastered::preview_archive()?
            .ok_or_else(|| "Local preview is not enabled".into()).map(Some),
        _ => Ok(None),
    }
}

#[cfg(test)]
mod jenny_leclue_tests {
    use super::*;

    #[test]
    fn resolves_steam_and_manual_roots_only_with_matching_game_data() {
        let registry = super::super::registry_service::load_registry().unwrap();
        let game = registry.games.iter().find(|g| g.scummvm_id == "jenny-leclue").unwrap();
        let library = tempfile::tempdir().unwrap();
        let steam = library.path();
        let app = steam.join("Jenny LeClue - Detectivu.app");
        for (root, markers) in [
            (app.as_path(), ["Contents/MacOS/Jenny LeClue - Detectivu", "Contents/Resources/Data/data.unity3d", "Contents/Resources/Data/Managed/DialogueSystem.dll"]),
            (steam, ["Jenny LeClue.exe", "Jenny LeClue_Data/resources.assets", "Jenny LeClue_Data/Managed/DialogueSystem.dll"]),
        ] {
            for (index, marker) in markers.iter().enumerate() {
                let path = root.join(marker);
                std::fs::create_dir_all(path.parent().unwrap()).unwrap();
                std::fs::write(path, []).unwrap();
                if index < 2 {
                    assert_ne!(detect(game, root), root.canonicalize().ok());
                }
            }
            assert_eq!(detect(game, root), root.canonicalize().ok());
            if root == app {
                for _ in 0..2 {
                    assert_eq!(detect(game, steam), app.canonicalize().ok());
                }
            }
        }
    }
}
