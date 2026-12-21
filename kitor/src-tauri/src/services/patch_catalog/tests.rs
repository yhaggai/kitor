use super::*;
#[test]
fn withdrawn_nikud_cannot_return_from_cached_catalog() {
    let mut registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "undertale")
        .unwrap();
    let plain =
        serde_json::to_value(game.patches.iter().find(|p| p.language == "he").unwrap()).unwrap();
    let mut update = catalog();
    let release = &mut update.patches[0];
    release.scummvm_id = "undertale".into();
    release.language = "he-x-nikud".into();
    release.version = "nikud-next".into();
    release.release_revision = 2;
    release.download_url = format!(
        "https://github.com/{}/releases/download/patch-undertale-he-x-nikud-vnikud-next/patch.zip",
        repository()
    );
    assert!(parse(&serde_json::to_vec(&update).unwrap(), false).is_ok());
    merge(&mut registry, &update);
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "undertale")
        .unwrap();
    assert_eq!(
        serde_json::to_value(game.patches.iter().find(|p| p.language == "he").unwrap()).unwrap(),
        plain
    );
    assert!(!game.patches.iter().any(|p| p.language == "he-x-nikud"));
    let mut withdrawn = update.clone();
    withdrawn.catalog_revision += 1;
    withdrawn.patches.clear();
    assert!(validate_advance(&update, &withdrawn).is_ok());
    withdrawn.catalog_revision = update.catalog_revision;
    assert!(validate_advance(&update, &withdrawn).is_err());
}

fn catalog() -> Catalog {
    Catalog {
        schema_version: 1,
        catalog_revision: 1,
        patches: vec![Release {
            scummvm_id: "sq1".into(),
            language: "he".into(),
            version: "RC2-kitor1".into(),
            release_revision: 1,
            download_url: format!(
                "https://github.com/{}/releases/download/patch-sq1-he-vRC2-kitor1/patch.zip",
                repository()
            ),
            filename: "patch.zip".into(),
            checksum: "a".repeat(64),
            file_size: 123,
            author: "Translator".into(),
            description: "Corrected dialogue".into(),
            platforms: vec![Platform::Windows, Platform::MacOS],
            steam_build: None,
        }],
    }
}
#[test]
fn rejects_unsafe_or_ambiguous_catalogs() {
    let good = catalog();
    assert!(parse(&serde_json::to_vec(&good).unwrap(), false).is_ok());
    for case in 0..5 {
        let mut bad = good.clone();
        match case {
            0 => bad.patches[0].download_url = "https://example.com/patch.zip".into(),
            1 => bad.patches[0].filename = "../patch.zip".into(),
            2 => bad.patches[0].release_revision = 0,
            3 => bad.patches.push(bad.patches[0].clone()),
            _ => bad.schema_version = 2,
        }
        assert!(parse(&serde_json::to_vec(&bad).unwrap(), false).is_err());
    }
}
#[test]
fn rejects_catalog_rollback_and_same_revision_mutation() {
    let old = catalog();
    assert!(validate_advance(&old, &old).is_ok());
    let mut new = old.clone();
    new.catalog_revision = 0;
    assert!(validate_advance(&old, &new).is_err());
    new.catalog_revision = 2;
    new.patches[0].checksum = "b".repeat(64);
    assert!(validate_advance(&old, &new).is_err());
    new.patches[0].release_revision = 2;
    assert!(validate_advance(&old, &new).is_err());
    new.patches[0].version = "RC2-kitor2".into();
    assert!(validate_advance(&old, &new).is_ok());
    new.patches.clear();
    assert!(validate_advance(&old, &new).is_err());
}
#[test]
fn catalog_never_replaces_launch_or_detection_configuration() {
    let mut registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let before = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "sq1")
        .unwrap()
        .clone();
    merge(&mut registry, &catalog());
    let after = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "sq1")
        .unwrap();
    assert_eq!(
        serde_json::to_value(&before.launch_config).unwrap(),
        serde_json::to_value(&after.launch_config).unwrap()
    );
    assert_eq!(
        serde_json::to_value(&before.detection_patterns).unwrap(),
        serde_json::to_value(&after.detection_patterns).unwrap()
    );
    assert_eq!(
        serde_json::to_value(&before.behavior).unwrap(),
        serde_json::to_value(&after.behavior).unwrap()
    );
    if cfg!(any(target_os = "macos", target_os = "windows")) {
        assert_eq!(after.patches[0].version, "RC2-kitor1");
        assert_eq!(after.patches[0].release_revision, 1);
        assert!(after.patches[0].post_install_script.is_none());
    }
}

