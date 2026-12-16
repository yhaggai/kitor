use kitor_patch_lifecycle_harness::{
    game_detection::detect, patch_lifecycle as lifecycle, registry_service,
};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[test]
fn oxenfree_layouts_and_owned_roundtrip() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "oxenfree")
        .unwrap();
    let package =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../patches-workspace/oxenfree/he");
    let plan: lifecycle::Package =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    for (platform, env, program, dir) in [
        ("windows", "KITOR_OX_WIN", "OXENFREE.exe", "OXENFREE_Data"),
        (
            "osx",
            "KITOR_OX_MAC",
            "Contents/MacOS/OXENFREE",
            "Contents/Resources/Data",
        ),
    ] {
        let tmp = tempfile::tempdir().unwrap();
        let parent = tmp.path().join("library");
        let target = if platform == "osx" {
            parent.join("OXENFREE.app")
        } else {
            parent.clone()
        };
        let data = target.join(dir);
        fs::create_dir_all(data.join("Managed")).unwrap();
        fs::write(data.join("resources.assets"), []).unwrap();
        fs::write(data.join("Managed/Assembly-CSharp.dll"), []).unwrap();
        fs::write(data.join("app.info"), "wrong title").unwrap();
        assert!(detect(game, &parent).is_none());
        fs::create_dir_all(target.join(program).parent().unwrap()).unwrap();
        fs::write(target.join(program), []).unwrap();
        assert!(detect(game, &parent).is_none());
        fs::write(data.join("app.info"), "Night School Studio\nOXENFREE").unwrap();
        assert!(lifecycle::install(
            &package,
            "patch.json",
            &target,
            &tmp.path().join("bad"),
            "oxenfree",
            "he",
            &plan.version,
            platform
        )
        .is_err());
        assert_eq!(
            fs::metadata(data.join("Managed/Assembly-CSharp.dll"))
                .unwrap()
                .len(),
            0
        );
        let expected = target.canonicalize().unwrap();
        for path in [&parent, &target, &data, &parent] {
            assert_eq!(detect(game, path), Some(expected.clone()));
        }
        let Some(path) = std::env::var_os(env) else {
            continue;
        };
        let owned = PathBuf::from(path).canonicalize().unwrap();
        assert_eq!(detect(game, &owned), Some(owned.clone()));
        let dll = Path::new(dir).join("Managed/Assembly-CSharp.dll");
        fs::copy(owned.join(&dll), target.join(&dll)).unwrap();
        let hash = lifecycle::hash(&target.join(&dll)).unwrap();
        fs::write(target.join("save"), b"saved").unwrap();
        let journal = lifecycle::install(
            &package,
            "patch.json",
            &target,
            &tmp.path().join("backups"),
            &game.scummvm_id,
            "he",
            &plan.version,
            platform,
        )
        .unwrap();
        assert_eq!(
            Some(lifecycle::hash(&target.join(&dll)).unwrap()),
            plan.platforms[platform].files[0].installed_sha256
        );
        assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 1);
        assert_eq!(detect(game, &parent), Some(expected));
        fs::write(target.join("later"), b"added").unwrap();
        lifecycle::uninstall(&journal, &target).unwrap();
        assert_eq!(lifecycle::hash(&target.join(&dll)).unwrap(), hash);
        for change in &plan.platforms[platform].files {
            if Path::new(&change.path) != dll {
                assert!(!target.join(&change.path).exists());
            }
        }
        assert_eq!(fs::read(target.join("save")).unwrap(), b"saved");
        assert_eq!(fs::read(target.join("later")).unwrap(), b"added");
    }
}
