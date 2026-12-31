use super::*;
use serde_json::json;

#[test]
fn curse_of_monkey_island_hd_requires_the_hebrew_pack_and_native_engine() {
    let registry: super::super::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter()
        .find(|game| game.scummvm_id == "curse-of-monkey-island")
        .unwrap();
    game.behavior.validate().unwrap();
    let temp = tempfile::tempdir().unwrap();
    for layout in game.behavior.detection.layouts.iter().filter(|l| l.edition == Some(DetectionEdition::Remastered)) {
        let root = tempfile::tempdir_in(temp.path()).unwrap();
        for file in &layout.required_files {
            put(root.path(), file, b"fixture");
        }
        assert_eq!(detect(game, root.path()), root.path().canonicalize().ok());
        assert!(game.behavior.launch_profile_for_root(root.path(), true).is_native());
        let table = layout.required_files.iter().find(|file| file.ends_with("LANGUAGE.TAB")).unwrap();
        fs::remove_file(root.path().join(table)).unwrap();
        assert!(detect(game, root.path()).is_none());
    }
    assert!(!game.behavior.launch_profile(true).is_native());
    assert_eq!(game.patches.len(), 2);
    for patch in &game.patches {
        let selected = game.compatible_patches(|path| patch.fingerprints().get(path).cloned());
        assert_eq!(selected.len(), 1);
        assert_eq!(selected[0].version, patch.version);
    }
    assert_eq!(game.behavior.install_target(temp.path()).unwrap(), temp.path());
}

#[test]
fn curse_of_monkey_island_detects_steam_and_direct_data_folders() {
    let registry: super::super::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter()
        .find(|game| game.scummvm_id == "curse-of-monkey-island")
        .unwrap();
    use super::super::registry_service::steam_recipes;
    let products: Vec<steam_recipes::SteamProduct> =
        serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    let product = products.iter().find(|product| product.app_id == 730820).unwrap();
    steam_recipes::validate_products(std::slice::from_ref(product), &registry.games).unwrap();
    assert_eq!(product.depot_id, 730824);
    let temp = tempfile::tempdir().unwrap();
    let data = temp.path().join("ScummVM/monkey3");
    for file in ["COMI.LA0", "COMI.LA1", "COMI.LA2"] {
        put(&data, file, b"archive");
    }
    assert!(detect(game, temp.path()).is_none());
    put(&data, "RESOURCE/LANGUAGE.TAB", b"dialogue");
    for root in [temp.path(), data.as_path()] {
        assert_eq!(detect(game, root), data.canonicalize().ok());
    }
    assert_eq!(game.behavior.launch_profile(true).args,
        ["--language=he", "--fullscreen", "scumm:comi"]);
}

