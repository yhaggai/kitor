use kitor_patch_lifecycle_harness::{patch_lifecycle, registry_service};
use std::{fs, path::PathBuf};

const ID: &str = "moomin-midsummer-madness";

#[test]
fn separate_options_match_the_same_originals() {
    let registry: registry_service::Registry =
        serde_json::from_str(include_str!("../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    let hashes = game.patches[0].fingerprints();
    let choices = game.compatible_patches(|path| hashes.get(path).cloned());
    let languages: Vec<_> = choices.iter().map(|p| p.language.as_str()).collect();
    assert_eq!(languages, ["he", "he-x-dub"]);
    assert!(game.compatible_patches(|_| None).is_empty());
}

#[test]
fn dubbed_preview_is_only_available_in_debug_builds() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    let languages: Vec<_> = game
        .catalog_patches()
        .map(|p| p.language.as_str())
        .collect();
    if cfg!(debug_assertions) {
        assert_eq!(languages, ["he", "he-x-dub"]);
    } else {
        assert_eq!(languages, ["he"]);
    }
}

#[test]
fn round_trip_owned_depots() {
    let Some(package) = std::env::var_os("MOOMIN_PACKAGE").map(PathBuf::from) else {
        return;
    };
    let spec: serde_json::Value =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    let mut checked = 0;
    for (platform, key) in [("windows", "MOOMIN_WIN"), ("osx", "MOOMIN_MAC")] {
        let Some(owned) = std::env::var_os(key).map(PathBuf::from) else {
            continue;
        };
        checked += 1;
        let files = spec["platforms"][platform]["files"].as_array().unwrap();
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path();
        let backup = tempfile::tempdir().unwrap();
        for f in files {
            let name = f["path"].as_str().unwrap();
            if f["operation"] == "modify" {
                fs::create_dir_all(data.join(name).parent().unwrap()).unwrap();
                fs::copy(owned.join(name), data.join(name)).unwrap();
            }
        }
        if let Some(text_root) = std::env::var_os("MOOMIN_TEXT") {
            let text = PathBuf::from(text_root).join(platform).join("default");
            let original = patch_lifecycle::install(
                &text,
                "patch.json",
                data,
                backup.path(),
                ID,
                "he",
                "0.1.6-download1",
                platform,
            )
            .unwrap();
            let error = patch_lifecycle::install(
                &package,
                "patch.json",
                data,
                backup.path(),
                ID,
                "he-x-dub",
                "0.2.0",
                platform,
            )
            .unwrap_err();
            assert!(error.contains("Another active patch"), "{error}");
            assert!(!data.join("KitorVoice.zip").exists());
            patch_lifecycle::uninstall(&original, data).unwrap();
        }
        let journal = patch_lifecycle::install(
            &package,
            "patch.json",
            data,
            backup.path(),
            ID,
            "he-x-dub",
            "0.2.0",
            platform,
        )
        .unwrap();
        for f in files {
            assert_eq!(
                patch_lifecycle::hash(&data.join(f["path"].as_str().unwrap())).unwrap(),
                f["installed_sha256"]
            );
        }
        fs::write(data.join("save"), b"keep").unwrap();
        patch_lifecycle::uninstall(&journal, data).unwrap();
        for f in files {
            let path = data.join(f["path"].as_str().unwrap());
            if f["operation"] == "modify" {
                assert_eq!(patch_lifecycle::hash(&path).unwrap(), f["original_sha256"]);
            } else {
                assert!(!path.exists());
            }
        }
        assert_eq!(fs::read(data.join("save")).unwrap(), b"keep");
    }
    assert!(
        checked > 0,
        "Set MOOMIN_WIN or MOOMIN_MAC to an original depot"
    );
}
