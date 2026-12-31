use super::*;

#[test]
fn frontend_capabilities_match_the_import_recipes() {
    let products = products();
    let os = std::env::consts::OS;
    for product in &products {
        for recipe in &product.games {
            let caps = capabilities(product.app_id, &recipe.id);
            let expected = products.iter().find(|candidate| {
                let platforms = recipe_platforms(candidate);
                platforms.contains(&os)
                    && candidate.app_id == product.app_id
                    && candidate.games.iter().any(|game| game.id == recipe.id)
            });
            assert_eq!(caps.supported, expected.is_some(), "{}", recipe.id);
            if let Some(expected) = expected {
                assert_eq!(caps.title, expected.title);
                assert_eq!(
                    caps.games.iter().map(|g| &g.id).collect::<Vec<_>>(),
                    expected.games.iter().map(|g| &g.id).collect::<Vec<_>>()
                );
            }
        }
        assert!(!capabilities(product.app_id, "not-in-this-product").supported);
    }
    assert!(!capabilities(u32::MAX, "unknown").supported);
}

fn recipe_platforms(product: &SteamProduct) -> &'static [&'static str] {
    match product.platform.as_deref() {
        None => &["macos"],
        Some("windows") => &["windows"],
        Some("desktop") => &["macos", "windows"],
        Some(platform) => panic!("Unknown Steam recipe platform: {platform}"),
    }
}

#[test]
fn recent_steam_games_match_download_capabilities_on_each_advertised_platform() {
    let registry: serde_json::Value = serde_json::from_str(include_str!(
        "../../../../patches/registry.json"
    )).unwrap();
    let products = products();
    let games = registry["games"].as_array().unwrap();
    for game in games.iter().filter(|game| {
        (game["added_on"].as_str().is_some_and(|date| date >= "2026-12-12")
            || game["scummvm_id"] == "stasis")
            && game["steam_app_id"].is_number()
    }) {
        let id = game["scummvm_id"].as_str().unwrap();
        let app_id = game["steam_app_id"].as_u64().unwrap() as u32;
        for (registry_platform, os) in [("osx", "macos"), ("windows", "windows")] {
            if game["platforms"][registry_platform].as_bool() != Some(true) {
                continue;
            }
            let matching = products.iter().filter(|product| {
                product.app_id == app_id && recipe_platforms(product).contains(&os)
                    && product.games.iter().any(|recipe| recipe.id == id)
            }).collect::<Vec<_>>();
            // Discovery-only entries support installed copies without advertising downloads.
            if game["discover_without_patch"] == true
                && game["patches"].as_array().is_some_and(Vec::is_empty)
                && matching.is_empty()
            {
                if os == std::env::consts::OS {
                    assert!(!capabilities(app_id, id).supported, "{id}");
                }
                continue;
            }
            assert_eq!(matching.len(), 1, "{id} needs exactly one Steam recipe on {os}");
            let product = matching[0];
            assert!(!product.required_files.is_empty(), "{id}");
            if id == "stasis" {
                let patch = &game["patches"][0];
                assert_eq!(patch["publish"], false);
                assert_eq!(patch["source_type"], "local-preview");
                assert!(patch["supported_builds"].as_array().unwrap().iter().any(|build| {
                    build["store"] == "steam" && build["platform"] == registry_platform
                        && build["depot_id"] == product.depot_id.to_string()
                }), "{id} depot on {os}");
            }
            if os == std::env::consts::OS {
                assert!(capabilities(app_id, id).supported, "{id}");
            }
        }
    }
}

