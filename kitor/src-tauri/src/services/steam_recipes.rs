#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ImportFile {
    pub(crate) name: String,
    pub(crate) sha256: String,
}
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct ImportRecipe {
    pub(crate) id: String,
    pub(crate) title: String,
    pub(crate) folder: String,
    pub(crate) files: Vec<ImportFile>,
}
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub(crate) enum Importer {
    Layout,
    VerifiedFiles,
}
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct SteamProduct {
    pub(crate) app_id: u32,
    pub(crate) depot_id: u32,
    #[serde(default)]
    pub(crate) additional_depots: Vec<u32>,
    #[serde(default)]
    pub(crate) platform: Option<String>,
    pub(crate) title: String,
    pub(crate) importer: Importer,
    pub(crate) cache_key: String,
    pub(crate) games: Vec<ImportRecipe>,
    #[serde(default)]
    pub(crate) required_files: Vec<String>,
    #[serde(default)]
    pub(crate) copy_paths: Vec<String>,
    #[serde(default)]
    pub(crate) lowercase_copy_paths: bool,
    #[serde(default)]
    pub(crate) copy_depot: bool,
    #[serde(default)]
    pub(crate) executable_paths: Vec<String>,
}
impl SteamProduct {
    pub(crate) fn supports_current_platform(&self) -> bool {
        match self.platform.as_deref() {
            Some("windows") => cfg!(target_os = "windows"),
            Some("desktop") => cfg!(any(target_os = "macos", target_os = "windows")),
            None => cfg!(target_os = "macos"),
            _ => false,
        }
    }
}

pub(crate) fn safe_recipe_path(path: &str) -> bool {
    !path.is_empty()
        && !path.contains(['\\', ':', '<', '>', '"', '|', '?', '*'])
        && !path.chars().any(char::is_control)
        && path.split('/').all(|part| {
            !part.is_empty()
                && part != "."
                && part != ".."
                && !part.ends_with(['.', ' '])
                && !matches!(
                    part.split('.')
                        .next()
                        .unwrap_or_default()
                        .to_ascii_uppercase()
                        .as_str(),
                    "CON"
                        | "PRN"
                        | "AUX"
                        | "NUL"
                        | "COM1"
                        | "COM2"
                        | "COM3"
                        | "COM4"
                        | "COM5"
                        | "COM6"
                        | "COM7"
                        | "COM8"
                        | "COM9"
                        | "LPT1"
                        | "LPT2"
                        | "LPT3"
                        | "LPT4"
                        | "LPT5"
                        | "LPT6"
                        | "LPT7"
                        | "LPT8"
                        | "LPT9"
                )
        })
}

pub(crate) fn validate_products(
    products: &[SteamProduct],
    games: &[super::GameDefinition],
) -> Result<(), String> {
    let mut identities = std::collections::HashSet::new();
    for product in products {
        let platforms: &[&str] = match product.platform.as_deref() {
            None => &["macos"],
            Some("windows") => &["windows"],
            Some("desktop") => &["macos", "windows"],
            _ => return Err("Unknown Steam recipe platform".into()),
        };
        if product.app_id == 0
            || product.depot_id == 0
            || product.additional_depots.contains(&0)
            || product.title.is_empty()
            || product.games.is_empty()
            || !safe_recipe_path(&product.cache_key)
            || product.cache_key.contains('/')
            || !product
                .required_files
                .iter()
                .chain(&product.copy_paths)
                .chain(&product.executable_paths)
                .all(|path| safe_recipe_path(path))
            || (matches!(product.importer, Importer::Layout)
                && (product.games.len() != 1
                    || product.required_files.is_empty()
                    || product.copy_depot == !product.copy_paths.is_empty()))
        {
            return Err(format!("Invalid Steam recipe for {}", product.app_id));
        }
        for game in &product.games {
            if !safe_recipe_path(&game.id)
                || game.id.contains('/')
                || game.title.is_empty()
                || (!game.folder.is_empty() && !safe_recipe_path(&game.folder))
                || !games.iter().any(|def| {
                    def.scummvm_id == game.id && def.steam_app_id == Some(product.app_id)
                })
                || (matches!(product.importer, Importer::VerifiedFiles) && game.files.is_empty())
                || !game.files.iter().all(|file| {
                    safe_recipe_path(&file.name)
                        && !file.name.contains('/')
                        && file.sha256.len() == 64
                        && file.sha256.bytes().all(|byte| byte.is_ascii_hexdigit())
                })
                || !platforms
                    .iter()
                    .all(|platform| identities.insert((product.app_id, *platform, &game.id)))
            {
                return Err(format!(
                    "Invalid or overlapping Steam recipe for {}",
                    game.id
                ));
            }
        }
    }
    Ok(())
}