fn definition(layouts: serde_json::Value) -> GameDefinition {
    serde_json::from_value(json!({"scummvm_id":"new-game","title":"New Game",
        "detection_patterns":{"unique_files":["common.exe"],"file_patterns":[]},"patches":[],
        "behavior":{"detection":{"mode":"layouts","layouts":layouts}}}))
    .unwrap()
}
fn put(root: &Path, name: &str, data: &[u8]) {
    let path = root.join(name);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, data).unwrap();
}
#[test]
fn content_identity_cannot_fall_back_to_a_shared_filename() {
    let temp = tempfile::tempdir().unwrap();
    put(temp.path(), "common.exe", b"runner");
    put(
        temp.path(),
        "Data/APP.INFO",
        b"Another Studio\nAnother Game",
    );
    let def = definition(
        json!([{"root":".","required_files":["common.exe","data/app.info"],"file_checks":[{"kind":"text","path":"data/app.info","equals":"Studio\nGame","normalization":"trim_crlf"}]}]),
    );
    assert!(detect(&def, temp.path()).is_none());
    put(temp.path(), "Data/APP.INFO", b"Studio\r\nGame\r\n ");
    assert_eq!(detect(&def, temp.path()), temp.path().canonicalize().ok());
}
#[test]
fn directories_prefixes_sizes_and_output_data_root_are_generic() {
    let temp = tempfile::tempdir().unwrap();
    put(
        temp.path(),
        "Example.app/Contents/Resources/archive",
        b"KAPL\0\0\x80?payload",
    );
    let def = definition(
        json!([{"root":"Example.app","required_files":["Contents/Resources/archive"],"required_directories":["Contents/MacOS"],"data":"Contents/Resources","file_checks":[{"kind":"prefix","path":"Contents/Resources/archive","bytes":[75,65,80,76,0,0,128,63],"min_size":9}]}]),
    );
    assert!(detect(&def, temp.path()).is_none());
    fs::create_dir_all(temp.path().join("Example.app/Contents/MacOS")).unwrap();
    assert_eq!(
        detect(&def, temp.path()),
        temp.path()
            .join("Example.app/Contents/Resources")
            .canonicalize()
            .ok()
    );
    put(
        temp.path(),
        "Example.app/Contents/Resources/archive",
        b"KAPL\0\0\x80?",
    );
    assert!(detect(&def, temp.path()).is_none());
}
#[test]
fn digest_rules_support_full_sha256_and_sized_prefix_md5() {
    let temp = tempfile::tempdir().unwrap();
    put(temp.path(), "data", b"abc-more");
    let hash = format!("{:x}", md5::Md5::digest(b"abc"));
    let def = definition(
        json!([{"root":".","required_files":["data"],"file_checks":[{"kind":"digest","path":"data","algorithm":"md5","bytes":3,"size":8,"values":[hash]}]}]),
    );
    assert!(detect(&def, temp.path()).is_some());
    put(temp.path(), "data", b"abd-more");
    assert!(detect(&def, temp.path()).is_none());
    let full = format!("{:x}", sha2::Sha256::digest(b"abc"));
    put(temp.path(), "data", b"abc");
    let def = definition(
        json!([{"root":".","required_files":["data"],"file_checks":[{"kind":"digest","path":"data","algorithm":"sha256","values":[full]}]}]),
    );
    assert!(detect(&def, temp.path()).is_some());
    put(temp.path(), "data", b"abc-more");
    assert!(detect(&def, temp.path()).is_none());
}
#[test]
fn ancestor_resolution_is_bounded_and_selected_directory_is_checked() {
    let temp = tempfile::tempdir().unwrap();
    put(temp.path(), "game/marker", b"game");
    fs::create_dir_all(temp.path().join("game/Data")).unwrap();
    let def = definition(
        json!([{"root":".","ancestor":1,"selected_name":"Data","required_files":["marker"]}]),
    );
    assert_eq!(
        detect(&def, &temp.path().join("game/Data")),
        temp.path().join("game").canonicalize().ok()
    );
    fs::create_dir_all(temp.path().join("game/Other")).unwrap();
    assert!(detect(&def, &temp.path().join("game/Other")).is_none());
    let bad = definition(json!([{"root":"../game","required_files":["marker"]}]));
    assert!(bad.behavior.detection.validate().is_err());
    let bad = definition(json!([{"root":".","ancestor":4,"required_files":["marker"]}]));
    assert!(bad.behavior.detection.validate().is_err());
}
#[cfg(unix)]
#[test]
fn symlinks_do_not_establish_identity() {
    use std::os::unix::fs::symlink;
    let temp = tempfile::tempdir().unwrap();
    put(temp.path(), "outside", b"data");
    symlink(temp.path().join("outside"), temp.path().join("marker")).unwrap();
    let def = definition(json!([{"root":".","required_files":["marker"]}]));
    assert!(detect(&def, temp.path()).is_none());
}

#[test]
fn broken_sword_reforged_steam_bundle_and_manual_selection() {
    let catalog: serde_json::Value =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let def: GameDefinition = serde_json::from_value(
        catalog["games"]
            .as_array()
            .unwrap()
            .iter()
            .find(|g| g["scummvm_id"] == "broken-sword-reforged")
            .unwrap()
            .clone(),
    )
    .unwrap();
    let temp = tempfile::tempdir().unwrap();
    let bundle = temp.path().join("BS1R.app");
    put(&bundle, "Contents/MacOS/BS1R", b"runner");
    assert!(detect(&def, temp.path()).is_none());
    for name in ["common.vt7a", "text.vt7a", "graphics_2x.vt7a"] {
        put(&bundle, &format!("Contents/Resources/{name}"), b"data");
    }
    put(&bundle, "Contents/Info.plist", b"unrelated");
    assert!(detect(&def, &bundle).is_none());
    if let Some(root) = std::env::var_os("KITOR_BS1R_STEAM_ROOT") {
        let root = PathBuf::from(root);
        let app = root.join("BS1R.app").canonicalize().unwrap();
        for candidate in [&root, &app, &root] {
            assert_eq!(detect(&def, candidate), Some(app.clone()));
        }
    }
}

