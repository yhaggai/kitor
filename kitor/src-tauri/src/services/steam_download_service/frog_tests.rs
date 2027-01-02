use super::*;
use crate::services::{
    game_service, native_launch, package_source::PackageSource, patch_lifecycle, registry_service,
};
use std::os::unix::fs::PermissionsExt;

const ID: &str = "frog-detective-1";
const PROGRAM: &str = "The_Haunted_Island.app/Contents/MacOS/The Haunted Island";

fn product() -> SteamProduct {
    let product = bundled_products()
        .into_iter()
        .find(|product| product.games.iter().any(|game| game.id == ID))
        .expect("Missing bundled Frog Detective recipe");
    assert_eq!(product.platform, None);
    assert_eq!(product.cache_key, "963000-963002-6540629157091176691");
    assert_eq!(product.copy_paths, ["The_Haunted_Island.app"]);
    assert_eq!((product.app_id, product.depot_id), (963000, 963002));
    assert_eq!(product.games[0].id, ID);
    assert!(product.supports_current_platform());
    assert_eq!(product.executable_paths, [PROGRAM]);
    product
}

#[test]
fn frog_macos_recipe_is_bundled_with_published_dub() {
    let product = product();
    assert!(capabilities_from(bundled_products(), product.app_id, ID).supported);
    assert!(!capabilities_from(bundled_products(), product.app_id, "other-game").supported);
    let registry: registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry
        .games
        .iter()
        .find(|game| game.scummvm_id == ID)
        .unwrap();
    assert_eq!(game.catalog_patches().map(|p| p.language.as_str()).collect::<Vec<_>>(), ["he", "he-x-dub"]);
    assert!(game.patches.iter().all(|patch| patch.publish == Some(true)
        && patch.source_type == registry_service::SourceType::GitHub));
}

fn verify_install(root: &Path, storage: &Path) {
    let registry = registry_service::load_registry().unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == ID).unwrap();
    assert_eq!(game.translation_beta, Some(true));
    assert!(game_service::detect_game_for_id(root, ID)
        .unwrap()
        .is_some());
    let patch = &game.patches[0];
    let source = PackageSource::resolve_for_target(patch, ID, root).unwrap();
    let PackageSource::LocalPreview(archive) = &source.source else {
        panic!("Expected local beta")
    };
    let stage = storage.join("stage");
    std::fs::create_dir(&stage).unwrap();
    source
        .stage(&stage, archive, ID, "he", &patch.version, root)
        .unwrap();
    let profile = game.behavior.launch_profile_for_root(root, true);
    let command = native_launch::native_command(&profile, root)
        .unwrap()
        .unwrap();
    assert!(!command.get_envs().any(|(key, value)| key == "DUB" && value.is_some()));
    assert_eq!(command.get_program(), root.join(PROGRAM).as_os_str());
    assert_ne!(
        root.join(PROGRAM).metadata().unwrap().permissions().mode() & 0o111,
        0
    );
    let manifest: serde_json::Value =
        serde_json::from_slice(&std::fs::read(stage.join("patch.json")).unwrap()).unwrap();
    let files = manifest["platforms"]["osx"]["files"].as_array().unwrap();
    assert_eq!(files.len(), 5);
    let check = |key: &str| {
        for file in files {
            if file["operation"] == "create" && key == "original_sha256" {
                assert!(!root.join(file["path"].as_str().unwrap()).exists());
                continue;
            }
            let path = root.join(file["path"].as_str().unwrap());
            assert_eq!(
                patch_lifecycle::hash(&path).unwrap(),
                file[key].as_str().unwrap()
            );
        }
    };
    check("original_sha256");
    let backup = patch_lifecycle::install(
        &stage,
        "patch.json",
        root,
        storage,
        ID,
        "he",
        &patch.version,
        "osx",
    )
    .unwrap();
    check("installed_sha256");
    let mut launch_ok = true;
    if std::env::var_os("FROG_VERIFY_LAUNCH").is_some() {
        for select in [true, false] {
            let log = storage.join(if select {
                "unity-first.log"
            } else {
                "unity-restart.log"
            });
            let mut command = native_launch::native_command(&profile, root)
                .unwrap()
                .unwrap();
            command
                .args([
                    "-screen-fullscreen",
                    "0",
                    "-screen-width",
                    "1600",
                    "-screen-height",
                    "900",
                    "-logFile",
                ])
                .arg(&log);
            if select {
                command.args(["-LOC_I2 Language", "עברית"]);
            }
            let mut child = command.spawn().unwrap();
            for _ in 0..60 {
                if child.try_wait().unwrap().is_some()
                    || std::fs::read_to_string(&log)
                        .unwrap_or_default()
                        .contains("saved language: עברית")
                {
                    break;
                }
                std::thread::sleep(Duration::from_secs(1));
            }
            let running = child.try_wait().unwrap().is_none();
            if running {
                child.kill().unwrap();
                child.wait().unwrap();
            }
            let output = std::fs::read_to_string(&log).unwrap();
            println!(
                "Launch path {}. Override {select}. Hebrew selected {}",
                root.join(PROGRAM).display(),
                output.contains("saved language: עברית")
            );
            if !running || !output.contains("saved language: עברית") {
                println!(
                    "Unity log tail {}",
                    output.lines().rev().take(12).collect::<Vec<_>>().join("\n")
                );
            }
            launch_ok &= running && output.contains("saved language: עברית");
        }
    }
    patch_lifecycle::uninstall(&backup, root).unwrap();
    check("original_sha256");
    assert!(
        launch_ok,
        "The managed game did not retain Hebrew on restart"
    );
}

