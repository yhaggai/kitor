use super::*;
use sea_orm::QueryResult;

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
