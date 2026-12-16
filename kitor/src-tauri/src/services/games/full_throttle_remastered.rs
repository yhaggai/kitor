//! Local Windows package for the native Full Throttle Remastered patch.
use super::super::{
    patch_lifecycle,
    registry_service::{GameDefinition, PatchDefinition, SourceType},
};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[cfg(test)]
mod tests;

pub const GAME: &str = "full-throttle-remastered";
pub const URL: &str = "local-preview://full-throttle-remastered";
const VERSION: &str = "0.1.0-native-candidate";
const FILENAME: &str = "full-throttle-remastered-he-0.1.0-native-candidate-windows.zip";
const VERIFIED_PACKAGE: &str = "139e00c91aee6375f1f9e8b7d6fb141a0365842b48e2003dddc8bd1226871837";
const WINDOWS_EXE: &str = "16a07f40df1a7f11eb55226f424cabcc96c21e6add71c6c1481c24ba5a963c28";
const ARCHIVE_PREFIX: [u8; 8] = *b"KAPL\0\0\xc0\x3f";
const ARCHIVE_SIZE: u64 = 5_465_581_773;

pub fn preview_archive() -> Result<Option<PathBuf>, String> {
    #[cfg(debug_assertions)]
    if let Some(value) = std::env::var_os("KITOR_FULL_THROTTLE_PREVIEW") {
        let path = PathBuf::from(value)
            .canonicalize()
            .map_err(|error| format!("Local Full Throttle preview: {error}"))?;
        if !path.is_file() || path.file_name().and_then(|name| name.to_str()) != Some(FILENAME) {
            return Err(format!("KITOR_FULL_THROTTLE_PREVIEW must point to {FILENAME}"));
        }
        return Ok(Some(path));
    }
    let Some(root) = std::env::var_os("LOCALAPPDATA").filter(|value| !value.is_empty()) else {
        return Ok(None);
    };
    let path = PathBuf::from(root).join("Kitor").join("local-patches").join(FILENAME);
    if !path.is_file() || !patch_lifecycle::hash(&path).is_ok_and(|hash| hash == VERIFIED_PACKAGE) {
        return Ok(None);
    }
    Ok(Some(path))
}

pub fn definition(path: Option<&Path>) -> Result<GameDefinition, String> {
    let executable = serde_json::json!({
        "program": "Throttle.exe",
        "required_files": ["full.data"],
        "env": {"SteamAppId": "228360", "SteamGameId": "228360"},
        "signatures": [{"path": "full.data", "prefix": ARCHIVE_PREFIX}]
    });
    let mut game: GameDefinition = serde_json::from_value(serde_json::json!({
        "scummvm_id": GAME,
        "title": "Full Throttle Remastered",
        "title_he": "הילוך שיא",
        "steam_app_id": 228360,
        "cover_url": "https://assets.kitor.click/cdn-cgi/image/width=480,fit=scale-down,quality=85,format=auto/covers/full-throttle-remastered/he/7bcc55dd1542.webp",
        "translation_beta": true,
        "platforms": {"windows": true},
        "detection_patterns": {"unique_files": ["Throttle.exe", "full.data"], "file_patterns": []},
        "patches": [],
        "behavior": {
            "detection": {
                "mode": "layouts",
                "layouts": [{
                    "root": ".", "data": ".",
                    "required_files": ["Throttle.exe", "full.data"],
                    "file_checks": [{
                        "kind": "digest", "path": "Throttle.exe", "algorithm": "sha256",
                        "values": [WINDOWS_EXE]
                    }, {
                        "kind": "prefix", "path": "full.data", "bytes": ARCHIVE_PREFIX,
                        "min_size": ARCHIVE_SIZE
                    }]
                }]
            },
            "launch": {
                "original": {"commands": {"windows": executable.clone()}},
                "patched": {"commands": {"windows": executable}}
            }
        }
    }))
    .map_err(|error| error.to_string())?;
    game.behavior.validate()?;
    let Some(path) = path else {
        return Ok(game);
    };
    game.patches.push(PatchDefinition {
        publish: None,
        supported_builds: Vec::new(),
        match_files: [("Throttle.exe".into(), WINDOWS_EXE.into())]
            .into_iter()
            .collect(),
        release_revision: 0,
        install_manifest: Some("patch.json".into()),
        language: "he".into(),
        version: VERSION.into(),
        author: "Hebrew Adventure; Kitor native adaptation".into(),
        download_url: URL.into(),
        source_type: SourceType::LocalPreview,
        checksum: Some(patch_lifecycle::hash(path)?),
        file_size: Some(fs::metadata(path).map_err(|error| error.to_string())?.len() as i64),
        description: "גרסת בדיקה מקומית. בחרו אנגלית כשפת הטקסט והפעילו כתוביות.".into(),
        filename: Some(FILENAME.into()),
        post_install_script: None,
    });
    Ok(game)
}
