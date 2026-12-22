//! Remote releases extend reviewed detection layouts and patch choices.
use super::*;
use std::{
    collections::{BTreeSet, HashSet},
    path::PathBuf,
    sync::OnceLock,
};

pub fn repository() -> &'static str {
    "yhaggai/kitor"
}
static CACHE: OnceLock<PathBuf> = OnceLock::new();
static BUILD_CACHE: OnceLock<PathBuf> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Catalog {
    pub schema_version: u32,
    pub catalog_revision: u64,
    pub patches: Vec<Release>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Release {
    pub scummvm_id: String,
    pub language: String,
    pub version: String,
    pub release_revision: u64,
    pub download_url: String,
    pub filename: String,
    pub checksum: String,
    pub file_size: u64,
    pub author: String,
    pub description: String,
    pub platforms: Vec<Platform>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub steam_build: Option<SteamBuild>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SteamBuild {
    pub app_id: u32,
    pub build_id: u64,
    pub depot_id: u32,
    pub manifest_id: u64,
    pub match_files: BTreeMap<String, String>,
}

impl Release {
    fn identity(&self) -> (&str, &str, Option<(u64, Platform)>) {
        (
            &self.scummvm_id,
            &self.language,
            self.steam_build
                .as_ref()
                .and_then(|build| Some((build.build_id, *self.platforms.first()?))),
        )
    }
}

pub fn initialize(app_data: &Path) {
    let _ = CACHE.set(app_data.join("patch-registry.json"));
    let _ = BUILD_CACHE.set(app_data.join("patch-builds.json"));
}
pub fn cache_path(builds: bool) -> Result<&'static Path, String> {
    let cache = if builds { &BUILD_CACHE } else { &CACHE };
    cache
        .get()
        .map(|p| p.as_path())
        .ok_or("Registry cache is not initialized".into())
}
fn token(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 160
        && value
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))
        && value != "."
        && value != ".."
}
fn valid_build(build: &SteamBuild) -> bool {
    let mut paths = HashSet::new();
    build.app_id != 0
        && build.build_id != 0
        && build.depot_id != 0
        && build.manifest_id != 0
        && (1..=32).contains(&build.match_files.len())
        && build.match_files.iter().all(|(path, hash)| {
            path.len() <= 240
                && path.split('/').all(token)
                && paths.insert(path.to_ascii_lowercase())
                && hash.len() == 64
                && hash.bytes().all(|c| c.is_ascii_hexdigit())
        })
}

pub fn parse(bytes: &[u8], builds: bool) -> Result<Catalog, String> {
    if bytes.len() > 2_000_000 {
        return Err("Patch registry is too large".into());
    }
    let catalog: Catalog = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    if catalog.schema_version != 1 || catalog.catalog_revision == 0 {
        return Err("Unsupported patch registry".into());
    }
    let mut identities = BTreeSet::new();
    for release in &catalog.patches {
        let tag = format!(
            "patch-{}-{}-v{}",
            release.scummvm_id, release.language, release.version
        );
        let expected = format!(
            "https://github.com/{}/releases/download/{tag}/{}",
            repository(),
            release.filename
        );
        if !token(&release.scummvm_id)
            || !token(&release.language)
            || !token(&release.version)
            || !token(&release.filename)
            || !release.filename.ends_with(".zip")
            || release.download_url != expected
            || release.release_revision == 0
            || release.release_revision > 9_007_199_254_740_991
            || release.checksum.len() != 64
            || !release.checksum.bytes().all(|c| c.is_ascii_hexdigit())
            || release.file_size == 0
            || release.file_size > i64::MAX as u64
            || release.platforms.is_empty()
            || release
                .platforms
                .iter()
                .any(|p| ![Platform::Windows, Platform::MacOS].contains(p))
            || release.steam_build.is_some() != builds
            || release
                .steam_build
                .as_ref()
                .is_some_and(|build| release.platforms.len() != 1 || !valid_build(build))
            || !identities.insert(release.identity())
        {
            return Err(format!(
                "Invalid or duplicate translation release: {}",
                release.scummvm_id
            ));
        }
    }
    Ok(catalog)
}

pub fn merge(registry: &mut Registry, catalog: &Catalog) {
    let Some(platform) = Platform::current() else {
        return;
    };
    for release in &catalog.patches {
        if !release.platforms.contains(&platform) {
            continue;
        }
        let Some(game) = registry
            .games
            .iter_mut()
            .find(|g| g.scummvm_id == release.scummvm_id)
        else {
            continue;
        };
        if let Some(build) = &release.steam_build {
            merge_build(game, release, build, platform);
            continue;
        }
        // The language-only feed cannot identify a particular file-matched build.
        if game.uses_file_matching(&release.language) {
            continue;
        }
        let Some(patch) = game
            .patches
            .iter_mut()
            .find(|p| p.language == release.language)
        else {
            continue;
        };
        if release.release_revision <= patch.release_revision {
            continue;
        }
        // A release version identifies immutable bytes. Never replace it in-place.
        if release.version == patch.version {
            continue;
        }
        apply_release(patch, release);
    }
}

