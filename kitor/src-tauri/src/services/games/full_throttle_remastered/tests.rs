use super::*;
use crate::services::game_detection::{detect, FileCheck};

#[test]
fn steam_detection_requires_the_tested_executable_and_archive() {
    let fixture = tempfile::tempdir().unwrap();
    let root = fixture.path();
    let archive = root.join("full.data");
    let executable = root.join("Throttle.exe");
    let package = root.join(FILENAME);
    fs::write(&package, b"package fixture").unwrap();
    fs::write(&executable, b"executable fixture").unwrap();
    let header = b"KAPL\0\0\xc0\x3f";
    fs::write(&archive, header).unwrap();

    let mut game = definition(Some(&package)).unwrap();
    assert_eq!(game.steam_app_id, Some(228360));
    assert_eq!(game.patches[0].match_files["Throttle.exe"], WINDOWS_EXE);
    assert!(detect(&game, root).is_none());

    let checks = &mut game.behavior.detection.layouts[0].file_checks;
    let [FileCheck::Digest { values, .. }, FileCheck::Prefix { bytes, min_size, .. }] =
        checks.as_mut_slice()
    else {
        panic!("Expected executable digest and archive prefix checks");
    };
    assert_eq!(values.as_slice(), [WINDOWS_EXE]);
    assert_eq!(bytes.as_slice(), header);
    assert_eq!(*min_size, Some(5_465_581_773));
    *min_size = Some(8);
    assert!(detect(&game, root).is_none(), "executable fingerprint must match");

    let FileCheck::Digest { values, .. } =
        &mut game.behavior.detection.layouts[0].file_checks[0]
    else {
        unreachable!();
    };
    *values = vec![patch_lifecycle::hash(&executable).unwrap()];
    assert_eq!(detect(&game, root), Some(root.canonicalize().unwrap()));

    fs::write(&archive, b"BAD!\0\0\xc0\x3f").unwrap();
    assert!(detect(&game, root).is_none(), "wrong archive format");
    fs::write(&archive, &header[..7]).unwrap();
    assert!(detect(&game, root).is_none(), "truncated archive");
}

#[test]
fn native_launch_is_available_without_a_local_archive() {
    use crate::services::registry_service::Platform;

    let game = definition(None).unwrap();
    assert!(game.patches.is_empty());
    assert!(!game.behavior.detection.layouts.is_empty());
    for patched in [false, true] {
        let profile = game.behavior.launch_profile(patched);
        let command = &profile.commands[&Platform::Windows];
        assert_eq!(command.program, "Throttle.exe");
        assert_eq!(command.env["SteamAppId"], "228360");
    }
}