fn moomin_update() -> Catalog {
    let mut update = catalog();
    let release = &mut update.patches[0];
    release.scummvm_id = "moomin-midsummer-madness".into();
    release.version = "0.1.5".into();
    release.release_revision = 9;
    release.platforms = vec![Platform::Windows];
    release.download_url = format!(
        "https://github.com/{}/releases/download/patch-moomin-midsummer-madness-he-v0.1.5/patch.zip",
        repository()
    );
    release.steam_build = Some(SteamBuild {
        app_id: 4463520,
        build_id: 26890000,
        depot_id: 4463521,
        manifest_id: 99,
        match_files: BTreeMap::from([("Summer/new.bundle".into(), "a".repeat(64))]),
    });
    update
}

#[test]
fn build_catalog_requires_safe_unambiguous_fingerprints() {
    let update = moomin_update();
    let raw = serde_json::to_vec(&update).unwrap();
    assert!(parse(&raw, true).is_ok());
    assert!(parse(&raw, false).is_err());
    for path in ["../outside", "C:/outside", "Summer/NEW.bundle"] {
        let mut bad = update.clone();
        bad.patches[0]
            .steam_build
            .as_mut()
            .unwrap()
            .match_files
            .insert(path.into(), "b".repeat(64));
        assert!(parse(&serde_json::to_vec(&bad).unwrap(), true).is_err());
    }

    let mut next = update.clone();
    next.catalog_revision += 1;
    let mut second = next.patches[0].clone();
    second.version = "0.1.6".into();
    second.release_revision += 1;
    second.steam_build.as_mut().unwrap().build_id += 1;
    next.patches.push(second);
    assert!(validate_advance(&update, &next).is_ok());
    next.patches.remove(0);
    assert!(validate_advance(&update, &next).is_err());
}

#[test]
fn moomin_build_feed_detects_new_layout_and_matches_only_verified_original_files() {
    use crate::services::{game_detection, patch_lifecycle};

    let mut registry: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry
        .games
        .iter_mut()
        .find(|g| g.scummvm_id == "moomin-midsummer-madness")
        .unwrap();
    let old = game.patches[0].clone();
    let launch = serde_json::to_value(&game.behavior.launch).unwrap();
    let installation = tempfile::tempdir().unwrap();
    let summer = installation.path().join("Summer");
    std::fs::create_dir(&summer).unwrap();
    std::fs::write(summer.join("Adventure_UE5.exe"), b"game").unwrap();
    let bundle = summer.join("new.bundle");
    std::fs::write(&bundle, b"reviewed original").unwrap();
    assert!(game_detection::detect(game, installation.path()).is_none());

    let mut update = moomin_update();
    let release = &mut update.patches[0];
    let build = release.steam_build.as_mut().unwrap();
    build.match_files.insert(
        "Summer/new.bundle".into(),
        patch_lifecycle::hash(&bundle).unwrap(),
    );
    merge_build(
        game,
        release,
        release.steam_build.as_ref().unwrap(),
        Platform::Windows,
    );
    assert!(game_detection::detect(game, installation.path()).is_some());
    assert_eq!(serde_json::to_value(&game.behavior.launch).unwrap(), launch);
    assert_eq!(
        game.patches_for_target(installation.path(), std::iter::empty::<&Path>())[0].version,
        "0.1.5"
    );
    std::fs::write(&bundle, b"incompatible contents").unwrap();
    assert!(game
        .patches_for_target(installation.path(), std::iter::empty::<&Path>())
        .is_empty());
    assert_eq!(
        game.compatible_patches(|path| old.fingerprints().get(path).cloned())[0].version,
        old.version
    );
}
