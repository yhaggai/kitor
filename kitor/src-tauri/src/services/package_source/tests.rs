use super::*;

#[test]
fn silver_pines_requires_both_steam_install_markers() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "silver-pines")
        .unwrap();
    assert_eq!(game.steam_app_id, Some(2333000));
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    std::fs::write(root.join("Carpenter.exe"), []).unwrap();
    assert!(crate::services::game_adapters::detect(game, root).is_none());
    let strings = root.join("Carpenter_Data/StreamingAssets/aa/StandaloneWindows64/localization-string-tables-english(en)_assets_all.bundle");
    std::fs::create_dir_all(strings.parent().unwrap()).unwrap();
    std::fs::write(strings, []).unwrap();
    assert_eq!(
        crate::services::game_adapters::detect(game, root),
        Some(root.canonicalize().unwrap())
    );
}

#[test]
fn published_catalog_patches_are_downloadable() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    for game in registry.games {
        for patch in &game.patches {
            if patch.source_type == crate::services::registry_service::SourceType::LocalPreview {
                assert_eq!(patch.publish, Some(false));
                assert!(patch.download_url.starts_with("local-preview://"));
                assert!(patch.checksum.as_ref().is_some_and(|s| s.len() == 64));
                continue;
            }
            PackageSource::resolve_for_target(patch, &game.scummvm_id, Path::new(".")).unwrap();
            if patch
                .version
                .rsplit_once("-download")
                .is_some_and(|(_, suffix)| suffix.parse::<u64>().is_ok())
            {
                assert!(
                    patch.checksum.as_ref().is_some_and(|s| s.len() == 64),
                    "{}",
                    game.scummvm_id
                );
            }
        }
    }
}

#[test]
fn moomin_resolves_to_verified_download_without_embedded_resources() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "moomin-midsummer-madness")
        .unwrap();
    let patch = &game.patches[0];
    let resolved =
        PackageSource::resolve_for_target(patch, &game.scummvm_id, Path::new(".")).unwrap();
    let (url, checksum) = resolved.download_metadata(patch).unwrap();
    assert_eq!(url, patch.download_url);
    assert_eq!(checksum, patch.checksum);
    assert!(url.starts_with("https://github.com/yhaggai/kitor/releases/download/"));
    assert!(checksum.is_some_and(|value| value.len() == 64));
    assert!(game.behavior.bundled_resource.is_none());
}

#[test]
fn owlboy_compatibility_archives_are_downloads_with_independent_checksums() {
    for (source, suffix, expected) in [
        (
            "owlboy-windows-steam-138-4809",
            "-windows.zip",
            "858989571dfbde1f70612b268d494ae8d9326409955ad2cdae8b1460da2a702a",
        ),
        (
            "owlboy-macos-steam-138-4809",
            "-macos.zip",
            "c749082648925a3ee00cc6a4ac35c6301605bdda6aad84aa684ea8e42917beb8",
        ),
    ] {
        let (url, checksum) = compatibility::download(source).unwrap();
        assert!(url.starts_with("https://github.com/yhaggai/kitor/releases/download/"));
        assert!(url.ends_with(suffix));
        assert_eq!(checksum.as_deref(), Some(expected));
    }
}

#[test]
fn legacy_bundled_sources_are_rejected_instead_of_staged() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    let mut patch = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "moomin-midsummer-madness")
        .unwrap()
        .patches[0]
        .clone();
    patch.source_type = crate::services::registry_service::SourceType::Bundled;
    patch.download_url = "bundled://moomin-midsummer-madness/windows".into();
    assert!(PackageSource::resolve_for_target(&patch, "fixture", Path::new(".")).is_err());
}