#[test]
fn first_tree_requires_the_runner_and_unity_assets() {
    let catalog: serde_json::Value =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let def: GameDefinition = serde_json::from_value(
        catalog["games"]
            .as_array()
            .unwrap()
            .iter()
            .find(|g| g["scummvm_id"] == "the-first-tree")
            .unwrap()
            .clone(),
    )
    .unwrap();
    for runner in ["TheFirstTree.exe", "TheFirstTree.x86_64"] {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        put(root, runner, b"runner");
        assert!(detect(&def, root).is_none());
        put(
            root,
            "TheFirstTree_Data/Managed/Assembly-CSharp.dll",
            b"dll",
        );
        assert!(detect(&def, root).is_none());
        put(
            root,
            "TheFirstTree_Data/StreamingAssets/subtitles_en.xml",
            b"xml",
        );
        assert_eq!(detect(&def, root), root.canonicalize().ok());
    }

    let temp = tempfile::tempdir().unwrap();
    let app = temp.path().join("TheFirstTree.app");
    let data = app.join("Contents/Resources/Data");
    put(&data, "Managed/Assembly-CSharp.dll", b"dll");
    put(&data, "StreamingAssets/subtitles_en.xml", b"xml");
    assert!(detect(&def, temp.path()).is_none());
    put(&app, "Contents/MacOS/TheFirstTree", b"runner");
    let check_mac = |root: &Path| {
        let bundle = root.join("TheFirstTree.app").canonicalize().unwrap();
        for candidate in [root, bundle.as_path()] {
            assert_eq!(detect(&def, candidate), Some(bundle.clone()));
        }
    };
    check_mac(temp.path());
    if let Some(root) = std::env::var_os("KITOR_FIRST_TREE_WINDOWS_ROOT") {
        let root = PathBuf::from(root);
        assert!(root.join("TheFirstTree.exe").is_file());
        assert_eq!(detect(&def, &root), Some(root.canonicalize().unwrap()));
    }
    if let Some(root) = std::env::var_os("KITOR_FIRST_TREE_STEAM_ROOT") {
        check_mac(Path::new(&root));
    }
}
#[test]
fn primordia_windows_requires_the_separate_ags_archive() {
    use super::super::registry_service::{steam_recipes, Registry};
    let registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "primordia").unwrap();
    game.behavior.validate().unwrap();
    let products: Vec<steam_recipes::SteamProduct> =
        serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    let pair: Vec<_> = products.into_iter().filter(|p| p.app_id == 227000).collect();
    assert_eq!(pair.len(), 2);
    steam_recipes::validate_products(&pair, &registry.games).unwrap();
    let product = pair.iter().find(|p| p.depot_id == 227001).unwrap();
    assert_eq!(product.platform.as_deref(), Some("windows"));
    let temp = tempfile::tempdir().unwrap();
    for file in &product.required_files {
        put(temp.path(), file, b"fixture");
    }
    assert!(detect(game, temp.path()).is_none());
    put(temp.path(), "steam_appid.txt", b"227000");
    assert_eq!(detect(game, temp.path()), temp.path().canonicalize().ok());
    fs::remove_file(temp.path().join("Primordia.ags")).unwrap();
    assert!(detect(game, temp.path()).is_none());
}

#[test]
fn primordia_mac_requires_the_matching_steam_id_and_layout_file() {
    use super::super::registry_service::{steam_recipes, Registry};
    let registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "primordia").unwrap();
    game.behavior.validate().unwrap();
    let products: Vec<steam_recipes::SteamProduct> =
        serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    let product = products.iter().find(|p| p.app_id == 227000 && p.depot_id == 227002).unwrap();
    steam_recipes::validate_products(std::slice::from_ref(product), &registry.games).unwrap();
    let temp = tempfile::tempdir().unwrap();
    let bundle = temp.path().join("Primordia.app");
    let data = bundle.join("Contents/Resources");
    for file in &product.required_files {
        put(temp.path(), file, b"fixture");
    }
    put(&data, "steam_appid.txt", b"80310");
    assert!(detect(game, temp.path()).is_none());
    put(&data, "steam_appid.txt", b"227000\r\n");
    for root in [temp.path(), bundle.as_path(), data.as_path()] {
        assert_eq!(detect(game, root), data.canonicalize().ok());
    }
    fs::remove_file(data.join("ENGV.tmp")).unwrap();
    assert!(detect(game, temp.path()).is_none());
}

#[test]
fn four_last_things_requires_the_steam_layout_and_resolves_one_root() {
    let registry: super::super::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "four-last-things").unwrap();
    game.behavior.validate().unwrap();
    assert_eq!(game.steam_app_id, Some(503400));
    use super::super::registry_service::steam_recipes;
    let products: Vec<steam_recipes::SteamProduct> =
        serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    let product = products.iter().find(|p| p.app_id == 503400).unwrap();
    assert_eq!(product.depot_id, 503401);
    steam_recipes::validate_products(std::slice::from_ref(product), &registry.games).unwrap();
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    for marker in ["Four Last Things.exe", "Four Last Things_Data/Managed/Assembly-CSharp.dll",
                   "Four Last Things_Data/sharedassets0.assets"] {
        put(root, marker, b"fixture");
        assert!(detect(game, root).is_none());
    }
    put(root, "Four Last Things_Data/app.info", b"Other studio\nOther game");
    assert!(detect(game, root).is_none());
    put(root, "Four Last Things_Data/app.info", b"Joe Richardson Games\r\nFour Last Things\r\n");
    let check = |path: &Path| {
        let roots: std::collections::HashSet<_> = [path.to_path_buf(), path.join("Four Last Things_Data"), path.to_path_buf()]
            .iter().map(|p| detect(game, p).unwrap()).collect();
        assert_eq!(roots, std::collections::HashSet::from([path.canonicalize().unwrap()]));
    };
    check(root);
    if let Some(path) = std::env::var_os("KITOR_FOUR_ROOT") {
        check(Path::new(&path));
    }
}

