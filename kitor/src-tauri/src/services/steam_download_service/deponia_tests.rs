use super::*;
#[cfg(target_os = "macos")]
use crate::services::game_service;
#[cfg(target_os = "macos")]
const ID: &str = "deponia";
#[cfg(target_os = "macos")]
const EXE: &str = "Deponia.app/Contents/MacOS/Deponia";

#[cfg(unix)]
#[test]
fn deponia_exclusion_never_follows_links() {
    let temp = tempfile::tempdir().unwrap();
    let src = temp.path().canonicalize().unwrap().join("source");
    let cfg = src.join("Deponia.app/Contents/Applications/visconfig.app");
    std::fs::create_dir_all(&cfg).unwrap();
    std::os::unix::fs::symlink("invalid", cfg.join("QtCore")).unwrap();
    std::fs::write(src.join("keep"), b"data").unwrap();
    let excluded = depot_exclusion(214340, 214352, &src);
    assert_eq!(excluded.as_ref(), Some(&cfg));
    assert_eq!(depot_exclusion(214340, 214351, &src), None);
    assert_eq!(depot_exclusion(220740, 214352, &src), None);
    let dst = src.with_file_name("target");
    std::fs::create_dir(&dst).unwrap();
    merge_depot(&src, &dst, false, excluded.as_deref()).unwrap();
    assert_eq!(std::fs::read(dst.join("keep")).unwrap(), b"data");
    assert!(!dst.join(cfg.strip_prefix(&src).unwrap()).exists());
    assert!(merge_depot(&src, &dst, false, None).is_err());
    std::os::unix::fs::symlink("invalid", src.join("unexpected")).unwrap();
    assert!(merge_depot(&src, &dst, false, excluded.as_deref()).is_err());
}

#[cfg(target_os = "macos")]
#[tokio::test]
#[ignore = "Set KITOR_DEPONIA_DEPOTS to the folder containing pristine 214351 and 214352"]
async fn deponia_imports_real_steam_depots_without_visconfig() {
    let root = PathBuf::from(std::env::var("KITOR_DEPONIA_DEPOTS").unwrap())
        .canonicalize()
        .unwrap();
    let temp = tempfile::tempdir().unwrap();
    let dst = temp.path().canonicalize().unwrap();
    for depot in [214351, 214352] {
        let src = root.join(format!("depot_{depot}"));
        let excluded = depot_exclusion(214340, depot, &src);
        merge_depot(&src, &dst, false, excluded.as_deref()).unwrap();
    }
    assert!(!dst
        .join("Deponia.app/Contents/Applications/visconfig.app")
        .exists());
    restore_owner_execute(&dst, EXE).unwrap();
    let info = game_service::detect_game_for_id(&dst, ID).unwrap().unwrap();
    assert_eq!(Path::new(&info.install_path), dst);
    let profile = crate::services::game_behavior::for_game(ID)
        .unwrap()
        .launch_profile(false);
    let command = crate::services::game_adapters::native_command(&profile, &dst)
        .unwrap()
        .expect("native Deponia launch");
    assert_eq!(Path::new(command.get_program()), dst.join(EXE));
    use sea_orm::{ConnectionTrait, DbBackend, Statement};
    let library = tempfile::tempdir().unwrap();
    let db = crate::db::init_db(&library.path().to_path_buf()).await.unwrap();
    for _ in 0..2 {
        game_service::scan_directory(&db, dst.to_str().unwrap(), library.path().to_path_buf())
            .await.unwrap();
        let rows = db.query_all(Statement::from_string(DbBackend::Sqlite,
            "SELECT install_path FROM games WHERE scummvm_id = 'deponia'")).await.unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].try_get::<String>("", "install_path").unwrap(), info.install_path);
    }
    let detect = || game_service::detect_game_for_id(&dst, ID).unwrap();
    assert_eq!(detect().unwrap().install_path, info.install_path);
    let resources = dst.join("Deponia.app/Contents/Resources");
    let video = resources.join("videos/video.vv000");
    let saved = dst.join("saved-video");
    std::fs::rename(&video, &saved).unwrap();
    assert!(detect().is_none(), "missing video");
    std::fs::rename(&saved, &video).unwrap();
    assert!(detect().is_some());
    let data = resources.join("data.vis");
    std::fs::rename(&data, dst.join("saved-data")).unwrap();
    std::fs::write(&data, b"wrong edition").unwrap();
    assert!(detect().is_none(), "wrong data fingerprint");
}

#[test]
fn explicit_layout_download_never_reuses_an_unrelated_registration() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().canonicalize().unwrap();
    let existing = root.join("external");
    let requested = root.join("game-steam");
    std::fs::create_dir(&existing).unwrap();
    assert!(super::reuse_layout(&existing, &requested, false).unwrap());
    assert!(!super::reuse_layout(&existing, &requested, true).unwrap());
    assert!(super::reuse_layout(&requested, &existing, true).is_err());
    std::fs::create_dir(&requested).unwrap();
    assert!(super::reuse_layout(&requested, &requested, true).unwrap());
    assert!(super::reuse_layout(&existing, &requested, true).is_err());
}

#[tokio::test]
async fn layout_switch_refuses_to_orphan_patch_records() {
    use sea_orm::{ConnectionTrait, DbBackend, Statement};
    let temp = tempfile::tempdir().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&temp.path().to_path_buf())
            .await
            .unwrap(),
        app_data_dir: temp.path().to_path_buf(),
    };
    super::ensure_no_layout_patches(&state, "deponia")
        .await
        .unwrap();
    state.db.execute(Statement::from_string(DbBackend::Sqlite,
        "INSERT INTO installed_patches (game_id, scummvm_id, version, installed_date, status) VALUES (1,'deponia','test','2026-01-01 00:00:00','active')"
    )).await.unwrap();
    assert!(super::ensure_no_layout_patches(&state, "deponia")
        .await
        .is_err());
    super::ensure_no_layout_patches(&state, "another")
        .await
        .unwrap();
}
