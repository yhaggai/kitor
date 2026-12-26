#[path = "registry_vocabulary.rs"]
mod vocabulary;
pub use vocabulary::*;
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, path::Path};

#[path = "patch_catalog.rs"]
pub mod updates;
#[path = "signed_registry.rs"]
pub mod signed_registry;
#[path = "steam_recipes.rs"]
pub(crate) mod steam_recipes;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Registry {
    pub games: Vec<GameDefinition>,
    pub metadata: RegistryMetadata,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) steam_products: Option<Vec<steam_recipes::SteamProduct>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GogInstaller {
    pub id: String,
    pub name: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GogInfo {
    pub id: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slug: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub installers: Option<Vec<GogInstaller>>,
    /// Platforms verified for the English Windows offline installer/importer.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub direct_install: Option<Vec<GogInstallPlatform>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GogInstallPlatform {
    Windows,
    Osx,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Platforms {
    #[serde(default)]
    pub windows: bool,
    #[serde(default)]
    pub osx: bool,
    #[serde(default)]
    pub linux: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameDefinition {
    #[serde(default)]
    pub behavior: super::game_behavior::GameBehavior,
    pub scummvm_id: String,
    /// Date this game first appeared in the registry, as YYYY-MM-DD.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub added_on: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub steam_app_id: Option<u32>,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title_he: Option<String>,
    /// Catalog keywords such as `classic` or `detective`. A game may have several.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<Tag>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub translation_beta: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cover_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artwork: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub platforms: Option<Platforms>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub gog: Option<GogInfo>,
    /// GOG checkout link that adds this game, or the pack that sells it, to the cart.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub add_to_cart_url: Option<String>,
    pub detection_patterns: DetectionPatterns,
    pub patches: Vec<PatchDefinition>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub discover_without_patch: bool,
    // Read-only compatibility with registries created before behavior profiles.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub launch_config: Option<LaunchConfig>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub purchase_guide: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LaunchConfig {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub launcher: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subdirectory: Option<String>,
    #[serde(default)]
    pub args: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectionPatterns {
    pub unique_files: Vec<String>,
    pub file_patterns: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detection_subdirectory: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PatchDefinition {
    #[serde(default)]
    pub publish: Option<bool>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub supported_builds: Vec<SupportedBuild>,
    /// SHA-256 of original files, relative to the patch target.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub match_files: BTreeMap<String, String>,
    #[serde(default)]
    pub release_revision: u64,
    #[serde(default)]
    pub install_manifest: Option<String>,
    pub language: String,
    pub version: String,
    pub author: String,
    pub download_url: String,
    pub source_type: SourceType,
    pub checksum: Option<String>,
    pub file_size: Option<i64>,
    pub description: String,
    pub filename: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub post_install_script: Option<PostInstallScript>,
}

impl PatchDefinition {
    pub fn fingerprints(&self) -> &BTreeMap<String, String> {
        self.supported_builds.iter()
            .find(|build| Some(build.platform) == Platform::current() && !build.match_files.is_empty())
            .map_or(&self.match_files, |build| &build.match_files)
    }
}

impl GameDefinition {
    pub fn supports_current_platform(&self) -> bool {
        match Platform::current() {
            Some(Platform::Windows) => self.platforms.as_ref().is_none_or(|platforms| platforms.windows),
            Some(Platform::MacOS) => self.platforms.as_ref().is_none_or(|platforms| platforms.osx),
            _ => false,
        }
    }

    pub fn uses_file_matching(&self, language: &str) -> bool {
        self.patches.iter().any(|patch| {
            patch.language == language && !patch.fingerprints().is_empty()
        })
    }

    /// Keep the original order for unscoped languages and expose a single
    /// compatible release for each language with file matching.
    pub fn compatible_patches(
        &self,
        mut fingerprint: impl FnMut(&str) -> Option<String>,
    ) -> Vec<&PatchDefinition> {
        let mut hashes = BTreeMap::new();
        let mut best = BTreeMap::<&str, usize>::new();
        for (index, patch) in self.patches.iter().enumerate() {
            if patch.fingerprints().is_empty() || !patch.fingerprints().iter().all(|(path, expected)| {
                hashes.entry(path.as_str()).or_insert_with(|| fingerprint(path))
                    .as_ref().is_some_and(|actual| actual.eq_ignore_ascii_case(expected))
            }) {
                continue;
            }
            let selected = best.entry(&patch.language).or_insert(index);
            if patch.release_revision > self.patches[*selected].release_revision {
                *selected = index;
            }
        }
        self.patches.iter().enumerate().filter_map(|(index, patch)| {
            let include = if self.uses_file_matching(&patch.language) {
                best.get(patch.language.as_str()) == Some(&index)
            } else {
                true
            };
            include.then_some(patch)
        }).collect()
    }

    pub fn patches_for_target(
        &self,
        target: &Path,
        journals: impl IntoIterator<Item = impl AsRef<Path>>,
    ) -> Vec<&PatchDefinition> {
        use super::patch_lifecycle;
        if self.patches.iter().all(|patch| patch.fingerprints().is_empty()) {
            return self.patches.iter().collect();
        }
        let originals: Vec<_> = journals.into_iter().filter_map(|dir| {
            patch_lifecycle::original_fingerprints(dir.as_ref(), target, &self.scummvm_id).ok()
        }).collect();
        let resources = self.behavior.remastered_resources(target);
        self.compatible_patches(|path| {
            let file = patch_lifecycle::safe_path(resources.as_deref().unwrap_or(target), path).ok()?;
            if !file.is_file() {
                return None;
            }
            let actual = patch_lifecycle::hash(&file).ok()?;
            let key = path.to_ascii_lowercase();
            let mut previous = originals.iter().filter_map(|journal| {
                journal.get(&key).filter(|(_, installed)| installed == &actual)
                    .map(|(original, _)| original)
            });
            if let Some(original) = previous.next() {
                return previous.all(|other| other == original).then(|| original.clone());
            }
            Some(actual)
        })
    }

    /// The store catalog describes a translation once per language. The
    /// actual package is selected once the user has a local game directory.
    pub fn catalog_patches(&self) -> impl Iterator<Item = &PatchDefinition> {
        let mut seen = std::collections::HashSet::new();
        self.patches.iter().filter(move |patch| {
            !self.uses_file_matching(&patch.language) || seen.insert(patch.language.as_str())
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SupportedBuild {
    /// Override the package fingerprints when a native build uses a different layout.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub match_files: BTreeMap<String, String>,
    pub store: Store,
    pub platform: Platform,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub build_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub depot_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub manifest_id: Option<String>,
    pub evidence: String,
    /// Store release date in UTC, formatted as YYYY-MM-DD.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub released_on: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_seen_on: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub release_date_source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostInstallScript {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub windows: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub osx: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub linux: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistryMetadata {
    pub version: String,
    pub last_updated: String,
    pub source: String,
}

impl GameDefinition {
    pub fn is_translation_beta(&self) -> bool {
        // Older registries used the Hot Kitor category to mark beta translations.
        self.translation_beta
            .unwrap_or_else(|| self.tags.contains(&Tag::HotKitor))
    }
}

fn registry_content(development_path: &Path) -> Result<String, String> {
    if cfg!(debug_assertions) {
        match std::fs::read_to_string(development_path) {
            Ok(content) => return Ok(content),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {},
            Err(error) => return Err(format!("Registry load error: {error}")),
        }
    }
    Ok(include_str!("../../../patches/registry.json").to_owned())
}

pub fn load_registry() -> Result<Registry, String> {
    // Production trust starts with the compiled catalog. A working-directory
    // file must never replace package URLs, checksums, or launch metadata.
    let content = registry_content(Path::new("../patches/registry.json"))?;

    println!("Registry file loaded successfully, parsing JSON...");

    let mut registry: Registry = serde_json::from_str(&content).map_err(|e| {
        let err_msg = format!("Failed to parse registry JSON: {}", e);
        println!("Registry parse error: {}", err_msg);
        err_msg
    })?;

    println!(
        "Registry loaded: {} games, {} total patches",
        registry.games.len(),
        registry
            .games
            .iter()
            .map(|g| g.patches.len())
            .sum::<usize>()
    );

    // Older external registries predate behavior profiles. Use the reviewed
    // built-in behavior for known identities instead of stale saved arguments.
    let bundled: Registry = serde_json::from_str(include_str!("../../../patches/registry.json"))
        .map_err(|e| format!("Invalid bundled registry: {e}"))?;
    migrate_bundled_packages(&mut registry, &bundled);
    prepare_behaviors(&mut registry, &bundled)?;
    if let Some(online) = signed_registry::cached(&bundled) {
        if cfg!(debug_assertions) && Path::new("../patches/registry.json").is_file() {
            let local_ids: std::collections::HashSet<_> =
                registry.games.iter().map(|game| game.scummvm_id.clone()).collect();
            registry.games.extend(online.games.into_iter().filter(|game| {
                !local_ids.contains(&game.scummvm_id)
            }));
        } else {
            registry = online;
        }
    } else if signed_registry::public_key().is_none() {
        updates::merge_cached(&mut registry);
    }
    #[cfg(debug_assertions)]
    if let Some(path) = super::games::disco_elysium::preview_archive()? {
        if let Some(game) = registry.games.iter_mut().find(|g| g.scummvm_id == "disco-elysium") {
            game.patches = vec![super::games::disco_elysium::preview_definition(&path)?];
        }
    }
    #[cfg(target_os = "windows")]
    {
        use super::games::full_throttle_remastered as full_throttle;
        if !registry.games.iter().any(|game| game.scummvm_id == full_throttle::GAME) {
            let archive = full_throttle::preview_archive()?;
            registry.games.push(full_throttle::definition(archive.as_deref())?);
        }
    }
    if !cfg!(debug_assertions) {
        registry.games.retain_mut(|game| {
            let had_patches = !game.patches.is_empty();
            game.patches.retain(|patch| patch.publish != Some(false));
            !had_patches || !game.patches.is_empty() || game.discover_without_patch
        });
    }
    Ok(registry)
}

// Migrate saved catalogs from embedded patches to the reviewed download entry.
// Unknown legacy entries are removed because this build contains no payloads.
fn migrate_bundled_packages(registry: &mut Registry, bundled: &Registry) {
    for game in &mut registry.games {
        let built = bundled
            .games
            .iter()
            .find(|g| g.scummvm_id == game.scummvm_id);
        game.patches.retain_mut(|patch| {
            if patch.source_type != SourceType::Bundled {
                return true;
            }
            let Some(def) = built else { return false };
            let Some(packaged) = def
                .patches
                .iter()
                .find(|p| p.source_type != SourceType::Bundled && p.language == patch.language)
                .or_else(|| {
                    (def.behavior.bundled.is_some() || def.behavior.bundled_resource.is_some())
                        .then(|| def.patches.iter().find(|p| p.language == patch.language))
                        .flatten()
                })
            else {
                return false;
            };
            *patch = packaged.clone();
            game.behavior.bundled = def.behavior.bundled;
            game.behavior.bundled_resource = def.behavior.bundled_resource.clone();
            true
        });
    }
}

fn prepare_behaviors(registry: &mut Registry, bundled: &Registry) -> Result<(), String> {
    for game in &mut registry.games {
        if game.behavior.launch.is_none() {
            if let Some(def) = bundled
                .games
                .iter()
                .find(|g| g.scummvm_id == game.scummvm_id)
            {
                game.behavior = def.behavior.clone();
            } else if let Some(legacy) = &game.launch_config {
                let patched = super::game_behavior::LaunchProfile {
                    args: legacy.args.clone(),
                    subdirectory: legacy.subdirectory.clone(),
                    ..Default::default()
                };
                let original = super::game_behavior::LaunchProfile {
                    args: legacy
                        .args
                        .iter()
                        .filter(|a| !a.starts_with("--language="))
                        .cloned()
                        .collect(),
                    ..Default::default()
                };
                game.behavior.launch = Some(super::game_behavior::LaunchProfiles {
                    original,
                    patched,
                    original_macos: None,
                    remastered_original: None,
                    remastered_patched: None,
                });
            }
        }
        game.behavior.validate()?;
    }
    Ok(())
}

#[cfg(test)]
#[path = "registry_service/tests.rs"]
mod tests;