#[test]
fn chaos_on_deponia_detects_the_windows_and_macos_steam_layouts() {
    use super::super::registry_service::{steam_recipes, Registry};
    let registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "chaos-on-deponia").unwrap();
    game.behavior.validate().unwrap();
    let platforms = game.platforms.as_ref().unwrap();
    assert!(platforms.windows && platforms.osx);
    let products: Vec<steam_recipes::SteamProduct> =
        serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    let pair: Vec<_> = products.into_iter().filter(|p| p.app_id == 220740).collect();
    assert_eq!(pair.len(), 2);
    steam_recipes::validate_products(&pair, &registry.games).unwrap();
    let windows = pair.iter().find(|p| p.platform.as_deref() == Some("windows")).unwrap();
    assert_eq!(windows.depot_id, 220741);
    assert_eq!(windows.additional_depots, [220742]);
    let macos = pair.iter().find(|p| p.platform.is_none()).unwrap();
    assert_eq!(macos.depot_id, 220751);
    assert_eq!(macos.additional_depots, [220752]);
    let windows_layout = game.behavior.detection.layouts.iter()
        .find(|layout| layout.required_files.iter().any(|file| file == "deponia2.exe")).unwrap();
    assert_eq!(windows_layout.required_files, windows.required_files);
    assert_eq!(
        game.behavior.launch_profile(false).commands
            [&crate::services::registry_service::Platform::Windows].program,
        "deponia2.exe"
    );
    let incomplete = tempfile::tempdir().unwrap();
    for file in &windows.required_files {
        put(incomplete.path(), file, b"fixture");
    }
    assert!(detect(game, incomplete.path()).is_none());
    if let Some(path) = std::env::var_os("KITOR_CHAOS_WINDOWS_ROOT") {
        assert_eq!(detect(game, Path::new(&path)), Path::new(&path).canonicalize().ok());
    }
    if let Some(path) = std::env::var_os("KITOR_CHAOS_MAC_ROOT") {
        assert_eq!(detect(game, Path::new(&path)), Path::new(&path).canonicalize().ok());
    }
}

#[test]
#[cfg(target_os = "macos")]
fn satinav_requires_the_steam_executable_and_matching_archive() {
    let registry: super::super::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.steam_app_id == Some(203830)).unwrap();
    game.behavior.validate().unwrap();
    let temp = tempfile::tempdir().unwrap();
    let bundle = temp.path().join("Satinav.app");
    let layout = &game.behavior.detection.layouts[0];
    for path in &layout.required_files {
        put(&bundle, path, b"unrelated game");
    }
    assert!(detect(game, temp.path()).is_none());
    assert!(detect(game, &bundle).is_none());
    if let Some(folder) = std::env::var_os("KITOR_SATINAV_FIXTURE") {
        let root = PathBuf::from(folder);
        let app = root.join("Satinav.app");
        let expected = Some(app.canonicalize().unwrap());
        assert_eq!(detect(game, &root), expected);
        assert_eq!(detect(game, &app), expected);
        for path in &layout.required_files {
            let target = bundle.join(path);
            std::fs::remove_file(&target).unwrap();
            std::fs::copy(app.join(path), target).unwrap();
        }
        assert_eq!(detect(game, temp.path()), Some(bundle.canonicalize().unwrap()));
        std::fs::remove_file(bundle.join("Contents/Resources/lua/voices_EN.lua")).unwrap();
        assert!(detect(game, temp.path()).is_none());
    }
}

#[test]
fn memoria_requires_the_matching_steam_executable_and_archive() {
    let registry: super::super::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "memoria").unwrap();
    game.behavior.validate().unwrap();
    for layout in &game.behavior.detection.layouts {
        let temp = tempfile::tempdir().unwrap();
        for file in &layout.required_files {
            put(&temp.path().join(&layout.root), file, b"wrong edition");
        }
        assert!(detect(game, temp.path()).is_none());
    }
    for name in ["MEMORIA_WINDOWS_ROOT", "MEMORIA_MAC_ROOT"] {
        if let Some(path) = std::env::var_os(name) {
            let root = PathBuf::from(path);
            assert_eq!(detect(game, &root), root.canonicalize().ok());
        }
    }
}
