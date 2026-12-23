use kitor_patch_lifecycle_harness::{
    game_detection::{detect, FileCheck},
    patch_lifecycle as lifecycle, registry_service,
};
use std::{fs, path::PathBuf};

#[test]
fn runaway_detects_original_and_unpointed_patch_resources() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "runaway")
        .unwrap();
    let package =
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../patches-workspace/runaway/he");
    let manifest: lifecycle::Package =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    let text = manifest
        .files
        .iter()
        .find(|change| change.path == "Resource/RESOURCE.003")
        .unwrap();
    assert!(game.behavior.detection.layouts.iter().flat_map(|layout| &layout.file_checks).any(|check| {
        matches!(check, FileCheck::Digest { path, values, .. } if path == &text.path && values.contains(text.original_sha256.as_ref().unwrap()) && values.contains(text.installed_sha256.as_ref().unwrap()))
    }));
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().canonicalize().unwrap().join("Runaway");
    fs::create_dir_all(root.join("Resource")).unwrap();
    fs::create_dir_all(root.join("Dataa")).unwrap();
    for name in [
        "Runaway.exe",
        "Resource/RESOURCE.B02",
        "Dataa/DATAACA0.000",
        "Resource/RESOURCE.003",
    ] {
        fs::write(root.join(name), b"lookalike").unwrap();
    }
    assert!(detect(game, &root).is_none());

    let Some(owned) = std::env::var_os("KITOR_RUNAWAY_GAME") else {
        return;
    };
    let owned = PathBuf::from(owned).canonicalize().unwrap();
    assert_eq!(detect(game, &owned), Some(owned.clone()));
    for change in &manifest.files {
        fs::copy(owned.join(&change.path), root.join(&change.path)).unwrap();
    }
    assert_eq!(detect(game, &root), Some(root.clone()));
    fs::write(root.join("unrelated-save"), b"save").unwrap();
    let journal = lifecycle::install(
        &package,
        "patch.json",
        &root,
        &temp.path().join("recovery"),
        "runaway",
        "he",
        &manifest.version,
        lifecycle::platform(),
    )
    .unwrap();
    assert_eq!(detect(game, &root), Some(root.clone()));
    assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 2);
    for change in &manifest.files {
        assert_eq!(
            lifecycle::hash(&root.join(&change.path)).unwrap(),
            *change.installed_sha256.as_ref().unwrap()
        );
    }
    lifecycle::uninstall(&journal, &root).unwrap();
    assert_eq!(detect(game, &root), Some(root.clone()));
    for change in &manifest.files {
        assert_eq!(
            lifecycle::hash(&root.join(&change.path)).unwrap(),
            *change.original_sha256.as_ref().unwrap()
        );
    }
    assert_eq!(fs::read(root.join("Runaway.exe")).unwrap(), b"lookalike");
    assert_eq!(fs::read(root.join("unrelated-save")).unwrap(), b"save");
}
