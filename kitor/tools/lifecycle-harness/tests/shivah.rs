use kitor_patch_lifecycle_harness::{game_detection, patch_lifecycle, registry_service};
use sha2::{Digest, Sha256};
use std::{fs, path::Path};

#[test]
fn shivah_layouts() {
    let registry = registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "shivah")
        .unwrap();
    for (platform, env) in [("windows", "SHIVAH_WIN"), ("osx", "SHIVAH_MAC")] {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("Steam");
        let mac = platform == "osx";
        let app = root.join("Shivah.app");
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
        let archive = if mac { "ac2game.dat" } else { "Shivah.exe" };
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
        fs::write(&id, "252371").unwrap();
        assert!(game_detection::detect(game, &root).is_none());
        fs::write(id, "252370").unwrap();
        for path in [&root, &data] {
            assert_eq!(
                game_detection::detect(game, path),
                Some(data.canonicalize().unwrap())
            );
        }
        if let Some(owned) = std::env::var_os(env) {
            let owned = Path::new(&owned);
            assert_eq!(game_detection::detect(game, owned).as_deref(), Some(owned));
            let package =
                Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../patches-workspace/shivah/he");
            for name in [archive, "acsetup.cfg"] {
                fs::copy(owned.join(name), data.join(name)).unwrap();
            }
            let journal = patch_lifecycle::install(
                &package,
                "patch.json",
                &data,
                &temp.path().join("backup"),
                "shivah",
                "he",
                "1.0.0-steam-kitor2",
                platform,
            )
            .unwrap();
            assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 2);
            // Verify both room 16 sprites in the installed archive, including
            // the offset of the Windows executable's embedded CLIB.
            let installed = fs::read(data.join(archive)).unwrap();
            let base = if mac { 0 } else { 3_212_800 };
            for (offset, expected) in [
                (
                    11_996_597,
                    "9b66ed8317ffcec1488f40023a37889f2c638bcb4d22dd4051a395b8193bd14c",
                ),
                (
                    12_007_358,
                    "8754a1b88729eafc791c83c8fd127fe99213f3371b85c17655f3bde1c80a5977",
                ),
            ] {
                let start = base + offset;
                let digest = Sha256::digest(&installed[start..start + 307 * 35]);
                assert_eq!(format!("{digest:x}"), expected);
            }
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
