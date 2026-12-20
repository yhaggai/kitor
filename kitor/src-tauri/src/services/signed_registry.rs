use super::{prepare_behaviors, Registry};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Deserialize;
use std::{
    collections::HashSet,
    path::{Path, PathBuf},
    sync::OnceLock,
};

pub const MAX_BYTES: usize = 8_000_000;
const PUBLIC_KEY: Option<&str> = option_env!("KITOR_REGISTRY_PUBLIC_KEY");
static CACHE: OnceLock<PathBuf> = OnceLock::new();

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    payload: String,
    signature: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Snapshot {
    schema_version: u32,
    revision: u64,
    registry: Registry,
}

pub fn public_key() -> Option<&'static str> {
    PUBLIC_KEY.filter(|key| !key.is_empty())
}

pub fn initialize(app_data: &Path) {
    let _ = CACHE.set(app_data.join("signed-game-registry.json"));
}

pub fn cache_path() -> Option<&'static Path> {
    CACHE.get().map(PathBuf::as_path)
}

fn verify(bytes: &[u8], key: &str, bundled: &Registry) -> Result<(u64, Registry), String> {
    if bytes.len() > MAX_BYTES {
        return Err("Signed game registry is too large".into());
    }
    let envelope: Envelope = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    let key = STANDARD.decode(key).map_err(|e| e.to_string())?;
    let signature = STANDARD
        .decode(envelope.signature)
        .map_err(|e| e.to_string())?;
    ring::signature::UnparsedPublicKey::new(&ring::signature::ED25519, key)
        .verify(envelope.payload.as_bytes(), &signature)
        .map_err(|_| "Invalid game registry signature")?;
    let mut snapshot: Snapshot =
        serde_json::from_str(&envelope.payload).map_err(|e| e.to_string())?;
    if snapshot.schema_version != 1 || snapshot.revision == 0 {
        return Err("Unsupported signed game registry".into());
    }
    let mut ids = HashSet::new();
    for game in &snapshot.registry.games {
        if game.scummvm_id.is_empty() || !ids.insert(&game.scummvm_id)
            || (game.gog.is_some() && (!super::super::steam_download_service::safe_recipe_path(&game.scummvm_id) || game.scummvm_id.contains('/'))) {
            return Err("Invalid or duplicate game registry ID".into());
        }
    }
    prepare_behaviors(&mut snapshot.registry, bundled)?;
    if let Some(products) = &snapshot.registry.steam_products {
        super::super::steam_download_service::validate_products(products, &snapshot.registry.games)?;
    }
    Ok((snapshot.revision, snapshot.registry))
}

fn read(path: &Path) -> Result<Vec<u8>, String> {
    use std::io::Read;
    let mut bytes = Vec::new();
    std::fs::File::open(path)
        .map_err(|e| e.to_string())?
        .take(MAX_BYTES as u64 + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    Ok(bytes)
}

fn load_from(path: &Path, key: &str, bundled: &Registry) -> Option<Registry> {
    verify(&read(path).ok()?, key, bundled)
        .ok()
        .map(|(_, registry)| registry)
}

pub fn cached(bundled: &Registry) -> Option<Registry> {
    load_from(cache_path()?, public_key()?, bundled)
}

pub fn validate_update(path: &Path, bytes: &[u8], key: &str) -> Result<(), String> {
    let bundled = serde_json::from_str(include_str!("../../../patches/registry.json"))
        .map_err(|e| e.to_string())?;
    let (revision, _) = verify(bytes, key, &bundled)?;
    if let Ok(previous) = read(path) {
        if let Ok((old_revision, _)) = verify(&previous, key, &bundled) {
            if revision < old_revision || (revision == old_revision && previous != bytes) {
                return Err("Signed game registry revision regressed or changed in place".into());
            }
        }
    }
    Ok(())
}

#[cfg(test)]
#[path = "signed_registry/tests.rs"]
mod tests;
