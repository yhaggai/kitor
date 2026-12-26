use kitor_patch_lifecycle_harness::{
    game_detection, native_launch, patch_lifecycle as lifecycle, registry_service::Registry,
};
use std::path::{Path, PathBuf};

const GAME: &str = "curse-of-monkey-island";
const REGISTRY: &str = include_str!("../../../../patches/registry.json");

fn run() -> Result<(), String> {
    let args: Vec<_> = std::env::args_os().skip(1).collect();
    let [action, folder, rest @ ..] = args.as_slice() else {
        return Err(
            "Usage: comi_patch install GAME_FOLDER | verify|launch|uninstall GAME_FOLDER JOURNAL"
                .into(),
        );
    };
    let registry: Registry = serde_json::from_str(REGISTRY).map_err(|e| e.to_string())?;
    let game = registry
        .games
        .iter()
        .find(|game| game.scummvm_id == GAME)
        .ok_or("Missing game definition")?;
    let root = game_detection::detect(game, Path::new(folder))
        .ok_or("Select a complete classic or HD installation with its Hebrew language pack.")?;
    let journal = match rest {
        [] => None,
        [path] => Some(PathBuf::from(path)),
        _ => return Err("Expected one recovery folder".into()),
    };
    let selected = game.patches_for_target(&root, journal.iter());
    let [patch] = selected.as_slice() else {
        return Err("Unsupported game files. Check the edition and existing translations.".into());
    };
    match (action.to_str(), journal) {
        (Some("install"), None) => {
            let (edition, expected) = match patch.version.as_str() {
                "1.1-kitor1" => (
                    "classic",
                    "7c826a2364c71e00709dcc6c4f7c22404be23f2deac4e3bd8ff4d42f59e09b1a",
                ),
                "2.5.5-kitor2" => (
                    "hd",
                    "782e057d3960bb2817bc3ffb68305014f4c42cbb0e7155a2e4547e2db23fce4b",
                ),
                _ => return Err("Unsupported patch version".into()),
            };
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let package = exe
                .parent()
                .ok_or("Missing installer folder")?
                .join(edition);
            if lifecycle::hash(&package.join("patch.json"))? != expected {
                return Err("Wrong or modified patch manifest".into());
            }
            let storage = std::env::home_dir()
                .ok_or("Missing home folder")?
                .join(".kitor/comi-preview");
            let journal = lifecycle::install(
                &package,
                "patch.json",
                &root,
                &storage,
                GAME,
                "he",
                &patch.version,
                lifecycle::platform(),
            )?;
            println!(
                "Installed {edition}. Keep this recovery folder: {}",
                journal.display()
            );
            for command in ["launch", "verify", "uninstall"] {
                println!(
                    ".\\comi_patch.exe {command} \"{}\" \"{}\"",
                    root.display(),
                    journal.display()
                );
            }
        }
        (Some("uninstall"), Some(journal)) => {
            if !lifecycle::matches_installation(&journal, &root, GAME)? {
                return Err("Recovery folder belongs to another installation".into());
            }
            lifecycle::uninstall(&journal, &root)?;
            println!("Restored original files.");
        }
        (Some(command @ ("verify" | "launch")), Some(journal)) => {
            let problems = lifecycle::verify_installed(&journal, &root, GAME, &patch.version)?;
            if !problems.is_empty() {
                return Err(problems.join("\n"));
            }
            println!("Installed files verified.");
            if command == "launch" {
                let profile = game.behavior.launch_profile_for_root(&root, true);
                let mut cmd = match native_launch::native_command(&profile, &root)? {
                    Some(cmd) => cmd,
                    None => {
                        let mut cmd = std::process::Command::new("scummvm");
                        cmd.arg("--path").arg(&root).args(profile.args);
                        cmd
                    }
                };
                cmd.spawn()
                    .map_err(|e| format!("Could not launch the game: {e}"))?;
            }
        }
        _ => {
            return Err(
                "Use install GAME_FOLDER or verify|launch|uninstall GAME_FOLDER JOURNAL".into(),
            )
        }
    }
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
