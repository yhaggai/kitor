use super::*;

#[test]
fn waits_for_complete_remaster_download() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path();
    fs::create_dir(root.join("Game")).unwrap();
    fs::write(
        root.join("release.json"),
        r#"{"files":[{"path":"scene","bytes":3}]}"#,
    )
    .unwrap();
    assert!(!release_ready(root).unwrap());
    fs::write(root.join("Game/scene"), "ab").unwrap();
    assert!(!release_ready(root).unwrap());
    fs::write(root.join("Game/scene"), "abc").unwrap();
    assert!(release_ready(root).unwrap());
}

#[test]
fn rejects_corrupt_download_before_staging() {
    let tmp = tempfile::tempdir().unwrap();
    let archive = tmp.path().join("bad.zip");
    fs::write(&archive, "incomplete").unwrap();
    let stage = tmp.path().join("stage");
    assert!(
        install_patch(tmp.path(), &archive, &stage, &tmp.path().join("backups"))
            .unwrap_err()
            .contains("checksum")
    );
    assert!(!stage.exists());
}

#[test]
#[ignore = "Requires a staged copy of the remaster and the published archive"]
fn published_package_round_trip() {
    let base = std::path::PathBuf::from(std::env::var_os("KITOR_COMI_FIXTURE").unwrap());
    let installed = base.join("installed");
    let root = game_root(&installed);
    assert_eq!(setup(&installed, "status").unwrap(), "patch");
    install_patch(
        &root,
        &base.join("hebrew.zip"),
        &base.join("stage"),
        &base.join("backups"),
    )
    .unwrap();
    assert_eq!(setup(&installed, "status").unwrap(), "ready");
    assert_eq!(setup(&installed, "remove").unwrap(), "patch");
    assert_eq!(setup(&installed, "status").unwrap(), "patch");
}
