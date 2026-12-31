use kitor_patch_lifecycle_harness::patch_lifecycle as lifecycle;
use std::{fs, path::PathBuf};

#[test]
fn memoria_mac_archive_roundtrip() {
    let Some(original) = std::env::var_os("MEMORIA_MAC_ROOT") else {
        return;
    };
    let original = PathBuf::from(original);
    let package = PathBuf::from(std::env::var_os("MEMORIA_PACKAGE_DIR").unwrap());
    let plan: lifecycle::Package =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    let temp = tempfile::tempdir().unwrap();
    let target = temp.path().join("Memoria.app");
    let files = &plan.platforms["osx"].files;
    let mut originals = Vec::new();
    for item in files {
        if let Some(expected) = &item.original_sha256 {
            let path = target.join(&item.path);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::copy(original.join(&item.path), &path).unwrap();
            assert_eq!(&lifecycle::hash(&path).unwrap(), expected);
            originals.push((path, expected));
        }
    }
    assert_eq!(originals.len(), 23);
    fs::write(target.join("untouched"), b"save").unwrap();
    let journal = lifecycle::install(
        &package,
        "patch.json",
        &target,
        &temp.path().join("recovery"),
        "memoria",
        "he",
        &plan.version,
        "osx",
    )
    .unwrap();
    assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 23);
    for item in files {
        assert_eq!(
            Some(lifecycle::hash(&target.join(&item.path)).unwrap()),
            item.installed_sha256
        );
    }
    fs::write(target.join("later"), b"later").unwrap();
    lifecycle::uninstall(&journal, &target).unwrap();
    for (path, expected) in originals {
        assert_eq!(&lifecycle::hash(&path).unwrap(), expected);
    }
    for item in files {
        if item.original_sha256.is_none() {
            assert!(!target.join(&item.path).exists());
        }
    }
    assert_eq!(fs::read(target.join("untouched")).unwrap(), b"save");
    assert_eq!(fs::read(target.join("later")).unwrap(), b"later");
}
