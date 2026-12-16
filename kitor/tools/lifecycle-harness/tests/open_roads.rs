use kitor_patch_lifecycle_harness::{game_detection::detect, registry_service};
use std::{fs, path::Path};

#[test]
fn open_roads_detects_only_supported_windows_builds() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "open-roads")
        .unwrap();
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().canonicalize().unwrap();
    let data = root.join("OpenRoads_Data");
    for file in &game.detection_patterns.unique_files {
        let path = root.join(file);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"wrong edition").unwrap();
    }
    fs::write(data.join("app.info"), b"OpenRoadsTeam\r\nOpen Roads\r\n").unwrap();
    assert!(detect(game, &root).is_none());
    assert!(detect(game, &data).is_none());

    if let Some(owned) = std::env::var_os("OPEN_ROADS_GAME") {
        let owned = Path::new(&owned).canonicalize().unwrap();
        assert_eq!(detect(game, &owned), Some(owned.clone()));
        assert_eq!(detect(game, &owned.join("OpenRoads_Data")), Some(owned));
    }
    if let Some(overlay) = std::env::var_os("OPEN_ROADS_OVERLAY") {
        for file in ["resources.assets", "Managed/Unity.TextMeshPro.dll"] {
            fs::copy(
                Path::new(&overlay).join("OpenRoads_Data").join(file),
                data.join(file),
            )
            .unwrap();
        }
        assert_eq!(detect(game, &root), Some(root.clone()));
        assert_eq!(detect(game, &data), Some(root.clone()));
        fs::write(data.join("app.info"), b"Another Studio\nOpen Roads").unwrap();
        assert!(detect(game, &data).is_none());
        assert!(detect(game, &root).is_none());
    }
}
