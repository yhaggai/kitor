#[tokio::test]
#[ignore = "Requires a signed-in Steam account owning Runaway and disk space for the Windows depot"]
async fn runaway_steam_download_and_register() {
    let dir = tempfile::tempdir().unwrap();
    let library = dir.path().canonicalize().unwrap();
    let state = crate::AppState {
        db: crate::db::init_db(&library).await.unwrap(),
        app_data_dir: library.clone(),
    };
    let install =
        || super::download_to_confirmed(7210, vec!["runaway".into()], &state, None, false, None);
    let game = install().await.unwrap().remove(0);
    let root = std::path::Path::new(&game.install_path);
    assert_eq!(game.scummvm_id, "runaway");
    assert_eq!(root, library.join("games/runaway-steam"));
    assert!(root.join("Runaway.exe").is_file());
    assert!(root.join("Resource/RESOURCE.003").is_file());
    let detected = crate::services::game_service::detect_game_in_folder(root)
        .unwrap()
        .unwrap();
    assert_eq!(detected.scummvm_id, "runaway");
    assert_eq!(detected.install_path, game.install_path);
    for _ in 0..2 {
        crate::services::game_service::scan_directory(
            &state.db,
            root.parent().unwrap().to_str().unwrap(),
            state.app_data_dir.clone(),
        )
        .await
        .unwrap();
    }
    assert_eq!(
        crate::services::game_service::get_all_games(&state.db)
            .await
            .unwrap()
            .len(),
        1
    );
    assert_eq!(install().await.unwrap().remove(0).id, game.id);
}
