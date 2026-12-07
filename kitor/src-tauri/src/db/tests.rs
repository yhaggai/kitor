use super::*;
use sea_orm::QueryResult;

#[tokio::test]
async fn normalizes_old_timestamps_and_preserves_data_on_restart() {
    let directory = tempfile::tempdir().unwrap();
    let db = init_db(directory.path()).await.unwrap();
    // Simulate a database from before timestamp normalization.
    db.execute_unprepared(
        "DELETE FROM seaql_migrations WHERE version = 'm20261126_000001_normalize_utc_timestamps';
         INSERT INTO games (scummvm_id, title, install_path, added_date)
         VALUES ('test-game', 'Test Game', 'test-path', '2026-11-26T10:20:30.123456789+00:00');
         INSERT INTO installed_patches
             (game_id, scummvm_id, version, installed_date, status)
         SELECT id, scummvm_id, '1.0', '2026-11-26T11:20:30.123456789+00:00', 'installed'
         FROM games WHERE scummvm_id = 'test-game';",
    )
    .await
    .unwrap();
    db.close().await.unwrap();

    // The second startup must recognize the migration already recorded in the database.
    for _ in 0..2 {
        let db = init_db(directory.path()).await.unwrap();
        let row = db
            .query_one(Statement::from_string(
                DbBackend::Sqlite,
                "SELECT games.added_date, installed_patches.installed_date
                 FROM games JOIN installed_patches ON installed_patches.game_id = games.id
                 WHERE games.scummvm_id = 'test-game'",
            ))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(
            row.try_get::<String>("", "added_date").unwrap(),
            "2026-11-26 10:20:30.123456789"
        );
        assert_eq!(
            row.try_get::<String>("", "installed_date").unwrap(),
            "2026-11-26 11:20:30.123456789"
        );
        db.close().await.unwrap();
    }
}

#[tokio::test]
async fn rebuilds_database_and_backs_up_data_after_unknown_migration() {
    let directory = tempfile::tempdir().unwrap();
    let db = init_db(directory.path()).await.unwrap();
    db.execute_unprepared("CREATE TABLE old_data (name TEXT); INSERT INTO old_data VALUES ('keep me'); INSERT INTO seaql_migrations (version, applied_at) VALUES ('unknown_migration', 0)")
        .await
        .unwrap();
    db.close().await.unwrap();

    let rebuilt = init_db(directory.path()).await.unwrap();
    assert!(rebuilt
        .query_one(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT name FROM old_data"
        ))
        .await
        .is_err());
    assert!(rebuilt
        .query_one(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'games'"
        ))
        .await
        .unwrap()
        .is_some());

    let backup = std::fs::read_dir(directory.path())
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .find(|path| {
            path.file_name()
                .unwrap()
                .to_string_lossy()
                .starts_with("kitor-before-migration-reset-")
        })
        .unwrap();
    let mut options = ConnectOptions::new("sqlite://backup.db?mode=ro");
    options.map_sqlx_sqlite_opts(move |options| options.filename(&backup));
    let backup_db = Database::connect(options).await.unwrap();
    let row: QueryResult = backup_db
        .query_one(Statement::from_string(
            DbBackend::Sqlite,
            "SELECT name FROM old_data",
        ))
        .await
        .unwrap()
        .unwrap();
    assert_eq!(row.try_get::<String>("", "name").unwrap(), "keep me");
}