#[tokio::test]
#[ignore = "Requires authenticated Steam ownership of app 963000 and a fresh macOS depot download"]
async fn frog_managed_download() {
    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().canonicalize().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&data).await.unwrap(),
        app_data_dir: data.clone(),
    };
    let game = download_layout(false, &product(), &state, &data.join("games"), None)
        .await
        .unwrap();
    let root = Path::new(&game.install_path);
    assert_eq!(root, data.join("games/frog-detective-1-steam"));
    verify_install(root, &data);
}

#[test]
#[ignore = "Requires an original Steam copy in FROG_STEAM_ROOT"]
fn frog_local_install_and_rollback() {
    let source = PathBuf::from(std::env::var_os("FROG_STEAM_ROOT").unwrap());
    let directory = tempfile::tempdir().unwrap();
    let root = directory.path().join("game");
    std::fs::create_dir(&root).unwrap();
    let recipe = product();
    for name in &recipe.required_files {
        let file = root.join(name);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::copy(source.join(name), file).unwrap();
    }
    verify_install(&root, directory.path());
}

#[tokio::test]
#[ignore = "Requires authenticated Steam ownership of app 963000 and a fresh macOS depot download"]
async fn frog_client_download() {
    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().canonicalize().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&data).await.unwrap(),
        app_data_dir: data.clone(),
    };
    let game = import_layout(&product(), &state, &data.join("games"), None, None)
        .await
        .unwrap();
    let root = Path::new(&game.install_path);
    assert_eq!(root, data.join("games/frog-detective-1-steam"));
    verify_install(root, &data);
}

#[tokio::test]
#[ignore = "Requires an original Steam installation and a local Hebrew preview archive"]
async fn frog_managed_local_import() {
    let original = PathBuf::from(std::env::var_os("FROG_STEAM_ROOT").unwrap());
    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().canonicalize().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&data).await.unwrap(),
        app_data_dir: data.clone(),
    };
    let staging = tempfile::tempdir_in(&data).unwrap();
    let source = staging.path().join("content");
    std::fs::create_dir(&source).unwrap();
    let recipe = product();
    for name in &recipe.copy_paths {
        copy_checked(&original.join(name), &source.join(name)).unwrap();
    }
    let game = import_layout(
        &recipe,
        &state,
        &data.join("games"),
        None,
        Some((staging, source)),
    )
    .await
    .unwrap();
    let root = Path::new(&game.install_path);
    assert_eq!(root, data.join("games/frog-detective-1-steam"));
    verify_install(root, &data);
}

#[test]
fn frog_recipe_matches_only_the_expected_edition_and_platform() {
    let candidate = product();
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|game| game.scummvm_id == ID)
        .unwrap();
    assert_eq!(game.steam_app_id, Some(candidate.app_id));
    assert!(capabilities_from(vec![candidate.clone()], 963000, ID).supported);
    assert!(!capabilities_from(vec![candidate.clone()], 963001, ID).supported);
    assert!(!capabilities_from(vec![candidate.clone()], 963000, "other-game").supported);
    let mut windows = candidate.clone();
    windows.platform = Some("windows".into());
    assert!(!capabilities_from(vec![windows], 963000, ID).supported);
    let root = tempfile::tempdir().unwrap();
    for name in &candidate.required_files {
        let file = root.path().join(name);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::write(&file, []).unwrap();
    }
    let info = root
        .path()
        .join("The_Haunted_Island.app/Contents/Resources/Data/app.info");
    std::fs::write(&info, "Worm Club\nThe Haunted Island\n").unwrap();
    let detect = || {
        game_service::detect_game_for_id(root.path(), ID)
            .unwrap()
            .is_some()
    };
    assert!(detect());
    std::fs::write(&info, "Worm Club\nA different edition\n").unwrap();
    assert!(!detect());
    std::fs::write(&info, "Worm Club\nThe Haunted Island\n").unwrap();
    for name in candidate
        .required_files
        .iter()
        .filter(|name| name.contains("StandaloneOSX/") && name.ends_with(".bundle"))
    {
        let file = root.path().join(name);
        std::fs::remove_file(&file).unwrap();
        assert!(!detect(), "Missing {name} must invalidate detection");
        std::fs::write(file, []).unwrap();
    }
}