#[test]
fn downloaded_platform_package_uses_selective_lifecycle() {
    use crate::services::patch_lifecycle as lifecycle;
    use std::io::Write;
    let d = tempfile::tempdir().unwrap();
    let game = d.path().join("game");
    let staging = d.path().join("staging");
    fs::create_dir(&game).unwrap();
    fs::create_dir(&staging).unwrap();
    fs::write(game.join("text.txt"), b"original").unwrap();
    fs::write(game.join("save.dat"), b"save").unwrap();
    let payload = d.path().join("payload");
    fs::write(&payload, b"translated").unwrap();
    let manifest = serde_json::json!({
        "schema_version": 1, "scummvm_id": "fixture", "language": "he", "version": "1",
        "filename": "fixture.zip", "platforms": {lifecycle::platform(): {"files": [
            {"path": "text.txt", "operation": "modify", "source": {"kind": "copy", "path": "payload.txt", "sha256": lifecycle::hash(&payload).unwrap()}},
            {"path": "added.txt", "operation": "install", "source": {"kind": "copy", "path": "payload.txt", "sha256": lifecycle::hash(&payload).unwrap()}}
        ]}}
    });
    let archive = d.path().join("fixture.zip");
    let mut zip = zip::ZipWriter::new(fs::File::create(&archive).unwrap());
    for (name, data) in [
        ("patch.json", serde_json::to_vec(&manifest).unwrap()),
        ("payload.txt", b"translated".to_vec()),
    ] {
        zip.start_file(
            format!("_platforms/{}/default/{name}", lifecycle::platform()),
            zip::write::SimpleFileOptions::default(),
        )
        .unwrap();
        zip.write_all(&data).unwrap();
    }
    zip.finish().unwrap();
    ResolvedPackage::from(PackageSource::Download)
        .stage(&staging, &archive, "fixture", "he", "1", &game)
        .unwrap();
    assert!(!staging.join("_platforms").exists());
    let journal = lifecycle::install(
        &staging,
        "patch.json",
        &game,
        &d.path().join("backups"),
        "fixture",
        "he",
        "1",
        lifecycle::platform(),
    )
    .unwrap();
    assert_eq!(fs::read(game.join("text.txt")).unwrap(), b"translated");
    assert_eq!(fs::read_dir(journal.join("originals")).unwrap().count(), 1);
    fs::write(game.join("later.dat"), b"later").unwrap();
    lifecycle::uninstall(&journal, &game).unwrap();
    assert_eq!(fs::read(game.join("text.txt")).unwrap(), b"original");
    assert!(!game.join("added.txt").exists());
    assert_eq!(fs::read(game.join("save.dat")).unwrap(), b"save");
    assert_eq!(fs::read(game.join("later.dat")).unwrap(), b"later");
}

#[test]
fn platform_and_edition_selection_never_falls_back_to_other_payloads() {
    let d = tempfile::tempdir().unwrap();
    let path = d.path().join("_platforms/windows/remastered");
    fs::create_dir_all(&path).unwrap();
    fs::write(path.join("patch.json"), b"{}").unwrap();
    assert_eq!(
        selected_root(d.path(), "tentacle", d.path(), "windows").unwrap(),
        path
    );
    assert!(selected_root(d.path(), "tentacle", d.path(), "osx").is_err());
    assert!(selected_root(d.path(), "other", d.path(), "windows").is_err());
    fs::write(d.path().join("patch.json"), b"{}").unwrap();
    assert!(selected_root(d.path(), "tentacle", d.path(), "windows").is_err());
}

#[test]
#[cfg(debug_assertions)]
fn arbitrary_local_packages_are_not_enabled_by_catalog_urls() {
    let mut patch = crate::services::registry_service::load_registry()
        .unwrap()
        .games
        .into_iter()
        .flat_map(|g| g.patches)
        .next()
        .unwrap();
    patch.source_type = crate::services::registry_service::SourceType::LocalPreview;
    patch.download_url = "file:///tmp/other.zip".into();
    assert!(PackageSource::resolve_for_target(&patch, "fixture", Path::new(".")).is_err());
}

