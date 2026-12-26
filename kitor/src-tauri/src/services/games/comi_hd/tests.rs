use super::*;

#[test]
fn curse_of_monkey_island_hd_keeps_the_template_separate_from_mutable_settings() {
    let profile = tempfile::tempdir().unwrap();
    let template = profile.path().join("kitor-hebrew.ini");
    let settings = profile.path().join("settings.ini");
    let engine = || {
        let mut cmd = Command::new(profile.path().join("scummvm"));
        cmd.current_dir(profile.path());
        cmd
    };
    let mut command = engine();
    assert!(prepare_settings(profile.path(), profile.path(), &mut command).is_err());
    let config = "[scummvm]\nsubtitles=true\n[comi]\nengineid=scumm\ngameid=comi\nhd_language=he\nhd_language_dir=Game/lang\npath=Game/game\n";
    fs::write(&template, config).unwrap();
    prepare_settings(profile.path(), profile.path(), &mut command).unwrap();
    let fresh = fs::read_to_string(&settings).unwrap();
    let session = profile.path().join("session");
    assert!(session.is_dir());
    assert!(fresh.contains(&format!("playtest_session={}", session.display())));
    assert!(command.get_args().skip(1).eq(["--debuglevel=0", "comi"]));
    for line in [
        "hd_aspect_ratio=169",
        "gfx_mode=opengl",
        "hd_font_size=65",
        "playtest_scale=4",
        "hd_language=he",
    ] {
        assert!(fresh.lines().any(|s| s == line));
    }
    assert!(fresh.contains(&format!(
        "hd_aspect_ui_path={}",
        profile.path().join("Game/extracted/objects").display()
    )));
    assert_eq!(
        command.get_args().next().unwrap(),
        format!("--config={}", settings.display()).as_str()
    );
    fs::write(
        &settings,
        "[scummvm]\nfullscreen=false\n[comi]\nhd_language=en\nhd_font_size=72\n",
    )
    .unwrap();
    prepare_settings(profile.path(), profile.path(), &mut engine()).unwrap();
    let migrated = fs::read_to_string(&settings).unwrap();
    assert!(
        migrated.contains("fullscreen=false")
            && migrated.contains("hd_font_size=72")
            && migrated.contains("hd_language=he")
            && migrated.contains("playtest_scale=4")
    );
    prepare_settings(profile.path(), profile.path(), &mut engine()).unwrap();
    assert_eq!(fs::read_to_string(&settings).unwrap(), migrated);
    assert_eq!(fs::read_to_string(&template).unwrap(), config);
    fs::write(&template, "changed").unwrap();
    assert!(prepare_settings(profile.path(), profile.path(), &mut engine()).is_err());
}
