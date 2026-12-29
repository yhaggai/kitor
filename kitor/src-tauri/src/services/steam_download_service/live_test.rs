#[tokio::test]
#[ignore = "Requires signed-in Steam owning app 32460; downloads and imports about 2 GB"]
async fn steam_download_and_register() {
    let dir = tempfile::tempdir().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&dir.path().to_path_buf()).await.unwrap(),
        app_data_dir: dir.path().to_path_buf(),
    };
    let game = super::download(32460, vec!["monkey2-se".into()], &state)
        .await
        .unwrap()
        .remove(0);
    assert_eq!(game.scummvm_id, "monkey2-se");
    assert!(std::path::Path::new(&game.install_path)
        .join("audio/SFXOriginal.xwb")
        .is_file());
    assert!(!std::path::Path::new(&game.install_path)
        .join("hebrew")
        .exists());
    let again = super::download(32460, vec!["monkey2-se".into()], &state)
        .await
        .unwrap()
        .remove(0);
    assert_eq!(again.id, game.id);
}

#[tokio::test]
#[ignore = "Requires signed-in Steam owning Firewatch and downloads Mac depot 383872"]
async fn firewatch_steam_download_and_register() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempfile::tempdir().unwrap();
    let data = dir.path().canonicalize().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&data).await.unwrap(),
        app_data_dir: data.clone(),
    };
    let recipe = super::products()
        .into_iter()
        .find(|p| p.app_id == 383870 && p.supports_current_platform())
        .expect("Firewatch Mac product missing");
    assert_eq!(recipe.depot_id, 383872);
    let game = super::download(383870, vec!["firewatch".into()], &state)
        .await
        .unwrap()
        .remove(0);
    assert_eq!(game.scummvm_id, "firewatch");
    let path = std::path::Path::new(&game.install_path);
    assert_eq!(path, data.join("games/firewatch-steam"));
    for file in recipe.required_files {
        assert!(path.join(&file).is_file(), "missing {file}");
    }
    let exe = path.join("Firewatch.app/Contents/MacOS/Firewatch");
    assert_ne!(exe.metadata().unwrap().permissions().mode() & 0o111, 0);
    let again = super::download(383870, vec!["firewatch".into()], &state)
        .await
        .unwrap()
        .remove(0);
    assert_eq!(game.id, again.id);
}

#[cfg(all(debug_assertions, any(target_os = "macos", target_os = "windows")))]
#[tokio::test]
#[ignore = "Requires entitled Steam 227000, the local preview ZIP, and 5 GB of temporary storage"]
async fn primordia_managed_steam_preview() {
    use crate::services::{
        native_launch, package_source::PackageSource, patch_lifecycle, registry_service,
    };
    let tmp = tempfile::tempdir_in(std::env::temp_dir().canonicalize().unwrap()).unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&tmp.path().to_path_buf()).await.unwrap(),
        app_data_dir: tmp.path().to_path_buf(),
    };
    let id = "primordia";
    let game = super::download(227000, vec![id.into()], &state)
        .await
        .unwrap()
        .remove(0);
    assert_eq!(game.scummvm_id, id);
    let target = std::path::PathBuf::from(game.install_path)
        .canonicalize()
        .unwrap();
    assert!(target.starts_with(tmp.path().canonicalize().unwrap()));
    let registry: registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let def = registry.games.iter().find(|g| g.scummvm_id == id).unwrap();
    let patch = &def.patches[0];
    assert_eq!(patch.publish, Some(false));
    let source = PackageSource::resolve_for_target(patch, &def.behavior, id, &target).unwrap();
    let PackageSource::LocalPreview(ref archive) = source else {
        panic!("Expected local candidate")
    };
    let stage = tempfile::tempdir_in(tmp.path()).unwrap();
    source
        .stage(stage.path(), archive, id, "he", &patch.version, &target)
        .unwrap();
    let journal = patch_lifecycle::install(
        stage.path(),
        "patch.json",
        &target,
        &tmp.path().join("journal"),
        id,
        "he",
        &patch.version,
        patch_lifecycle::platform(),
    )
    .unwrap();
    assert!(target.join("Hebrew.tra").is_file());
    let profile = def.behavior.launch_profile(true);
    let command = native_launch::native_command(&profile, &target)
        .unwrap()
        .unwrap();
    assert!(std::path::Path::new(command.get_program())
        .canonicalize()
        .unwrap()
        .starts_with(tmp.path().canonicalize().unwrap()));
    println!(
        "Verified managed app 227000, {} and Hebrew {}",
        target.display(),
        patch.version
    );
    patch_lifecycle::uninstall(&journal, &target).unwrap();
    assert!(!target.join("Hebrew.tra").exists());
}