fn apply_release(patch: &mut PatchDefinition, release: &Release) {
    patch.version = release.version.clone();
    patch.release_revision = release.release_revision;
    patch.download_url = release.download_url.clone();
    patch.filename = Some(release.filename.clone());
    patch.checksum = Some(release.checksum.to_lowercase());
    patch.file_size = Some(release.file_size as i64);
    patch.author = release.author.clone();
    patch.description = release.description.clone();
    patch.source_type = SourceType::GitHub;
    patch.install_manifest = Some("patch.json".into());
    patch.post_install_script = None;
}

fn merge_build(
    game: &mut GameDefinition,
    release: &Release,
    build: &SteamBuild,
    platform: Platform,
) {
    use super::super::game_detection::Layout;

    if game.steam_app_id != Some(build.app_id)
        || game.behavior.target != InstallTarget::GameDirectory
        || game.behavior.detection.mode != DetectionMode::Layouts
    {
        return;
    }
    // A bundled Steam file-matched release opts this game and language in.
    let Some(base) = game.patches.iter().find(|patch| {
        patch.language == release.language
            && !patch.match_files.is_empty()
            && patch
                .supported_builds
                .iter()
                .any(|entry| entry.store == Store::Steam && entry.platform == platform)
    }) else {
        return;
    };
    let build_id = build.build_id.to_string();
    if game
        .patches
        .iter()
        .filter(|patch| patch.language == release.language)
        .any(|patch| {
            patch.version == release.version
                || (patch.release_revision >= release.release_revision
                    && patch.supported_builds.iter().any(|entry| {
                        entry.store == Store::Steam
                            && entry.platform == platform
                            && entry.build_id.as_deref() == Some(build_id.as_str())
                    }))
        })
    {
        return;
    }
    let profile = game.behavior.launch_profile(false);
    let Some(command) = profile
        .commands
        .get(&platform)
        .filter(|cmd| cmd.root == LaunchRoot::GameDirectory)
    else {
        return;
    };
    let mut required_files = vec![command.program.clone()];
    required_files.extend(build.match_files.keys().cloned());
    // The layout only identifies the directory. Compatibility is checked by
    // original hashes (including originals recorded in the install journal).
    let layout = Layout {
        path_style: DetectionPathStyle::Canonical,
        root: ".".into(),
        data: ".".into(),
        ancestor: 0,
        selected_name: None,
        edition: None,
        required_files,
        required_directories: Vec::new(),
        file_checks: Vec::new(),
    };
    let mut patch = base.clone();
    apply_release(&mut patch, release);
    patch.match_files = build.match_files.clone();
    patch.supported_builds = vec![SupportedBuild {
        match_files: Default::default(),
        store: Store::Steam,
        platform,
        build_id: Some(build_id),
        depot_id: Some(build.depot_id.to_string()),
        manifest_id: Some(build.manifest_id.to_string()),
        evidence: release.download_url.clone(),
        released_on: None,
        first_seen_on: None,
        release_date_source: None,
    }];
    game.behavior.detection.layouts.push(layout);
    game.patches.push(patch);
}

pub fn merge_cached(registry: &mut Registry) {
    for builds in [false, true] {
        if let Ok(path) = cache_path(builds) {
            if let Ok(bytes) = std::fs::read(path) {
                if let Ok(catalog) = parse(&bytes, builds) {
                    merge(registry, &catalog);
                }
            }
        }
    }
}

pub fn validate_advance(previous: &Catalog, next: &Catalog) -> Result<(), String> {
    if next.catalog_revision < previous.catalog_revision {
        return Err("Registry revision moved backwards".into());
    }
    if next.catalog_revision == previous.catalog_revision
        && serde_json::to_vec(previous).unwrap() != serde_json::to_vec(next).unwrap()
    {
        return Err("Published registry revision changed in place".into());
    }
    for old in &previous.patches {
        let Some(new) = next.patches.iter().find(|p| p.identity() == old.identity()) else {
            // Accept withdrawals only for options also removed from this app's
            // bundled registry. A remote catalog cannot withdraw supported options.
            let bundled: Registry =
                serde_json::from_str(include_str!("../../../patches/registry.json"))
                    .map_err(|e| e.to_string())?;
            if bundled.games.iter().any(|game| {
                game.scummvm_id == old.scummvm_id
                    && game
                        .patches
                        .iter()
                        .any(|patch| patch.language == old.language)
            }) {
                return Err("Registry removed a published translation".into());
            }
            continue;
        };
        if new.release_revision < old.release_revision
            || (new.release_revision == old.release_revision
                && serde_json::to_vec(new).unwrap() != serde_json::to_vec(old).unwrap())
            || (new.release_revision > old.release_revision && new.version == old.version)
        {
            return Err("Published translation revision regressed or changed in place".into());
        }
    }
    Ok(())
}

#[cfg(test)]
#[path = "patch_catalog/tests.rs"]
mod tests;