#[test]
fn all_product_paths_are_contained_and_layouts_are_explicit() {
    let root = tempfile::tempdir().unwrap();
    let mut ids = std::collections::HashSet::new();
    for product in products() {
        let platforms = recipe_platforms(&product);
        assert!(!product.games.is_empty());
        crate::services::patch_lifecycle::safe_path(root.path(), &product.cache_key).unwrap();
        for name in product.required_files.iter().chain(&product.copy_paths) {
            crate::services::patch_lifecycle::safe_path(root.path(), name).unwrap();
        }
        if matches!(product.importer, Importer::Layout) {
            assert_eq!(product.games.len(), 1);
            assert!(!product.required_files.is_empty());
            assert_ne!(product.copy_depot, !product.copy_paths.is_empty());
        }
        #[cfg(unix)]
        for path in &product.executable_paths {
            crate::services::patch_lifecycle::safe_path(root.path(), path).unwrap();
        }
        for game in product.games {
            for platform in platforms {
                assert!(
                    ids.insert((product.app_id, *platform, game.id.clone())),
                    "Overlapping Steam recipes for {} on {platform}",
                    game.id
                );
            }
            crate::services::patch_lifecycle::safe_path(root.path(), &game.id).unwrap();
            if !game.folder.is_empty() {
                crate::services::patch_lifecycle::safe_path(root.path(), &game.folder).unwrap();
            }
            for file in game.files {
                crate::services::patch_lifecycle::safe_path(root.path(), &file.name).unwrap();
            }
        }
    }
}

#[test]
fn capabilities_use_the_active_recipe_list() {
    let mut active = bundled_products();
    let product = active.iter_mut().find(|product| product.supports_current_platform());
    if let Some(product) = product {
        let id = product.games[0].id.clone();
        let app_id = product.app_id;
        product.title = "Updated catalog title".into();
        assert_eq!(capabilities_from(active, app_id, &id).title, "Updated catalog title");
        assert!(!capabilities_from(vec![], app_id, &id).supported);
    }
}
#[test]
fn primordia_steam_capability_matches_detection_and_both_launch_modes() {
    let registry: serde_json::Value =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry["games"]
        .as_array()
        .unwrap()
        .iter()
        .find(|entry| entry["scummvm_id"] == "primordia")
        .unwrap();
    assert_eq!(game["steam_app_id"], 227000);
    assert_eq!(game["platforms"]["linux"], false);
    let catalog = bundled_products();
    let pair: Vec<_> = catalog.iter().filter(|p| p.app_id == 227000).collect();
    assert_eq!(pair.len(), 2);
    for (platform, depot, selector, folder, launcher, data) in [
        (
            "osx",
            227002,
            None,
            "Primordia.app",
            "Contents/MacOS/AGS",
            "Contents/Resources/ac2game.dat",
        ),
        (
            "windows",
            227001,
            Some("windows"),
            ".",
            "Primordia.exe",
            "Primordia.ags",
        ),
    ] {
        let product = pair.iter().find(|p| p.depot_id == depot).unwrap();
        assert_eq!(product.platform.as_deref(), selector);
        assert_eq!(game["platforms"][platform], true);
        assert_eq!(product.games.len(), 1);
        assert_eq!(product.games[0].id, "primordia");
        let layout = game["behavior"]["detection"]["layouts"]
            .as_array()
            .unwrap()
            .iter()
            .find(|item| item["root"] == folder && item["data"].is_string() == (platform == "osx"))
            .unwrap();
        assert_eq!(layout["file_checks"][0]["equals"], "227000");
        let files = layout["required_files"].as_array().unwrap();
        assert_eq!(product.required_files.len(), files.len());
        assert!(files.iter().any(|file| file == data));
        assert!(files.iter().any(|file| file == launcher));
        for file in files {
            let path = file.as_str().unwrap();
            let expected = if folder == "." {
                path.to_owned()
            } else {
                format!("{folder}/{path}")
            };
            assert!(product.required_files.contains(&expected));
        }
        if platform == "osx" {
            assert_eq!(
                product.executable_paths,
                ["Primordia.app/Contents/MacOS/AGS"]
            );
            assert_eq!(product.copy_paths, ["Primordia.app"]);
        } else {
            assert!(product.copy_depot);
        }
        for mode in ["original", "patched"] {
            assert_eq!(
                game["behavior"]["launch"][mode]["commands"][platform]["program"],
                launcher
            );
        }
    }
    assert_eq!(
        capabilities(227000, "primordia").supported,
        cfg!(any(target_os = "macos", target_os = "windows"))
    );
    assert!(!capabilities(227000, "gemini-rue").supported);
    assert!(!capabilities(80310, "primordia").supported);
}