#[test]
#[cfg(debug_assertions)]
#[ignore = "Requires KITOR_DISCO_PREVIEW; validates actual private ZIP without touching game"]
fn disco_local_preview_resolves_and_stages_verified_archive() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "disco-elysium")
        .unwrap();
    let patch = game.patches.first().expect("Local preview must be enabled");
    let source =
        PackageSource::resolve_for_target(patch, &game.scummvm_id, Path::new(".")).unwrap();
    let PackageSource::LocalPreview(path) = &source.source else {
        panic!("Expected local source")
    };
    let tmp = tempfile::tempdir().unwrap();
    let staging = tmp.path().join("stage");
    fs::create_dir(&staging).unwrap();
    source
        .stage(
            &staging,
            path,
            "disco-elysium",
            "he",
            &patch.version,
            tmp.path(),
        )
        .unwrap();
    let manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(staging.join("patch.json")).unwrap()).unwrap();
    assert_eq!(manifest["scummvm_id"], "disco-elysium");
    assert_eq!(manifest["version"], patch.version);
    let mut altered = patch.clone();
    altered.checksum = Some("0".repeat(64));
    assert!(PackageSource::resolve_for_target(&altered, &game.scummvm_id, Path::new(".")).is_err());
}

#[cfg(target_os = "windows")]
#[test]
#[ignore = "Requires the local Full Throttle Windows ZIP"]
fn full_throttle_local_archive_stages_through_kitor() {
    let registry = crate::services::registry_service::load_registry().unwrap();
    let game = registry
        .games
        .iter()
        .find(|game| game.scummvm_id == "full-throttle-remastered")
        .expect("Full Throttle local package must be configured");
    let patch = game.patches.first().unwrap();
    let source =
        PackageSource::resolve_for_target(patch, &game.scummvm_id, Path::new(".")).unwrap();
    let PackageSource::LocalPreview(path) = &source.source else {
        panic!("Expected Full Throttle to resolve to a local archive");
    };

    let fixture = tempfile::tempdir().unwrap();
    let staging = fixture.path().join("stage");
    let target = fixture.path().join("game");
    fs::create_dir(&staging).unwrap();
    fs::create_dir(&target).unwrap();
    source
        .stage(
            &staging,
            path,
            &game.scummvm_id,
            &patch.language,
            &patch.version,
            &target,
        )
        .unwrap();
    let manifest: crate::services::patch_lifecycle::Package =
        serde_json::from_slice(&fs::read(staging.join("patch.json")).unwrap()).unwrap();
    assert_eq!(manifest.scummvm_id, game.scummvm_id);
    assert_eq!(manifest.language, "he");
    assert_eq!(manifest.version, patch.version);
    let files = &manifest.platforms["windows"].files;
    assert_eq!(files.len(), 460);
    for file in files {
        let Some(crate::services::patch_lifecycle::Source::Bsdiff { path, sha256, .. }) =
            &file.source
        else {
            panic!("Expected a BSDIFF payload for {}", file.path);
        };
        let actual = crate::services::patch_lifecycle::hash(&staging.join(path)).unwrap();
        assert_eq!(&actual, sha256, "Unpacked delta hash for {}", file.path);
    }
    assert_eq!(fs::read_dir(&target).unwrap().count(), 0);

    let mut altered = patch.clone();
    altered.checksum = Some("0".repeat(64));
    assert!(PackageSource::resolve_for_target(&altered, &game.scummvm_id, Path::new(".")).is_err());
}

