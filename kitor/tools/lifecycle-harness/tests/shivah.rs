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
            let candidate = std::env::var_os("SHIVAH_FONT_CANDIDATE");
            let version = "1.0.0-steam-kitor3";
            let package = candidate
                .as_ref()
                .map(std::path::PathBuf::from)
                .unwrap_or_else(|| {
                    Path::new(env!("CARGO_MANIFEST_DIR"))
                        .join("../../../patches-workspace/shivah/he")
                });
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
                version,
                platform,
            )
            .unwrap();
            assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 2);
            // Verify both room 16 sprites in the installed archive, including
            // the offset of the Windows executable's embedded CLIB.
            let installed = fs::read(data.join(archive)).unwrap();
            let base = if mac { 0 } else { 3_212_800 };
            let released_sprites = [
                (
                    11_996_597,
                    "10bf739ea27c18b393cd7214d94923a478af6a04ca768e69b764cf61e4e62a0b",
                ),
                (
                    12_007_358,
                    "54f4092201c8be47495bcc0a2062a6fccdf7ed209d915ee83a0d40417d295fc3",
                ),
            ];
            let manifest: serde_json::Value =
                serde_json::from_slice(&fs::read(package.join("patch.json")).unwrap()).unwrap();
            if candidate.is_some() {
                let expected = manifest["platforms"][platform]["files"][0]["installed_sha256"]
                    .as_str()
                    .unwrap();
                assert_eq!(format!("{:x}", Sha256::digest(&installed)), expected);
            }
            for (offset, expected) in released_sprites {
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
