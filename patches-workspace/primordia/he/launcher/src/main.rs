use primordia_hebrew::patch_lifecycle as patch;
use std::{collections::BTreeMap, env, fs, path::PathBuf, process::Command};
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = env::args_os().collect();
    let fixture = tempfile::tempdir()?;
    let package = fixture.path().join("patch");
    fs::create_dir_all(package.join("payload"))?;
    fs::write(
        package.join("patch.json"),
        include_bytes!("../../patch.universal.candidate.json"),
    )?;
    let manifest: serde_json::Value =
        serde_json::from_slice(include_bytes!("../../patch.universal.candidate.json"))?;
    println!("Primordia Hebrew {} | Steam 27697428", manifest["version"]);
    for (file, bytes) in [
        (
            "payload/archive.json",
            include_bytes!("../../payload/archive.json").as_slice(),
        ),
        (
            "payload/layout.json",
            include_bytes!("../../payload/layout.json").as_slice(),
        ),
        (
            "payload/acsetup.cfg",
            include_bytes!("../../payload/acsetup.cfg").as_slice(),
        ),
        (
            "payload/Hebrew.tra",
            include_bytes!("../../payload/Hebrew.tra").as_slice(),
        ),
    ] {
        let path = package.join(file);
        fs::write(&path, bytes)?;
        let digest = patch::hash(&path)?;
        for os in ["windows", "osx"] {
            let files = manifest["platforms"][os]["files"]
                .as_array()
                .ok_or("missing files")?;
            let change = files
                .iter()
                .find(|f| f["source"]["path"] == file)
                .ok_or("unknown payload")?;
            if change["source"]["sha256"] != digest {
                return Err("payload mismatch".into());
            }
        }
    }
    if args.len() == 2 && args[1] == "--verify" {
        println!("Verified embedded patch inputs for Windows and macOS");
        return Ok(());
    }
    if args.len() != 3 || (args[2] != "--check" && args[2] != "--play") {
        return Err("Supply the Steam Primordia folder and --check or --play".into());
    }
    let play = args[2] == "--play";
    if play && !cfg!(windows) {
        return Err("Gameplay requires Windows".into());
    }
    let owned = PathBuf::from(&args[1]).canonicalize()?;
    if env::temp_dir().canonicalize()?.starts_with(&owned) {
        return Err("Choose a temporary directory outside your game".into());
    }
    let game = fixture.path().join("game");
    let saves = fixture.path().join("saves");
    fs::create_dir(&game)?;
    fs::create_dir(&saves)?;
    let files: BTreeMap<String, String> = serde_json::from_str(include_str!("steam.json"))?;
    println!("Checking and copying Steam files to a temporary game folder...");
    for (file, digest) in &files {
        let source = owned.join(file);
        if !fs::symlink_metadata(&source)?.is_file() || !source.canonicalize()?.starts_with(&owned)
        {
            return Err(format!("Invalid input {file}").into());
        }
        fs::copy(source, game.join(file))?;
        if patch::hash(&game.join(file))? != *digest {
            return Err(format!("Steam edition mismatch for {file}").into());
        }
    }
    fs::write(game.join("agssave.001"), b"before")?;
    let journal = patch::install(
        &package,
        "patch.json",
        &game,
        &fixture.path().join("journal"),
        "primordia",
        "he",
        manifest["version"].as_str().unwrap(),
        "windows",
    )?;
    assert_eq!(fs::read_dir(journal.join("originals"))?.count(), 3);
    let changes = manifest["platforms"]["windows"]["files"]
        .as_array()
        .unwrap();
    assert_eq!(changes.len(), 4);
    for change in changes {
        assert_eq!(
            patch::hash(&game.join(change["path"].as_str().unwrap()))?,
            change["installed_sha256"]
        );
    }
    println!("Verified four installed files on {}", env::consts::OS);
    let exit = if play {
        Some(
            Command::new(game.join("Primordia.exe"))
                .current_dir(&game)
                .args(["--windowed", "--user-conf-dir"])
                .arg(&saves)
                .arg("--user-data-dir")
                .arg(&saves)
                .env("SteamAppId", "227000")
                .env("SteamGameId", "227000")
                .status(),
        )
    } else {
        None
    };
    fs::write(game.join("after.txt"), b"after")?;
    patch::uninstall(&journal, &game)?;
    assert!(!game.join("Hebrew.tra").exists());
    for file in ["Primordia.ags", "ENGV.tmp", "acsetup.cfg"] {
        assert_eq!(patch::hash(&game.join(file))?, files[file]);
    }
    assert_eq!(fs::read(game.join("agssave.001"))?, b"before");
    assert_eq!(fs::read(game.join("after.txt"))?, b"after");
    println!("Restored originals and preserved unrelated files.");
    if let Some(result) = exit {
        if !result?.success() {
            return Err("Engine returned a failure".into());
        }
    }
    Ok(())
}
