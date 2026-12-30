//! Reviewed exceptions for already-shipped archives. Never accept rules from a download.
use crate::services::{
    game_detection,
    patch_lifecycle::{hash, safe_path, Operation, Package, Source},
    registry_service::{DetectionEdition, PatchDefinition},
};
use serde::Deserialize;
use std::{fs, path::Path, sync::OnceLock};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Catalog {
    edition_games: Vec<String>,
    rules: Vec<Rule>,
    #[cfg_attr(not(debug_assertions), allow(dead_code))]
    pub(super) overrides: Vec<String>,
}
pub(super) fn catalog() -> Result<&'static Catalog, String> {
    static DATA: OnceLock<Result<Catalog, String>> = OnceLock::new();
    DATA.get_or_init(|| {
        serde_json::from_str(include_str!(
            "../../../../patches/package-compatibility.json"
        ))
        .map_err(|e| e.to_string())
    })
    .as_ref()
    .map_err(Clone::clone)
}

#[derive(Deserialize, Clone)]
#[serde(deny_unknown_fields)]
pub(super) struct Rule {
    game: String,
    language: String,
    version: String,
    platform: String,
    filename: Option<String>,
    checksum: Option<String>,
    release_revision: Option<u64>,
    pub(super) download: Option<String>,
    require_file: Option<Fingerprint>,
    #[serde(default)]
    fallback_on_mismatch: bool,
    alternate_input: Option<Fingerprint>,
    pub(super) resource_plan: Option<String>,
}

#[derive(Deserialize, Clone)]
#[serde(deny_unknown_fields)]
struct Fingerprint {
    path: String,
    hashes: Vec<String>,
}
impl Fingerprint {
    fn matching_hash(&self, target: &Path) -> Result<Option<String>, String> {
        let path = safe_path(target, &self.path)?;
        if !path.is_file() {
            return Ok(None);
        }
        let digest = hash(&path)?;
        Ok(self.hashes.contains(&digest).then_some(digest))
    }
}

pub(super) fn edition(id: &str, target: &Path) -> Result<&'static str, String> {
    if !catalog()?.edition_games.iter().any(|game| game == id) {
        return Ok("default");
    }
    Ok(
        if game_detection::detect_registered(id, target, Some(DetectionEdition::Classic)).is_some()
        {
            "classic"
        } else {
            "remastered"
        },
    )
}

pub(super) fn select(
    id: &str,
    patch: &PatchDefinition,
    target: &Path,
    platform: &str,
) -> Result<Option<Rule>, String> {
    for rule in &catalog()?.rules {
        if rule.game != id
            || rule.platform != platform
            || rule.language != patch.language
            || rule.version != patch.version
            || rule
                .filename
                .as_ref()
                .is_some_and(|v| Some(v) != patch.filename.as_ref())
            || rule
                .checksum
                .as_ref()
                .is_some_and(|v| Some(v) != patch.checksum.as_ref())
            || rule
                .release_revision
                .is_some_and(|v| v != patch.release_revision)
        {
            continue;
        }
        if rule.fallback_on_mismatch
            && rule
                .require_file
                .as_ref()
                .is_some_and(|f| !matches!(f.matching_hash(target), Ok(Some(_))))
        {
            continue;
        }
        return Ok(Some(rule.clone()));
    }
    Ok(None)
}

pub(super) fn download(key: &str) -> Result<(String, Option<String>), String> {
    #[derive(Deserialize)]
    struct Entry {
        download_url: String,
        checksum: String,
    }
    let mut entries: std::collections::HashMap<String, Entry> =
        serde_json::from_str(include_str!("../../../../patches/compat-downloads.json"))
            .map_err(|e| e.to_string())?;
    let entry = entries
        .remove(key)
        .ok_or("Missing compatibility download")?;
    Ok((entry.download_url, Some(entry.checksum)))
}

impl Rule {
    pub(super) fn verify(
        &self,
        id: &str,
        language: &str,
        version: &str,
        target: &Path,
    ) -> Result<(), String> {
        if self.game != id || self.language != language || self.version != version {
            return Err("Unexpected compatibility package identity".into());
        }
        if let Some(file) = &self.require_file {
            if file.matching_hash(target)?.is_none() {
                return Err(format!("Unsupported or changed game build: {}", file.path));
            }
        }
        Ok(())
    }

    pub(super) fn adapt(&self, root: &Path, target: &Path) -> Result<(), String> {
        let alternate = match &self.alternate_input {
            Some(file) => file
                .matching_hash(target)?
                .map(|digest| (&file.path, digest)),
            None => None,
        };
        if self.resource_plan.is_none() && alternate.is_none() {
            return Ok(());
        }
        let manifest = root.join("patch.json");
        let mut package: Package =
            serde_json::from_slice(&fs::read(&manifest).map_err(|e| e.to_string())?)
                .map_err(|e| e.to_string())?;
        if package.scummvm_id != self.game
            || package.language != self.language
            || package.version != self.version
        {
            return Err("Unexpected package manifest identity".into());
        }
        if let Some(from) = &self.resource_plan {
            let plan = package
                .platforms
                .get(from)
                .ok_or("Missing resource plan")?
                .clone();
            if plan.files.is_empty()
                || plan.files.iter().any(|file| {
                    file.operation != Operation::Install
                        || !matches!(file.source, Some(Source::Copy { .. }))
                })
            {
                return Err("Expected a resource-only patch".into());
            }
            package.platforms.insert(self.platform.clone(), plan);
        }
        // Some depots append a duplicate CSV fragment. Only accept reviewed input
        // hashes for deltas that read the common prefix, keeping the exact backup.
        if let Some((path, digest)) = alternate {
            let change = package
                .platforms
                .get_mut(&self.platform)
                .and_then(|plan| plan.files.iter_mut().find(|change| &change.path == path))
                .ok_or("Missing alternate input in manifest")?;
            change.original_sha256 = Some(digest);
        }
        fs::write(
            manifest,
            serde_json::to_vec(&package).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())
    }
}
