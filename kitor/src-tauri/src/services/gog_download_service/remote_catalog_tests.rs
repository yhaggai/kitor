use super::*;

#[test]
fn catalog_controls_gog_install_availability() {
    let registry = registry_service::load_registry().unwrap();
    let mut game = registry
        .games
        .into_iter()
        .find(|game| game.scummvm_id == "sky")
        .unwrap();
    let gog = game.gog.as_mut().unwrap();
    gog.direct_install = Some(vec![]);
    assert!(!supported(&game));
    game.gog.as_mut().unwrap().direct_install =
        Some(vec![registry_service::GogInstallPlatform::Windows]);
    assert_eq!(supported(&game), cfg!(target_os = "windows"));
    game.gog.as_mut().unwrap().direct_install =
        Some(vec![registry_service::GogInstallPlatform::Osx]);
    assert_eq!(supported(&game), cfg!(target_os = "macos"));
}
