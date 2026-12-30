//! Resolve and stage verified translation archives before touching game files.
use super::registry_service::{PatchDefinition, SourceType};
use std::{fs, path::Path};

mod compatibility;
#[cfg(debug_assertions)]
mod workspace;

pub enum PackageSource {
    Download,
    #[cfg(any(debug_assertions, target_os = "windows"))]
    LocalPreview(std::path::PathBuf),
}

pub struct ResolvedPackage {
    pub source: PackageSource,
    rule: Option<compatibility::Rule>,
}

impl PackageSource {
    pub fn resolve_for_target(
        patch: &PatchDefinition,
        id: &str,
        target: &Path,
    ) -> Result<ResolvedPackage, String> {
        #[cfg(any(debug_assertions, target_os = "windows"))]
        if patch.source_type == SourceType::LocalPreview {
            if let Some(path) = super::game_adapters::preview_archive(id, &patch.download_url)? {
                if patch.checksum.as_deref() != Some(super::patch_lifecycle::hash(&path)?.as_str())
                {
                    return Err("Local preview changed; refresh before installing".into());
                }
                return Ok(Self::LocalPreview(path).into());
            }
        }
        #[cfg(debug_assertions)]
        if let Some(path) = workspace::archive(
            &Path::new(env!("CARGO_MANIFEST_DIR")).join("../../patches-workspace"),
            id,
            patch,
        )? {
            return Ok(Self::LocalPreview(path).into());
        }
        if matches!(
            patch.source_type,
            SourceType::Bundled | SourceType::LocalPreview
        ) || !patch.download_url.starts_with("https://")
        {
            return Err("Patch has no downloadable package; refresh the catalog".into());
        }
        Ok(ResolvedPackage {
            source: Self::Download,
            rule: compatibility::select(id, patch, target, super::patch_lifecycle::platform())?,
        })
    }
}

impl From<PackageSource> for ResolvedPackage {
    fn from(source: PackageSource) -> Self {
        Self { source, rule: None }
    }
}

impl ResolvedPackage {
    pub fn download_metadata(
        &self,
        patch: &PatchDefinition,
    ) -> Result<(String, Option<String>), String> {
        if let Some(key) = self.rule.as_ref().and_then(|r| r.download.as_deref()) {
            return compatibility::download(key);
        }
        Ok((patch.download_url.clone(), patch.checksum.clone()))
    }
    pub fn stage(
        &self,
        destination: &Path,
        archive: &Path,
        id: &str,
        language: &str,
        version: &str,
        target: &Path,
    ) -> Result<(), String> {
        if let Some(rule) = &self.rule {
            rule.verify(id, language, version, target)?;
        }
        super::file_service::validate_zip(archive)?;
        // Extract beside the destination so moving the selected platform works
        // on Windows and cannot cross filesystems. No game files are touched.
        let extracted = tempfile::Builder::new()
            .prefix("kitor-extracted-")
            .tempdir_in(destination.parent().ok_or("Missing staging parent")?)
            .map_err(|e| e.to_string())?;
        super::file_service::extract_zip(archive, extracted.path())?;
        let platform = self
            .rule
            .as_ref()
            .and_then(|r| r.resource_plan.as_deref())
            .unwrap_or_else(|| super::patch_lifecycle::platform());
        let root = selected_root(extracted.path(), id, target, platform)?;
        if let Some(rule) = &self.rule {
            rule.adapt(&root, target)?;
        }
        for entry in fs::read_dir(root).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            fs::rename(entry.path(), destination.join(entry.file_name()))
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

fn selected_root(
    root: &Path,
    id: &str,
    target: &Path,
    platform: &str,
) -> Result<std::path::PathBuf, String> {
    if !root.join("_platforms").exists() {
        return Ok(root.to_path_buf());
    }
    if root.join("patch.json").exists() {
        return Err("Ambiguous download package layout".into());
    }
    let edition = compatibility::edition(id, target)?;
    let selected = root.join("_platforms").join(platform).join(edition);
    if !selected.join("patch.json").is_file() {
        return Err("Downloaded patch does not support this platform or edition".into());
    }
    Ok(selected)
}

#[cfg(test)]
mod tests;