#[test]
fn frog_candidate_refresh_is_limited_to_the_signed_macos_recipe() {
    use base64::{engine::general_purpose::STANDARD, Engine};
    use registry_service::{
        signed_registry::{load_from, validate_update},
        Registry,
    };
    use ring::signature::{Ed25519KeyPair, KeyPair};
    use serde_json::json;
    let bundled: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let mut registry = serde_json::to_value(&bundled).unwrap();
    let candidate = json!([product()]);
    let key = Ed25519KeyPair::from_seed_unchecked(&[3; 32]).unwrap();
    let public = STANDARD.encode(key.public_key().as_ref());
    let snapshot = |revision, registry: &serde_json::Value| {
        let payload =
            json!({"schema_version": 1, "revision": revision, "registry": registry}).to_string();
        json!({"signature": STANDARD.encode(key.sign(payload.as_bytes()).as_ref()), "payload": payload}).to_string()
    };
    let temp = tempfile::tempdir().unwrap();
    let cache = temp.path().join("games.json");
    let refresh = |signed: &str| {
        validate_update(&cache, signed.as_bytes(), &public)?;
        std::fs::write(&cache, signed).unwrap();
        Ok::<_, String>(
            load_from(&cache, &public, &bundled)
                .unwrap()
                .steam_products
                .unwrap(),
        )
    };
    let supported = |products| {
        let capabilities = capabilities_from(products, 963000, "frog-detective-1");
        serde_json::to_value(capabilities).unwrap()["supported"] == true
    };
    registry["steam_products"] = json!([]);
    let initial = snapshot(1, &registry);
    assert!(!supported(refresh(&initial).unwrap()));
    registry["steam_products"] = candidate;
    let updated = snapshot(2, &registry);
    assert_eq!(
        supported(refresh(&updated).unwrap()),
        cfg!(target_os = "macos")
    );
    assert!(refresh(&initial).is_err());
    registry["steam_products"][0]["app_id"] = json!(963001);
    assert!(refresh(&snapshot(3, &registry)).is_err());
    assert_eq!(std::fs::read_to_string(&cache).unwrap(), updated);
    registry["steam_products"] = json!([]);
    assert!(!supported(refresh(&snapshot(3, &registry)).unwrap()));
}

#[tokio::test]
#[ignore = "Requires an original macOS Steam copy and the locally built preview archive"]
async fn frog_desktop_patch_service_tracks_install_and_restore() {
    use crate::services::patch_service;
    let original = PathBuf::from(std::env::var_os("FROG_STEAM_ROOT").unwrap());
    let temp = tempfile::tempdir().unwrap();
    let data = temp.path().canonicalize().unwrap();
    let root = data.join("game");
    std::fs::create_dir(&root).unwrap();
    let recipe = product();
    for name in &recipe.required_files {
        let file = root.join(name);
        std::fs::create_dir_all(file.parent().unwrap()).unwrap();
        std::fs::copy(original.join(name), file).unwrap();
    }
    let db = crate::db::init_db(&data).await.unwrap();
    let game = game_service::add_game_manually(
        &db,
        ID.into(),
        recipe.title,
        root.to_string_lossy().into_owned(),
        data.clone(),
    )
    .await
    .unwrap();
    let patches = patch_service::get_patches_for_game(&db, game.id)
        .await
        .unwrap();
    assert_eq!(patches.len(), 1);
    let patch = &patches[0];
    assert!(patch.translation_beta);
    assert_eq!(patch.language, "he");
    assert_eq!(patch.version, "0.1.6");
    let app = tauri::test::mock_app();
    for _ in 0..2 {
        patch_service::download_and_install_patch(
            &db,
            ID.into(),
            patch.language.clone(),
            patch.version.clone(),
            app.handle().clone(),
            data.clone(),
            false,
        )
        .await
        .unwrap();
        let installed = patch_service::get_installed_patches(&db, game.id)
            .await
            .unwrap();
        assert_eq!(installed.len(), 1);
        assert_eq!(installed[0].version, patch.version);
        let games = game_service::get_games_with_patches(&db, data.clone())
            .await
            .unwrap();
        assert!(games.iter().any(|entry| entry.scummvm_id == ID
            && entry.is_patched
            && entry.translation_beta
            && entry.installed_patches.iter().any(|p| p.language.as_deref() == Some("he"))));
        patch_service::restore_backup(&db, installed[0].id)
            .await
            .unwrap();
        assert!(patch_service::get_installed_patches(&db, game.id)
            .await
            .unwrap()
            .is_empty());
        for name in &recipe.required_files {
            assert_eq!(
                patch_lifecycle::hash(&root.join(name)).unwrap(),
                patch_lifecycle::hash(&original.join(name)).unwrap()
            );
        }
    }
}
