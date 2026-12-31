use super::*;
use crate::services::registry_service::Platform;

#[test]
fn all_catalog_packages_have_matching_plans_and_verified_assets() {
    // Fixtures use the source registry in both debug and optimized builds;
    // the production loader intentionally uses a different release path.
    let registry: crate::services::registry_service::Registry = serde_json::from_slice(
        &fs::read("../patches/registry.json").unwrap(),
    ).unwrap();
    for game in registry.games {
        // Local previews are built from owned game data and validated by their
        // own fixture tests. Published packages must always have source plans.
        if game.patches.is_empty() || game.patches.iter().all(|patch| {
            patch.publish == Some(false) && patch.source_type == crate::services::registry_service::SourceType::LocalPreview
        }) {
            continue;
        }
        let root = Path::new("../../patches-workspace")
            .join(&game.scummvm_id)
            .join("he");
        let manifests: Vec<_> = if root.join("patch.json").is_file() {
            vec![root.join("patch.json")]
        } else {
            ["patch.windows.candidate.json", "patch.osx.candidate.json"]
                .iter().map(|name| root.join(name)).filter(|path| path.is_file()).collect()
        };
        assert!(!manifests.is_empty(), "Missing package for {}", game.scummvm_id);
        let packages: Vec<Package> = manifests.iter().map(|manifest| {
            serde_json::from_slice(&fs::read(manifest).unwrap()).unwrap()
        }).collect();
        for package in &packages {
            let downloads: serde_json::Value = serde_json::from_slice(
                &fs::read("../patches/download-packages.json").unwrap(),
            ).unwrap();
            if downloads.get(&game.scummvm_id).is_some() {
                let patch = &game.patches[0];
                let download_revision = patch.release_revision.checked_sub(package.release_revision)
                    .filter(|revision| *revision > 0)
                    .expect("Download revision must follow the source revision");
                assert_eq!(format!("{}-download{download_revision}", package.version), patch.version);
            } else {
                assert_eq!(package.version, game.patches[0].version);
            }
            assert_eq!(package.scummvm_id, game.scummvm_id);
        }
        assert_eq!(game.patches[0].install_manifest.as_deref(), Some("patch.json"));
        for platform in ["windows", "osx"] {
            let supported = game.platforms.as_ref().map(|p| match platform {
                "windows" => p.windows,
                _ => p.osx,
            }).unwrap_or(false);
            let target = match platform {
                "windows" => Platform::Windows,
                _ => Platform::MacOS,
            };
            let supported = supported && game.patches.iter().any(|patch| {
                patch.match_files.is_empty()
                    || patch.supported_builds.is_empty()
                    || patch.supported_builds.iter().any(|build| build.platform == target)
            });
            let matching: Vec<_> = packages.iter()
                .filter(|package| package.platforms.contains_key(platform)).collect();
            assert_eq!(matching.len(), usize::from(supported),
                "Registry platform mismatch or duplicate plans for {}: {}", game.scummvm_id, platform);
            if !supported {
                continue;
            }
            let package = matching[0];
            let plan = package.platforms.get(platform).unwrap();
            let files = if plan.files.is_empty() {
                &package.files
            } else {
                &plan.files
            };
            assert!(!files.is_empty());
            let mut seen = HashSet::new();
            for file in files {
                assert!(seen.insert(file.path.to_lowercase()));
                safe_path(&root, &file.path).unwrap();
                match file.source.as_ref().unwrap() {
                    Source::Copy { path, sha256 } | Source::Bsdiff { path, sha256, .. } | Source::Reconstruct { path, sha256, .. } => {
                        check_hash(&safe_path(&root, path).unwrap(), sha256).unwrap()
                    }
                    Source::Xdelta {
                        path,
                        sha256,
                        windows_tool,
                        windows_tool_sha256,
                        ..
                    } => {
                        check_hash(&safe_path(&root, path).unwrap(), sha256).unwrap();
                        check_hash(
                            &safe_path(&root, windows_tool).unwrap(),
                            windows_tool_sha256,
                        )
                        .unwrap();
                    }
                }
            }
        }
    }
}
