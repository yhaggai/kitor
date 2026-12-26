use super::*;

#[test]
fn curse_of_monkey_island_hd_keeps_the_template_separate_from_mutable_settings() {
    let profile = tempfile::tempdir().unwrap();
    let template = profile.path().join("kitor-hebrew.ini");
    let settings = profile.path().join("settings.ini");
    let mut command = Command::new("scummvm");
    assert!(prepare_settings(profile.path(), profile.path(), &mut command).is_err());
    let config = "[scummvm]\nsubtitles=true\n[comi]\nengineid=scumm\ngameid=comi\nhd_language=he\nhd_language_dir=Game/lang\npath=Game/game\n";
    fs::write(&template, config).unwrap();
    prepare_settings(profile.path(), profile.path(), &mut command).unwrap();
    assert_eq!(fs::read_to_string(&settings).unwrap(), config);
    assert_eq!(command.get_args().next().unwrap(), format!("--config={}", settings.display()).as_str());
    fs::write(&settings, "saved preferences").unwrap();
    prepare_settings(profile.path(), profile.path(), &mut Command::new("scummvm")).unwrap();
    assert_eq!(fs::read_to_string(&settings).unwrap(), "saved preferences");
    assert_eq!(fs::read_to_string(&template).unwrap(), config);
    fs::write(&template, "changed").unwrap();
    assert!(prepare_settings(profile.path(), profile.path(), &mut Command::new("scummvm")).is_err());
}