#[cfg(target_os = "macos")]
#[test]
#[ignore = "Requires MOOMIN_APP and the locally built two-platform archive"]
fn moomin_mac_install_and_restore() {
    use crate::services::{game_detection, patch_lifecycle as lifecycle, registry_service};
    let registry = registry_service::load_registry().unwrap();
    let id = "moomin-midsummer-madness";
    let game = registry.games.iter().find(|g| g.scummvm_id == id).unwrap();
    let patch = &game.patches[0];
    let original = Path::new(&std::env::var_os("MOOMIN_APP").unwrap())
        .canonicalize()
        .unwrap();
    assert_eq!(
        game_detection::detect(game, &original),
        Some(original.clone())
    );
    assert_eq!(
        game_detection::detect(game, original.parent().unwrap()),
        Some(original.clone())
    );
    let d = tempfile::tempdir().unwrap();
    let target = d.path().join("Summer_mac.app");
    let staging = d.path().join("staging");
    fs::create_dir(&staging).unwrap();
    let evidence: serde_json::Value = serde_json::from_str(include_str!(
        "../../../../../patches-workspace/moomin-midsummer-madness/he/compatibility.osx.json"
    ))
    .unwrap();
    let files = evidence["files"].as_array().unwrap();
    for item in files {
        let path = item["path"].as_str().unwrap();
        fs::create_dir_all(target.join(path).parent().unwrap()).unwrap();
        fs::copy(original.join(path), target.join(path)).unwrap();
    }
    let offers = game.patches_for_target(&target, std::iter::empty::<&Path>());
    assert_eq!(offers.len(), 1);
    assert_eq!(offers[0].version, patch.version);
    let source = PackageSource::resolve_for_target(patch, id, &target).unwrap();
    let PackageSource::LocalPreview(archive) = &source.source else {
        panic!("Missing local archive")
    };
    source
        .stage(&staging, archive, id, "he", &patch.version, &target)
        .unwrap();
    fs::write(target.join("save.dat"), b"original").unwrap();
    let journal = lifecycle::install(
        &staging,
        "patch.json",
        &target,
        &d.path().join("backups"),
        id,
        "he",
        &patch.version,
        "osx",
    )
    .unwrap();
    assert_eq!(
        fs::read_dir(journal.join("originals")).unwrap().count(),
        files.len()
    );
    for item in files {
        let path = target.join(item["path"].as_str().unwrap());
        assert_eq!(lifecycle::hash(&path).unwrap(), item["installed_sha256"]);
    }
    fs::write(target.join("later.dat"), b"later").unwrap();
    lifecycle::uninstall(&journal, &target).unwrap();
    for item in files {
        let path = target.join(item["path"].as_str().unwrap());
        assert_eq!(lifecycle::hash(&path).unwrap(), item["original_sha256"]);
    }
    assert_eq!(fs::read(target.join("save.dat")).unwrap(), b"original");
    assert_eq!(fs::read(target.join("later.dat")).unwrap(), b"later");
}

fn catalog_patch(id: &str) -> PatchDefinition {
    crate::services::registry_service::load_registry()
        .unwrap()
        .games
        .into_iter()
        .find(|g| g.scummvm_id == id)
        .unwrap()
        .patches
        .remove(0)
}

#[cfg(debug_assertions)]
#[test]
fn workspace_previews_require_matching_identity_safe_filename_and_checksum() {
    let root = tempfile::tempdir().unwrap();
    let mut patch = catalog_patch("primordia");
    patch.language = "he-x-dub".into();
    patch.filename = Some("sample.zip".into());
    patch.download_url = "local-preview://fixture".into();
    let path = root.path().join("fixture/he-x-dub/dist/sample.zip");
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(&path, b"preview").unwrap();
    patch.checksum = Some(crate::services::patch_lifecycle::hash(&path).unwrap());
    let resolve = |p: &PatchDefinition| workspace::archive(root.path(), "fixture", p);
    assert_eq!(resolve(&patch).unwrap(), Some(path.clone()));
    patch.filename = Some("../dist/sample.zip".into());
    assert!(resolve(&patch).is_err());
    patch.filename = Some("sample.zip".into());
    patch.publish = Some(true);
    assert!(resolve(&patch).is_err());
    patch.publish = Some(false);
    patch.download_url = "local-preview://other".into();
    assert!(resolve(&patch).is_err());
    patch.download_url = "local-preview://fixture-hd".into();
    let hd = root.path().join("fixture/he-x-dub/hd/dist/sample.zip");
    fs::create_dir_all(hd.parent().unwrap()).unwrap();
    fs::rename(path, &hd).unwrap();
    assert_eq!(resolve(&patch).unwrap(), Some(hd.clone()));
    fs::write(hd, b"changed").unwrap();
    assert!(resolve(&patch).is_err());
}

