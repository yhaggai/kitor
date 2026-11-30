use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub struct Migration;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        let db = manager.get_connection();
        for (table, column) in [
            ("games", "added_date"),
            ("games", "last_played"),
            ("installed_patches", "installed_date"),
            ("app_config", "updated_at"),
            ("gog_auth", "expires_at"),
            ("gog_auth", "created_at"),
            ("gog_auth", "updated_at"),
        ] {
            // Older builds stored UTC offsets. Keep every fractional digit when
            // converting those timestamps to the UTC-naive model representation.
            db.execute_unprepared(&format!(
                "UPDATE {table} SET {column} = replace(substr({column}, 1, length({column}) - 6), 'T', ' ') WHERE substr({column}, -6) = '+00:00'"
            ))
            .await?;
        }
        Ok(())
    }

    async fn down(&self, _: &SchemaManager) -> Result<(), DbErr> {
        // The previous reader also accepts timestamps without an offset.
        Ok(())
    }
}
