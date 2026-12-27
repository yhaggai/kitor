use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    process::Command,
};

pub(crate) fn profile(root: &Path) -> Result<PathBuf, String> {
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
    let resources = command
        .get_current_dir()
        .ok_or("Missing HD working directory")?;
    let bin = Path::new(command.get_program())
        .parent()
        .ok_or("Missing HD engine directory")?;
    let old = match fs::read_to_string(&settings) {
        Ok(text) => Some(text),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(e.to_string()),
    };
    let mut ini = old
        .clone()
        .unwrap_or(fs::read_to_string(template).map_err(|e| e.to_string())?);
    // The remaster uses a launcher session for widescreen presentation.
    let session = super::super::patch_lifecycle::safe_path(profile, "session")?;
    fs::create_dir_all(&session).map_err(|e| e.to_string())?;
    let mut section = "";
    for line in include_str!("comi_hd/defaults.ini").lines() {
        if line.starts_with('[') {
            section = line;
        } else if let Some((key, value)) = line.split_once('=') {
            set_entry(&mut ini, section, key, value, false);
        }
    }
    set_entry(&mut ini, "[comi]", "hd_language", "he", true);
    for (key, path) in [
        ("playtest_session", session),
        ("extrapath", resources.to_owned()),
        ("path", resources.join("Game/game")),
        ("hd_language_dir", resources.join("Game/lang")),
        ("hd_path", resources.join("Game/hd")),
        (
            "hd_aspect_ui_path",
            resources.join("Game/extracted/objects"),
        ),
        (
            "hd_scene_masks_path",
            resources.join("Game/data/scene-masks.json"),
        ),
        (
            "hd_color_grades_path",
            resources.join("Game/data/color-grades.json"),
        ),
        (
            "hd_ffmpeg_path",
            bin.join(if cfg!(windows) {
                "ffmpeg.exe"
            } else {
                "ffmpeg"
            }),
        ),
    ] {
        let value = path.to_str().ok_or("Invalid HD path")?;
        if value.contains(['\r', '\n']) {
            return Err("Invalid HD path".into());
        }
        set_entry(
            &mut ini,
            if key == "extrapath" {
                "[scummvm]"
            } else {
                "[comi]"
            },
            key,
            value,
            true,
        );
    }
    if old.as_ref() != Some(&ini) {
        let file = tempfile::NamedTempFile::new_in(profile).map_err(|e| e.to_string())?;
        fs::write(file.path(), ini).map_err(|e| e.to_string())?;
        file.persist(&settings).map_err(|e| e.to_string())?;
    }
    command
        .arg(format!("--config={}", settings.display()))
        .arg("--debuglevel=0")
        .arg("comi");
    Ok(())
}

fn set_entry(ini: &mut String, section: &str, key: &str, value: &str, replace: bool) {
    let mut lines: Vec<_> = ini.lines().collect();
    let start = match lines.iter().position(|s| s.trim() == section) {
        Some(i) => i + 1,
        None => {
            lines.push(section);
            lines.len()
        }
    };
    let end = start
        + lines[start..]
            .iter()
            .take_while(|s| !s.trim_start().starts_with('['))
            .count();
    let entry = format!("{key}={value}");
    if let Some(line) = lines[start..end]
        .iter_mut()
        .find(|s| s.split_once('=').is_some_and(|(k, _)| k.trim() == key))
    {
        if !replace || *line == entry {
            return;
        }
        *line = &entry;
    } else {
        lines.insert(end, &entry);
    }
    *ini = lines.join("\n") + "\n";
}

#[cfg(test)]
mod tests;