#[test]
fn build_selection_preserves_windows_fallback_and_macos_executable_guard() {
    let patch = catalog_patch("owlboy");
    let root = tempfile::tempdir().unwrap();
    let select = |platform| compatibility::select("owlboy", &patch, root.path(), platform).unwrap();
    assert!(select("windows").is_none());
    let rule = select("osx").unwrap();
    assert_eq!(
        rule.download.as_deref(),
        Some("owlboy-macos-steam-138-4809")
    );
    fs::write(root.path().join("Owlboy.exe"), b"unknown").unwrap();
    assert!(rule
        .verify("owlboy", "he", &patch.version, root.path())
        .is_err());
    assert!(select("windows").is_none());
    assert!(compatibility::select("other", &patch, root.path(), "osx")
        .unwrap()
        .is_none());
}

#[test]
fn legacy_resource_plan_is_checksum_pinned_and_copy_only() {
    let mut patch = catalog_patch("sq4");
    let root = tempfile::tempdir().unwrap();
    patch.version = "0.1.0-download1".into();
    patch.filename = Some("sq4-he-0.1.0-download1.zip".into());
    patch.checksum = None;
    let select = |p: &PatchDefinition| compatibility::select("sq4", p, root.path(), "osx").unwrap();
    assert!(select(&patch).is_none());
    patch.checksum =
        Some("98149fc0bcfb14671e356bad7544074e9510f1e5319fddab45dd8a045f2534fb".into());
    let rule = select(&patch).unwrap();
    let path = root.path().join("patch.json");
    for operation in ["install", "modify"] {
        let manifest = serde_json::json!({
            "schema_version":1,"scummvm_id":"sq4","version":patch.version,"language":"he",
            "filename":patch.filename,"platforms":{"windows":{"files":[{
                "operation":operation,"path":"text","source":{"kind":"copy","path":"data","sha256":"0".repeat(64)}
            }]}}
        });
        fs::write(&path, manifest.to_string()).unwrap();
        let result = rule.adapt(root.path(), root.path());
        if operation == "install" {
            result.unwrap();
            let updated: serde_json::Value =
                serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
            assert_eq!(updated["platforms"]["osx"]["files"][0]["path"], "text");
            assert_eq!(updated["platforms"]["osx"], updated["platforms"]["windows"]);
        } else {
            assert!(result.is_err());
            assert_eq!(fs::read_to_string(&path).unwrap(), manifest.to_string());
        }
    }
}

#[test]
fn alternate_input_changes_only_the_pinned_manifest_entry() {
    let dir = tempfile::tempdir().unwrap();
    let input = dir.path().join("input.csv");
    fs::write(&input, b"known alternate").unwrap();
    let digest = crate::services::patch_lifecycle::hash(&input).unwrap();
    let rule: compatibility::Rule = serde_json::from_value(serde_json::json!({
        "game": "fixture", "version": "1", "language": "he", "platform": "osx",
        "alternate_input": {"path": "input.csv", "hashes": [digest]}
    }))
    .unwrap();
    let path = dir.path().join("patch.json");
    let manifest = serde_json::json!({
        "schema_version": 1, "scummvm_id": "fixture", "version": "1", "language": "he",
        "filename": "test.zip", "platforms": {"osx": {"files": [
            {"operation": "modify", "path": "input.csv", "original_sha256": "a".repeat(64)},
            {"operation": "modify", "path": "other.csv", "original_sha256": "b".repeat(64)}
        ]}}
    });
    fs::write(&path, manifest.to_string()).unwrap();
    rule.adapt(dir.path(), dir.path()).unwrap();
    let result: serde_json::Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    let files = &result["platforms"]["osx"]["files"];
    assert_eq!(files[0]["original_sha256"], digest);
    assert_eq!(files[1]["original_sha256"], "b".repeat(64));
    fs::write(&input, b"unknown").unwrap();
    fs::write(&path, manifest.to_string()).unwrap();
    rule.adapt(dir.path(), dir.path()).unwrap();
    assert_eq!(fs::read_to_string(path).unwrap(), manifest.to_string());
}

