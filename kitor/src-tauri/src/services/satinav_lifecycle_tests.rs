use super::*;

#[test]
#[ignore = "Requires the local candidate package and owned Steam installation"]
fn satinav_install_and_uninstall() {
    let package = PathBuf::from(std::env::var_os("KITOR_SATINAV_PACKAGE").unwrap());
    let platform = std::env::var("KITOR_SATINAV_PLATFORM").unwrap_or_else(|_| "osx".to_owned());
    let root = PathBuf::from(std::env::var_os("KITOR_SATINAV_FIXTURE").unwrap());
    let game = if platform == "osx" {
        root.join("Satinav.app")
    } else {
        root
    };
    assert!(matches!(platform.as_str(), "osx" | "windows"));
    let temp = tempfile::tempdir().unwrap();
    let target = temp.path().join("game");
    let manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
    let files = manifest["platforms"][platform.as_str()]["files"]
        .as_array()
        .unwrap();
    for file in files {
        if file["operation"] != "modify" {
            continue;
        }
        let path = file["path"].as_str().unwrap();
        fs::create_dir_all(target.join(path).parent().unwrap()).unwrap();
        fs::copy(game.join(path), target.join(path)).unwrap();
    }
    let storage = temp.path().join("storage");
    let backup = install(
        &package,
        "patch.json",
        &target,
        &storage,
        "chains-of-satinav",
        "he",
        manifest["version"].as_str().unwrap(),
        &platform,
    )
    .unwrap();
    fs::write(target.join("user-save"), b"untouched").unwrap();
    for file in files {
        let path = target.join(file["path"].as_str().unwrap());
        assert_eq!(
            hash(&path).unwrap(),
            file["installed_sha256"].as_str().unwrap()
        );
    }
    uninstall(&backup, &target).unwrap();
    for file in files {
        let path = target.join(file["path"].as_str().unwrap());
        if file["operation"] == "modify" {
            assert_eq!(
                hash(&path).unwrap(),
                file["original_sha256"].as_str().unwrap()
            );
        } else {
            assert!(!path.exists());
        }
    }
    assert_eq!(fs::read(target.join("user-save")).unwrap(), b"untouched");
}