#[test]
fn chaos_on_deponia_steam_capability_matches_windows_and_macos_recipes() {
    let registry: serde_json::Value =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry["games"].as_array().unwrap().iter()
        .find(|entry| entry["scummvm_id"] == "chaos-on-deponia").unwrap();
    assert_eq!(game["steam_app_id"], 220740);
    assert_eq!(game["platforms"]["windows"], true);
    assert_eq!(game["platforms"]["osx"], true);
    let catalog = bundled_products();
    let pair: Vec<_> = catalog.iter().filter(|product| product.app_id == 220740).collect();
    assert_eq!(pair.len(), 2);
    let windows = pair.iter().find(|product| product.platform.as_deref() == Some("windows")).unwrap();
    let macos = pair.iter().find(|product| product.platform.is_none()).unwrap();
    assert_eq!(windows.depot_id, 220741);
    assert_eq!(windows.additional_depots, vec![220742]);
    assert_eq!(macos.depot_id, 220751);
    assert_eq!(macos.additional_depots, vec![220752]);
    assert!(windows.copy_depot && macos.copy_depot);
    assert_eq!(
        capabilities(220740, "chaos-on-deponia").supported,
        cfg!(any(target_os = "macos", target_os = "windows"))
    );
    assert!(!capabilities(220740, "deponia").supported);
}

#[test]
fn satinav_steam_recipes_match_detection_and_launch() {
    let registry: serde_json::Value =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let game = registry["games"].as_array().unwrap().iter()
        .find(|g| g["scummvm_id"] == "chains-of-satinav").unwrap();
    let products = bundled_products();
    let product = products.iter().find(|p| p.app_id == 203830 && p.platform.is_none()).unwrap();
    assert_eq!(product.depot_id, 203840);
    assert_eq!(product.additional_depots, [203841]);
    assert_eq!(product.platform, None);
    assert!(product.copy_depot);
    assert_eq!(product.games[0].id, "chains-of-satinav");
    assert_eq!(game["steam_app_id"], product.app_id);
    assert_eq!(game["platforms"]["windows"], true);
    assert_eq!(game["platforms"]["linux"], false);
    assert_eq!(game["platforms"]["osx"], true);
    let layout = &game["behavior"]["detection"]["layouts"][1];
    for file in layout["required_files"].as_array().unwrap() {
        let path = format!("Satinav.app/{}", file.as_str().unwrap());
        assert!(product.required_files.contains(&path));
    }
    for mode in ["original", "patched"] {
        let command = &game["behavior"]["launch"][mode]["commands"]["osx"];
        let program = format!("Satinav.app/{}", command["program"].as_str().unwrap());
        assert_eq!(product.executable_paths, [program]);
        assert_eq!(command["working_directory"], "bundle_resources");
    }
    let windows = products.iter().find(|p| p.app_id == 203830 && p.platform.as_deref() == Some("windows")).unwrap();
    assert_eq!(windows.depot_id, 203837);
    assert_eq!(windows.additional_depots, [203831]);
    assert!(windows.copy_depot);
    assert_eq!(windows.games[0].id, "chains-of-satinav");
    let windows_layout = &game["behavior"]["detection"]["layouts"][2];
    for path in windows_layout["required_files"].as_array().unwrap() {
        assert!(windows.required_files.iter().any(|file| file == path.as_str().unwrap()));
    }
    for mode in ["original", "patched"] {
        assert_eq!(game["behavior"]["launch"][mode]["commands"]["windows"]["program"], "satinav.exe");
    }
    assert_eq!(capabilities(203830, "chains-of-satinav").supported, cfg!(any(target_os = "macos", target_os = "windows")));
}
