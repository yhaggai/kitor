use kitor_patch_lifecycle_harness::{
    game_detection::detect, patch_lifecycle as patch, registry_service,
};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[test]
fn firewatch_mac_steam_roundtrip() {
    roundtrip(
        "osx",
        "KITOR_FIREWATCH_MAC",
        "Firewatch.app/Contents/MacOS/Firewatch",
        "Firewatch.app/Contents/Info.plist",
        "Firewatch.app",
    );
}

#[test]
fn firewatch_windows_steam_roundtrip() {
    roundtrip(
        "windows",
        "KITOR_FIREWATCH_WINDOWS",
        "Firewatch.exe",
        "UnityPlayer.dll",
        "Firewatch_Data",
    );
}

fn roundtrip(platform: &str, variable: &str, exe: &str, resource: &str, selected: &str) {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "firewatch")
        .unwrap();
    let package =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../patches-workspace/firewatch/he");
    let manifest = "patch.json";
    let plan: patch::Package =
        serde_json::from_slice(&fs::read(package.join(manifest)).unwrap()).unwrap();
    let tmp = tempfile::tempdir().unwrap();
    let target = tmp.path().canonicalize().unwrap().join("library");
    fs::create_dir_all(target.join(exe).parent().unwrap()).unwrap();
    fs::write(target.join(exe), b"wrong").unwrap();
    assert!(detect(game, &target).is_none());
    let Some(path) = std::env::var_os(variable) else {
        return;
    };
    let owned = PathBuf::from(path).canonicalize().unwrap();
    assert_eq!(detect(game, &owned), Some(owned.clone()));
    let files = &plan.platforms[platform].files;
    for f in files {
        let dst = target.join(&f.path);
        fs::create_dir_all(dst.parent().unwrap()).unwrap();
        if let Some(hash) = &f.original_sha256 {
            fs::copy(owned.join(&f.path), &dst).unwrap();
            assert_eq!(&patch::hash(&dst).unwrap(), hash);
        }
    }
    fs::copy(owned.join(resource), target.join(resource)).unwrap();
    assert!(detect(game, &target).is_none());
    fs::copy(owned.join(exe), target.join(exe)).unwrap();
    assert_eq!(detect(game, &target.join(selected)), Some(target.clone()));
    let storage = tmp.path().join("backup");
    for _ in 0..2 {
        let journal = patch::install(
            &package,
            manifest,
            &target,
            &storage,
            "firewatch",
            "he",
            &plan.version,
            platform,
        )
        .unwrap();
        assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 5);
        for f in files {
            assert_eq!(
                Some(patch::hash(&target.join(&f.path)).unwrap()),
                f.installed_sha256
            );
        }
        assert_eq!(detect(game, &target), Some(target.clone()));
        fs::write(target.join("later"), b"save").unwrap();
        patch::uninstall(&journal, &target).unwrap();
        for f in files {
            let dst = target.join(&f.path);
            if let Some(hash) = &f.original_sha256 {
                assert_eq!(&patch::hash(&dst).unwrap(), hash)
            } else {
                assert!(!dst.exists())
            }
        }
        assert_eq!(
            patch::hash(&target.join(resource)).unwrap(),
            patch::hash(&owned.join(resource)).unwrap()
        );
        assert_eq!(fs::read(target.join("later")).unwrap(), b"save");
    }
}
