use kitor_patch_lifecycle_harness::patch_lifecycle::{self, Package};
use std::{env, fs, path::PathBuf};

#[test]
#[ignore = "Requires the extracted local preview and the owned Mac data depot"]
fn deponia_preview_round_trip() {
    let source = PathBuf::from(env::var_os("DEPONIA_DEPOT").unwrap());
    let package = PathBuf::from(env::var_os("DEPONIA_PACKAGE").unwrap());
    let manifest: Package =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    assert_eq!(manifest.release_revision, 1);
    let temp = tempfile::tempdir().unwrap();
    let target = temp.path().join("game");
    let original = "Deponia.app/Contents/Resources/lua/voices_EN.lua";
    let lua = target.join(original);
    fs::create_dir_all(lua.parent().unwrap()).unwrap();
    let bytes = fs::read(source.join(original)).unwrap();
    fs::write(&lua, &bytes).unwrap();
    let save = target.join("profile.dat");
    fs::write(&save, b"before").unwrap();
    let journal = patch_lifecycle::install(
        &package,
        "patch.json",
        &target,
        &temp.path().join("recovery"),
        "deponia",
        "he",
        &manifest.version,
        "osx",
    )
    .unwrap();
    assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 1);
    assert!(fs::read(&lua).unwrap().starts_with(&bytes));
    assert_eq!(fs::read(&save).unwrap(), b"before");
    fs::write(&save, b"progress").unwrap();
    let extra = lua.parent().unwrap().join("other.lua");
    fs::write(&extra, b"unrelated").unwrap();
    patch_lifecycle::uninstall(&journal, &target).unwrap();
    assert_eq!(fs::read(lua).unwrap(), bytes);
    assert_eq!(fs::read(save).unwrap(), b"progress");
    assert_eq!(fs::read(extra).unwrap(), b"unrelated");
    for change in &manifest.platforms["osx"].files {
        if change.path != original {
            assert!(!target.join(&change.path).exists());
        }
    }
}
