use super::{can_reinstall_after_store_restore, tests::Fixture, uninstall, verify_installed};
use serde_json::json;
use std::fs;

#[test]
fn reinstalls_after_storefront_restores_originals_and_leaves_patch_files() {
    let fixture = Fixture::new();
    let game_data = fixture.game.join("game.dat");
    let helper = fixture.game.join("helper.dll");
    let save = fixture.game.join("save.dat");
    fs::write(&game_data, b"original").unwrap();
    fixture.plan(
        json!([
            fixture.copy("game.dat", "modify", b"translated"),
            fixture.copy("helper.dll", "create", b"helper"),
        ]),
        "1",
    );
    let first = fixture.install("osx", "1").unwrap();
    assert!(!can_reinstall_after_store_restore(&first, &fixture.game).unwrap());
    fs::write(&game_data, b"original").unwrap();
    fs::write(&save, b"progress").unwrap();

    fs::write(&helper, b"unrelated replacement").unwrap();
    assert!(!can_reinstall_after_store_restore(&first, &fixture.game).unwrap());
    assert!(fixture.install("osx", "1").is_err());
    assert_eq!(fs::read(&helper).unwrap(), b"unrelated replacement");
    assert_eq!(fs::read(&game_data).unwrap(), b"original");

    fs::write(&helper, b"helper").unwrap();
    assert!(can_reinstall_after_store_restore(&first, &fixture.game).unwrap());
    let second = fixture.install("osx", "1").unwrap();
    assert_ne!(first, second);
    assert!(verify_installed(&second, &fixture.game, "test", "1")
        .unwrap()
        .is_empty());
    assert_eq!(fixture.install("osx", "1").unwrap(), second);

    uninstall(&second, &fixture.game).unwrap();
    assert_eq!(fs::read(&game_data).unwrap(), b"original");
    assert!(!helper.exists());
    assert_eq!(fs::read(&save).unwrap(), b"progress");
}

#[test]
fn first_tree_owned_assemblies_round_trip() {
    let package = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .ancestors()
        .map(|dir| dir.join("patches-workspace/the-first-tree/he"))
        .find(|dir| dir.join("patch.json").is_file())
        .expect("First Tree package in the repository");
    let plan: super::Package =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    for (platform, variable) in [
        ("windows", "KITOR_FIRST_TREE_WINDOWS_ROOT"),
        ("osx", "KITOR_FIRST_TREE_STEAM_ROOT"),
    ] {
        let files = &plan.platforms[platform].files;
        assert_eq!(files.len(), 189);
        for file in files {
            let (path, digest) = match file.source.as_ref().unwrap() {
                super::Source::Copy { path, sha256 } => {
                    assert_eq!(file.installed_sha256.as_ref(), Some(sha256));
                    (path, sha256)
                }
                super::Source::Reconstruct {
                    path,
                    sha256,
                    input,
                } => {
                    assert_eq!(input, &file.path);
                    let recipe: serde_json::Value =
                        serde_json::from_slice(&fs::read(package.join(path)).unwrap()).unwrap();
                    assert_eq!(
                        recipe["input_sha256"].as_str(),
                        file.original_sha256.as_deref()
                    );
                    (path, sha256)
                }
                _ => panic!("unexpected First Tree patch source"),
            };
            assert_eq!(&super::hash(&package.join(path)).unwrap(), digest);
        }
        let Some(source) = std::env::var_os(variable) else {
            continue;
        };
        let mut root = std::path::PathBuf::from(source);
        if platform == "osx" {
            root.push("TheFirstTree.app");
        }
        let tmp = tempfile::tempdir().unwrap();
        let game = tmp.path().join("game");
        for file in files.iter().filter(|f| f.original_sha256.is_some()) {
            let target = game.join(&file.path);
            fs::create_dir_all(target.parent().unwrap()).unwrap();
            fs::copy(root.join(&file.path), target).unwrap();
        }
        let storage = tmp.path().join("storage");
        let install = || {
            super::install(
                &package,
                "patch.json",
                &game,
                &storage,
                &plan.scummvm_id,
                "he",
                &plan.version,
                platform,
            )
            .unwrap()
        };
        let journal = install();
        assert_eq!(install(), journal);
        assert!(
            verify_installed(&journal, &game, &plan.scummvm_id, &plan.version)
                .unwrap()
                .is_empty()
        );
        fs::write(game.join("save"), b"progress").unwrap();
        uninstall(&journal, &game).unwrap();
        for file in files {
            let target = game.join(&file.path);
            if let Some(hash) = &file.original_sha256 {
                assert_eq!(&super::hash(&target).unwrap(), hash);
            } else {
                assert!(!target.exists());
            }
        }
        assert_eq!(fs::read(game.join("save")).unwrap(), b"progress");
    }
}
