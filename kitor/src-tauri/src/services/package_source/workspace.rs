//! Debug builds may stage a checksum-pinned package from its workspace.
use crate::services::{
    patch_lifecycle,
    registry_service::{PatchDefinition, SourceType},
};
use std::path::{Path, PathBuf};

pub fn archive(root: &Path, id: &str, patch: &PatchDefinition) -> Result<Option<PathBuf>, String> {
    let local = patch.source_type == SourceType::LocalPreview;
    if local {
        if patch.publish != Some(false) {
            return Err("Workspace previews must be unpublished".into());
        }
        if patch.download_url != format!("local-preview://{id}")
            && patch.download_url != format!("local-preview://{id}-hd")
        {
            return Err("Preview identity does not match the package".into());
        }
    } else if patch.source_type != SourceType::GitHub
        || !super::compatibility::catalog()?
            .overrides
            .iter()
            .any(|game| game == id)
    {
        return Ok(None);
    }
    let Some(name) = patch.filename.as_deref() else {
        return if local {
            Err("Missing preview filename".into())
        } else {
            Ok(None)
        };
    };
    if !name.ends_with(".zip")
        || [id, &patch.language, name]
            .iter()
            .any(|s| s.is_empty() || *s == "." || *s == ".." || s.contains(['/', '\\', ':']))
    {
        return if local {
            Err("Invalid preview path".into())
        } else {
            Ok(None)
        };
    }
    let dir = if patch.download_url == format!("local-preview://{id}-hd") {
        "hd/dist"
    } else if local {
        "dist"
    } else {
        "native/dist"
    };
    let relative = format!("{id}/{}/{dir}/{name}", patch.language);
    let path = patch_lifecycle::safe_path(root, &relative)?;
    if path.is_file() && patch.checksum.as_deref() == Some(patch_lifecycle::hash(&path)?.as_str()) {
        return Ok(Some(path));
    }
    if local {
        return Err(format!("Missing or changed local package: {relative}"));
    }
    Ok(None)
}
