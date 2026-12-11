use super::*;
use crate::services::game_adapters::scummvm_paths;
use crate::services::game_behavior::for_game;
#[cfg(target_os = "macos")]
fn drifter_command(root: &Path) -> Result<Command, String> {
    crate::services::game_adapters::native_command(&for_game("drifter")?.launch_profile(false), root)?
        .ok_or("Missing native profile".into())
}

#[test]
fn patched_toon_runtime_is_optional_and_isolated() {
    let root = tempfile::tempdir().unwrap();
    let standard = root.path().join("standard-scummvm");
    assert_eq!(game_runtime_path(root.path(), &for_game("toonstruck").unwrap().launch_profile(true), standard.clone()), standard);
    let directory = root.path().join("scummvm-toon-hebrew");
    std::fs::create_dir(&directory).unwrap();
    let patched = directory.join(if cfg!(target_os = "windows") { "scummvm.exe" } else { "scummvm" });
    std::fs::write(&patched, b"fixture").unwrap();
    assert_eq!(game_runtime_path(root.path(), &for_game("toonstruck").unwrap().launch_profile(true), standard.clone()), standard);
    std::fs::write(directory.join("toon.dat"), b"fixture").unwrap();
    assert_eq!(game_runtime_path(root.path(), &for_game("toonstruck").unwrap().launch_profile(true), standard.clone()), patched);
    assert_eq!(game_runtime_path(root.path(), &for_game("pajama").unwrap().launch_profile(true), standard.clone()), standard);
    let mut cmd = Command::new("scummvm");
    add_runtime_data(&mut cmd, root.path(), &for_game("toonstruck").unwrap().launch_profile(true));
    assert_eq!(cmd.get_args().next().unwrap().to_string_lossy(),
        format!("--extrapath={}", directory.display()));
}

#[cfg(target_os = "macos")]
#[test]
fn drifter_launches_native_bundle_from_both_detected_and_manual_paths() {
    let root = tempfile::tempdir().unwrap();
    let bundle = root.path().join("TheDrifter.app");
    assert!(drifter_command(root.path()).is_err());
    std::fs::create_dir_all(bundle.join("Contents/MacOS")).unwrap();
    std::fs::create_dir_all(bundle.join("Contents/Resources/Data")).unwrap();
    std::fs::write(bundle.join("Contents/MacOS/The Drifter"), b"runner").unwrap();
    std::fs::write(bundle.join("Contents/Resources/Data/globalgamemanagers"), b"data").unwrap();
    for path in [root.path(), bundle.as_path()] {
        let cmd = drifter_command(path).unwrap();
        assert_eq!(cmd.get_program(), "/usr/bin/open");
        assert_eq!(
            cmd.get_args().collect::<Vec<_>>(),
            vec![std::ffi::OsStr::new("-W"), bundle.canonicalize().unwrap().as_os_str()],
        );
        assert_eq!(cmd.get_current_dir(), Some(root.path().canonicalize().unwrap().as_path()));
    }
}


#[test]
fn pajama_subtitles_do_not_depend_on_saved_launch_args() {
    let mut cmd = Command::new("scummvm");
    cmd.args(for_game("pajama").unwrap().launch_profile(true).args);
    cmd.args(["--language=he", "--fullscreen", "--auto-detect"]);
    assert!(cmd.get_args().any(|arg| arg == "--subtitles"));

    let mut other_game = Command::new("scummvm");
    other_game.args(for_game("kyra1-cd").unwrap().launch_profile(true).args);
    assert!(!other_game.get_args().any(|arg| arg == "--subtitles"));
}

#[test]
fn extra_path_is_a_single_long_option_including_spaces() {
    let mut cmd = Command::new("scummvm");
    add_game_paths(&mut cmd, Path::new("/launch folder"), Some(Path::new("/Game.app/game data")));
    assert_eq!(cmd.get_args().collect::<Vec<_>>(), vec![
        std::ffi::OsStr::new("-p"), std::ffi::OsStr::new("/launch folder"),
        std::ffi::OsStr::new("--extrapath=/Game.app/game data")]);
}

#[cfg(unix)]
#[tokio::test]
async fn immediate_launch_failure_reaches_the_caller() {
    let log = std::env::temp_dir().join(format!("kitor-failed-launch-{}.log", std::process::id()));
    let mut cmd = Command::new("/bin/sh");
    cmd.args(["-c", "echo 'invalid launch option' >&2; exit 1"]);
    let error = start_game_process(&mut cmd, &log, || {}).await.unwrap_err();
    assert!(error.contains("invalid launch option"));
    std::fs::remove_file(log).unwrap();
}

#[cfg(unix)]
#[tokio::test]
async fn running_game_reports_exit() {
    let root = tempfile::tempdir().unwrap();
    let mut cmd = Command::new("/bin/sh");
    cmd.args(["-c", "sleep 1"]);
    let (send_exit, exit) = std::sync::mpsc::channel();

    start_game_process(&mut cmd, &root.path().join("launch.log"), move || {
        send_exit.send(()).unwrap();
    })
    .await
    .unwrap();

    exit.recv_timeout(std::time::Duration::from_secs(5)).unwrap();
}

#[test]
fn launch_signature_is_isolated_and_refreshed_with_a_legacy_cache() {
    let root = tempfile::tempdir().unwrap();
    let data = root.path().join("data");
    let staging = root.path().join("launch");
    std::fs::create_dir(&data).unwrap();
    std::fs::create_dir(&staging).unwrap();
    let legacy_cache = staging.join("GEMCUT.PAK");
    std::fs::write(&legacy_cache, b"legacy").unwrap();
    let behavior = for_game("kyra1-cd").unwrap();
    let original = behavior.launch_profile(false);
    let patched = behavior.launch_profile(true);

    assert!(scummvm_paths(&original, &data, &staging).is_err());
    std::fs::write(data.join("gemcut.pak"), b"original").unwrap();
    std::fs::write(data.join("FATE.PAK"), b"conflicting signature").unwrap();
    let (launch, extra) = scummvm_paths(&original, &data, &staging).unwrap();
    assert_eq!(launch, staging.join("scummvm-detection"));
    assert_eq!(extra.as_deref(), Some(data.as_path()));
    assert_eq!(std::fs::read(launch.join("GEMCUT.PAK")).unwrap(), b"original");
    assert!(!launch.join("FATE.PAK").exists());

    std::fs::write(data.join("gemcut.pak"), b"patched").unwrap();
    assert_eq!(
        scummvm_paths(&patched, &data, &staging).unwrap(),
        (launch.clone(), Some(data.clone()))
    );
    assert_eq!(std::fs::read(launch.join("GEMCUT.PAK")).unwrap(), b"patched");
    assert_eq!(std::fs::read(legacy_cache).unwrap(), b"legacy");
    assert!(data.join("FATE.PAK").exists());
}
