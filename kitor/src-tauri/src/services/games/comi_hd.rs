use sha2::{Digest, Sha256};
use std::{fs, path::{Path, PathBuf}, process::Command};

fn profile(root: &Path) -> Result<PathBuf, String> {
    let root = root.canonicalize().map_err(|e| e.to_string())?;
    let home = std::env::home_dir().ok_or("Cannot locate user profile")?;
    let key = Sha256::digest(root.as_os_str().as_encoded_bytes());
    super::super::patch_lifecycle::safe_path(&home, &format!(".kitor/comi-hd/{key:x}"))
}

pub fn prepare(root: &Path, command: &mut Command) -> Result<(), String> {
    let profile = profile(root)?;
    fs::create_dir_all(&profile).map_err(|e| e.to_string())?;
    prepare_settings(root, &profile, command)
}

fn prepare_settings(root: &Path, profile: &Path, command: &mut Command) -> Result<(), String> {
    let template = super::super::patch_lifecycle::safe_path(root, "kitor-hebrew.ini")?;
    if super::super::patch_lifecycle::hash(&template)?
        != "e63f901f6c8d8b80b53a34720ba2d98ca81a6c0a5bd0af1015115a95477827f2"
    {
        return Err("The HD Hebrew configuration has changed".into());
    }
    let settings = super::super::patch_lifecycle::safe_path(profile, "settings.ini")?;
    if !settings.exists() {
        let file = tempfile::NamedTempFile::new_in(profile).map_err(|e| e.to_string())?;
        fs::copy(&template, file.path()).map_err(|e| e.to_string())?;
        file.persist_noclobber(&settings).map_err(|e| e.to_string())?;
    }
    command.arg(format!("--config={}", settings.display())).arg("comi");
    Ok(())
}

#[cfg(test)]
mod tests;
