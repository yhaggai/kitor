use migration::{Migrator, MigratorTrait};
use sea_orm::{
    ConnectOptions, ConnectionTrait, Database, DatabaseConnection, DbBackend, DbErr, Statement,
    TransactionTrait,
};
use std::path::Path;

pub async fn init_db(app_data_dir: &Path) -> Result<DatabaseConnection, DbErr> {
    std::fs::create_dir_all(app_data_dir)
        .map_err(|error| DbErr::Custom(format!("Failed to create app data directory: {error}")))?;

    let db_path = app_data_dir.join("kitor.db");

    eprintln!("Database path: {}", db_path.display());
    let mut options = ConnectOptions::new("sqlite://kitor.db?mode=rwc");
    options.map_sqlx_sqlite_opts(move |options| options.filename(&db_path));
    let db = Database::connect(options.clone()).await?;
    let transaction = db.begin().await?;
    let migration = transaction.begin().await?;

    match Migrator::up(&migration, None).await {
        Ok(()) => migration.commit().await?,
        Err(error) => {
            migration.rollback().await?;
            eprintln!("Database migration failed: {error}");

            // Export committed data, including SQLite WAL contents, before resetting tables.
            let backup = tempfile::Builder::new()
                .prefix("kitor-before-migration-reset-")
                .suffix(".db")
                .tempfile_in(app_data_dir)
                .map_err(|error| {
                    DbErr::Custom(format!("Failed to create database backup: {error}"))
                })?
                .into_temp_path();
            let backup_source = Database::connect(options).await?;
            backup_source
                .execute(Statement::from_sql_and_values(
                    DbBackend::Sqlite,
                    "VACUUM INTO ?",
                    [backup.to_string_lossy().into_owned().into()],
                ))
                .await?;
            backup_source.close().await?;
            let backup = backup.keep().map_err(|error| {
                DbErr::Custom(format!("Failed to retain database backup: {error}"))
            })?;
            eprintln!("Database backup saved to {}", backup.display());

            Migrator::fresh(&transaction).await?;
        }
    }

    transaction.commit().await?;
    eprintln!("Database migrations complete");
    Ok(db)
}

#[cfg(test)]
mod tests;