#[cfg(debug_assertions)]
#[test]
fn published_override_falls_back_to_download_if_local_copy_changes() {
    let id = "moomin-midsummer-madness";
    let mut patch = catalog_patch(id);
    let root = tempfile::tempdir().unwrap();
    let path = root
        .path()
        .join(id)
        .join("he/native/dist")
        .join(patch.filename.as_ref().unwrap());
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(&path, b"published").unwrap();
    patch.checksum = Some(crate::services::patch_lifecycle::hash(&path).unwrap());
    assert_eq!(
        workspace::archive(root.path(), id, &patch).unwrap(),
        Some(path.clone())
    );
    fs::write(&path, b"changed").unwrap();
    assert!(workspace::archive(root.path(), id, &patch)
        .unwrap()
        .is_none());
}
#[cfg(debug_assertions)]
#[test]
fn stasis_preview_requires_the_pinned_unpublished_archive() {
    let registry: crate::services::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry
        .games
        .iter()
        .find(|g| g.scummvm_id == "stasis")
        .unwrap();
    let patch = &game.patches[0];
    let tmp = tempfile::tempdir().unwrap();
    let resolve = |p: &PatchDefinition| PackageSource::resolve_for_target(p, "stasis", tmp.path());
    let mut altered = patch.clone();
    altered.publish = Some(true);
    assert!(resolve(&altered).is_err());
    altered = patch.clone();
    altered.checksum = Some("0".repeat(64));
    assert!(resolve(&altered).is_err());

    // CI runs library tests before building packages. A missing ZIP must fail closed.
    let archive = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../patches-workspace/stasis/he/dist/stasis-he-0.1.21.zip");
    if !archive.exists() {
        assert!(resolve(patch).is_err());
        return;
    }
    let source = resolve(patch).unwrap();
    assert!(matches!(&source.source, PackageSource::LocalPreview(path) if path == &archive));
    let staging = tmp.path().join("stage");
    fs::create_dir(&staging).unwrap();
    source
        .stage(
            &staging,
            &archive,
            "stasis",
            "he",
            &patch.version,
            tmp.path(),
        )
        .unwrap();
    let manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(staging.join("patch.json")).unwrap()).unwrap();
    assert_eq!(manifest["scummvm_id"], "stasis");
    assert_eq!(manifest["version"], patch.version);
    for platform in ["osx", "windows"] {
        assert!(!manifest["platforms"][platform]["files"]
            .as_array()
            .unwrap()
            .is_empty());
    }
}

#[cfg(debug_assertions)]
#[test]
fn deponia_preview_resolves_only_the_pinned_mac_archive() {
    let registry: crate::services::registry_service::Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry.games.iter().find(|g| g.scummvm_id == "deponia").unwrap();
    let patch = &game.patches[0];
    assert_eq!(patch.publish, Some(false));
    let temp = tempfile::tempdir().unwrap();
    let resolve = |p: &PatchDefinition| PackageSource::resolve_for_target(p, "deponia", temp.path());
    let mut altered = patch.clone();
    altered.checksum = Some("0".repeat(64));
    assert!(resolve(&altered).is_err());
    let archive = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../patches-workspace/deponia/he/dist")
        .join(patch.filename.as_ref().unwrap());
    if !archive.is_file() {
        assert!(resolve(patch).is_err());
        return;
    }
    let source = resolve(patch).unwrap();
    assert!(matches!(&source.source, PackageSource::LocalPreview(path) if path == &archive));
    let staging = temp.path().join("stage");
    fs::create_dir(&staging).unwrap();
    source.stage(&staging, &archive, "deponia", "he", &patch.version, temp.path()).unwrap();
    let manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(staging.join("patch.json")).unwrap()).unwrap();
    assert_eq!(manifest["scummvm_id"], "deponia");
    assert_eq!(manifest["version"], patch.version);
    assert_eq!(manifest["release_revision"], patch.release_revision);
    assert_eq!(manifest["platforms"]["osx"]["files"].as_array().unwrap().len(), 7534);
}
