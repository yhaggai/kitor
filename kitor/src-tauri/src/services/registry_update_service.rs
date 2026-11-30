use super::registry_service::updates;
use std::{io::Write, time::Duration};

const REGISTRY_BASE: &str = "https://raw.githubusercontent.com/yhaggai/kitor/patch-registry";
static REFRESH: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub async fn refresh() -> Result<(), String> {
    let _lock = REFRESH.lock().await;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| "Could not initialize the patch catalog download")?;
    let (legacy, builds) = tokio::join!(
        refresh_catalog(&client, "registry.json", false),
        refresh_catalog(&client, "builds.json", true)
    );
    legacy.and(builds)
}

async fn refresh_catalog(
    client: &reqwest::Client,
    filename: &str,
    builds: bool,
) -> Result<(), String> {
    let mut response = client
        .get(format!("{REGISTRY_BASE}/{filename}"))
        .send()
        .await
        .map_err(|_| "Could not reach GitHub. Check your connection.")?;
    let path = updates::cache_path(builds)?;
    // Compatibility with publishing branches that predate build releases.
    if builds && response.status() == reqwest::StatusCode::NOT_FOUND && !path.exists() {
        return Ok(());
    }
    response
        .error_for_status_ref()
        .map_err(|error| error.to_string())?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if bytes.len() + chunk.len() > 2_000_000 {
            return Err("Patch registry is too large".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    let catalog = updates::parse(&bytes, builds)?;
    if let Ok(previous) = std::fs::read(path) {
        if let Ok(previous) = updates::parse(&previous, builds) {
            updates::validate_advance(&previous, &catalog)?;
        }
    }
    let mut temp = tempfile::NamedTempFile::new_in(path.parent().ok_or("Missing cache directory")?)
        .map_err(|e| e.to_string())?;
    temp.write_all(&bytes).map_err(|e| e.to_string())?;
    temp.as_file().sync_all().map_err(|e| e.to_string())?;
    temp.persist(path).map_err(|e| e.to_string())?;
    Ok(())
}
