use kitor_patch_lifecycle_harness::{game_detection, patch_lifecycle, registry_service};
use std::{fs, path::Path};

#[test]
fn gemini_rue_layouts() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "gemini-rue")
        .unwrap();
    for (platform, env) in [("windows", "GEM_WIN"), ("osx", "GEM_MAC")] {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("Steam");
        let mac = platform == "osx";
        let app = root.join("GeminiRue.app");
        let data = if mac {
            app.join("Contents/Resources")
        } else {
            root.clone()
        };
        fs::create_dir_all(&data).unwrap();
        if mac {
            fs::create_dir_all(app.join("Contents/MacOS")).unwrap();
            fs::write(app.join("Contents/MacOS/AGS"), "").unwrap();
        }
        let archive = if mac { "ac2game.dat" } else { "Gemini Rue.exe" };
        let files = if mac {
            [
                "libsteam_api.dylib",
                "libagsteam-unified.dylib",
                "ac2game.dat",
            ]
        } else {
            ["steam_api.dll", "agsteam-unified.dll", "SDL2.dll"]
        };
        for name in files
            .into_iter()
            .chain([archive, "acsetup.cfg", "speech.vox", "audio.vox"])
        {
            fs::write(data.join(name), "").unwrap();
        }
        let id = data.join("steam_appid.txt");
        fs::write(&id, "80311").unwrap();
        assert!(game_detection::detect(game, &root).is_none());
        fs::write(id, "80310").unwrap();
        for path in [&root, &data, &root] {
            assert_eq!(
                game_detection::detect(game, path),
                Some(data.canonicalize().unwrap())
            );
        }
        if let Some(owned) = std::env::var_os(env) {
            let owned = Path::new(&owned);
            assert_eq!(game_detection::detect(game, owned).as_deref(), Some(owned));
            let package = Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("../../../patches-workspace/gemini-rue/he");
            for name in [archive, "acsetup.cfg"] {
                fs::copy(owned.join(name), data.join(name)).unwrap();
            }
            let journal = patch_lifecycle::install(
                &package,
                "patch.json",
                &data,
                &temp.path().join("backup"),
                "gemini-rue",
                "he",
                "1.0.0-steam-kitor1",
                platform,
            )
            .unwrap();
            assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 2);
            fs::write(data.join("save"), "keep").unwrap();
            patch_lifecycle::uninstall(&journal, &data).unwrap();
            for name in [archive, "acsetup.cfg"] {
                assert_eq!(
                    patch_lifecycle::hash(&owned.join(name)).unwrap(),
                    patch_lifecycle::hash(&data.join(name)).unwrap()
                );
            }
            assert!(!data.join("Hebrew.tra").exists());
            assert!(!data.join("NotoSansHebrew-OFL.txt").exists());
            assert_eq!(fs::read(data.join("save")).unwrap(), b"keep");
        }
    }
}
