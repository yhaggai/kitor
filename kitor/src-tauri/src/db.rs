use sea_orm::{ConnectOptions, Database, DatabaseConnection, DbErr};
use migration::{Migrator, MigratorTrait};
use std::path::PathBuf;

pub async fn init_db(app_data_dir: &PathBuf) -> Result<DatabaseConnection, DbErr> {
    // Create app data directory if it doesn't exist
    if !app_data_dir.exists() {
        std::fs::create_dir_all(app_data_dir)
            .map_err(|e| DbErr::Custom(format!("Failed to create app data dir: {}", e)))?;
    }

    let db_path = app_data_dir.join("kitor.db");
    eprintln!("📁 Database path: {}", db_path.display());
    let mut options = ConnectOptions::new("sqlite://kitor.db?mode=rwc");
    options.map_sqlx_sqlite_opts(move |options| options.filename(&db_path));

    let db = Database::connect(options).await?;

    // Run migrations
    eprintln!("🔄 Running migrations...");
    Migrator::up(&db, None).await?;
    eprintln!("✅ Migrations complete");

    Ok(db)
}



