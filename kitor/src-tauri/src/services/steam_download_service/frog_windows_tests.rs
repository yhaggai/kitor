use crate::services::{
    game_service, package_source::PackageSource, patch_lifecycle, registry_service,
};
use std::{fs, path::PathBuf};

const ID: &str = "frog-detective-1";

#[test]
fn windows_recipe_matches_the_published_steam_build() {
    let recipe = super::bundled_products()
        .into_iter()
        .find(|p| p.app_id == 963000 && p.platform.as_deref() == Some("windows"))
        .unwrap();
    assert_eq!(recipe.depot_id, 963001);
    assert_eq!(recipe.cache_key, "963000-963001-9150598021462795977");
    assert!(recipe.copy_depot);
    assert_eq!(recipe.games[0].id, ID);
    assert_eq!(
        recipe.supports_current_platform(),
        cfg!(target_os = "windows")
    );
    let registry = registry_service::load_registry().unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    for patch in &game.patches {
        for build in &patch.supported_builds {
            if build.platform == registry_service::Platform::Windows {
                assert!(patch
                    .match_files
                    .keys()
                    .all(|path| recipe.required_files.contains(path)));
            }
        }
    }
}

#[test]
fn windows_text_matches_only_the_windows_bundles() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    let patch = game
        .patches
        .iter()
        .find(|p| {
            p.supported_builds
                .iter()
                .any(|b| b.platform == registry_service::Platform::Windows)
                && p.language == "he"
        })
        .unwrap();
    assert_eq!(patch.match_files.len(), 5);
    let matches = game.compatible_patches(|path| patch.match_files.get(path).cloned());
    assert_eq!(matches.len(), 1);
    assert_eq!(matches[0].language, "he");
    assert_eq!(matches[0].checksum, patch.checksum);
    assert!(game.compatible_patches(|_| None).is_empty());
}

#[test]
#[ignore = "Requires FROG_WINDOWS_ROOT and both Windows archives in their dist directories"]
fn windows_install_and_uninstall() {
    let depot = PathBuf::from(std::env::var_os("FROG_WINDOWS_ROOT").unwrap());
    for language in ["he", "he-x-dub"] {
        verify_install(&depot, language);
    }
}

fn verify_install(depot: &std::path::Path, language: &str) {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("game");
    let registry = registry_service::load_registry().unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    let patch = game
        .patches
        .iter()
        .find(|p| {
            p.supported_builds
                .iter()
                .any(|b| b.platform == registry_service::Platform::Windows)
                && p.language == language
        })
        .unwrap();
    for path in patch
        .match_files
        .keys()
        .map(String::as_str)
        .chain(["The_Haunted_Island.exe", "The_Haunted_Island_Data/app.info"])
    {
        let dest = root.join(path);
        fs::create_dir_all(dest.parent().unwrap()).unwrap();
        fs::copy(depot.join(path), dest).unwrap();
    }
    assert!(game_service::detect_game_for_id(&root, ID)
        .unwrap()
        .is_some());
    let choices = game.patches_for_target(&root, std::iter::empty::<PathBuf>());
    assert_eq!(choices.len(), 2);
    assert!(choices.iter().any(|p| p.checksum == patch.checksum));
    let source = PackageSource::resolve_for_target(patch, ID, &root).unwrap();
    let archive = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../patches-workspace")
        .join(ID)
        .join(language)
        .join("dist")
        .join(patch.filename.as_ref().unwrap());
    assert_eq!(
        patch_lifecycle::hash(&archive).unwrap(),
        *patch.checksum.as_ref().unwrap()
    );
    let stage = temp.path().join("stage");
    fs::create_dir(&stage).unwrap();
    source
        .stage(&stage, &archive, ID, language, &patch.version, &root)
        .unwrap();
    let storage = temp.path().join("storage");
    let backup = patch_lifecycle::install(
        &stage,
        "patch.json",
        &root,
        &storage,
        ID,
        language,
        &patch.version,
        "windows",
    )
    .unwrap();
    assert!(
        patch_lifecycle::verify_installed(&backup, &root, ID, &patch.version)
            .unwrap()
            .is_empty()
    );
    assert!(game
        .patches_for_target(&root, [&backup])
        .iter()
        .any(|p| p.checksum == patch.checksum));
    let dubbed = language == "he-x-dub";
    for name in ["voices0.bin", "voices1.bin"] {
        assert_eq!(root.join("FrogHebrew").join(name).is_file(), dubbed);
    }
    assert_eq!(
        fs::read(root.join("The_Haunted_Island.exe")).unwrap()
            != fs::read(depot.join("The_Haunted_Island.exe")).unwrap(),
        dubbed
    );
    patch_lifecycle::uninstall(&backup, &root).unwrap();
    assert!(!root.join("FrogHebrew").exists());
    for (path, expected) in &patch.match_files {
        assert_eq!(patch_lifecycle::hash(&root.join(path)).unwrap(), *expected);
    }
    assert_eq!(
        fs::read(root.join("The_Haunted_Island.exe")).unwrap(),
        fs::read(depot.join("The_Haunted_Island.exe")).unwrap()
    );
}
