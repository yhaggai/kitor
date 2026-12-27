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
