use kitor_patch_lifecycle_harness::{
    game_detection, patch_lifecycle as lifecycle, registry_service,
};
use std::{fs, path::Path};

#[test]
fn comi_preview_packages_restore_only_their_own_files() {
    let Some(dir) = std::env::var_os("KITOR_COMI_FIXTURES") else {
        return;
    };
    let registry: registry_service::Registry =
        serde_json::from_str(include_str!("../../../patches/registry.json")).unwrap();
    let workspace = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../patches-workspace");
    for id in ["curse-of-monkey-island", "curse-of-monkey-island-hd"] {
        let game = registry
            .games
            .iter()
            .find(|game| game.scummvm_id == "curse-of-monkey-island")
            .unwrap();
        let root = Path::new(&dir).join(id);
        let selected = game.patches_for_target(&root, std::iter::empty::<&Path>());
        assert_eq!(selected.len(), 1);
        let patch = selected[0];
        let package = workspace
            .join("curse-of-monkey-island/he")
            .join(if id.ends_with("-hd") {
                "hd/dist"
            } else {
                "dist"
            });
        let zip = package.join(patch.filename.as_ref().unwrap());
        assert_eq!(
            lifecycle::hash(&zip).unwrap(),
            patch.checksum.as_ref().unwrap().as_str()
        );
        let manifest = if id.ends_with("-hd") {
            "patch.json"
        } else {
            "patch.candidate.json"
        };
        let plan: lifecycle::Package =
            serde_json::from_slice(&fs::read(package.join(manifest)).unwrap()).unwrap();
        assert!(game_detection::detect(game, &root).is_some());
        let temp = tempfile::tempdir().unwrap();
        let target = temp.path().join("game");
        fs::create_dir(&target).unwrap();
        let platform =
            std::env::var("KITOR_COMI_PLATFORM").unwrap_or_else(|_| lifecycle::platform().into());
        let platform = platform.as_str();
        let originals = if id.ends_with("-hd")
            && platform == "windows"
            && root.join("Contents/Resources").is_dir()
        {
            root.join("Contents/Resources")
        } else {
            root
        };
        let files = &plan.platforms[platform].files;
        assert!(plan.platforms["windows"]
            .files
            .iter()
            .all(|file| !file.path.starts_with("Contents/")));
        for change in files {
            let file = target.join(&change.path);
            if let Some(expected) = &change.original_sha256 {
                fs::create_dir_all(file.parent().unwrap()).unwrap();
                fs::copy(originals.join(&change.path), &file).unwrap();
                assert_eq!(lifecycle::hash(&file).unwrap(), *expected);
            }
        }
        let journal = lifecycle::install(
            &package,
            manifest,
            &target,
            &temp.path().join("recovery"),
            &game.scummvm_id,
            "he",
            &patch.version,
            platform,
        )
        .unwrap();
        for change in files {
            assert_eq!(
                lifecycle::hash(&target.join(&change.path)).unwrap(),
                *change.installed_sha256.as_ref().unwrap()
            );
        }
        fs::write(target.join("preserve.sav"), b"save").unwrap();
        lifecycle::uninstall(&journal, &target).unwrap();
        for change in files {
            let file = target.join(&change.path);
            if let Some(hash) = &change.original_sha256 {
                assert_eq!(lifecycle::hash(&file).unwrap(), *hash);
            } else {
                assert!(!file.exists());
            }
        }
        assert_eq!(fs::read(target.join("preserve.sav")).unwrap(), b"save");
    }
}
