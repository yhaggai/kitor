use super::*;
use crate::services::game_detection::detect;
use ring::signature::{Ed25519KeyPair, KeyPair};
use serde_json::json;

#[test]
fn signed_registry_adds_little_misfortune_and_its_detection_rules() {
    let source: Registry =
        serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let mut bundled = source.clone();
    bundled
        .games
        .retain(|game| game.scummvm_id != "little-misfortune");
    let mut game = source
        .games
        .into_iter()
        .find(|game| game.scummvm_id == "little-misfortune")
        .unwrap();
    let artwork = json!({"banner": {"he": "https://assets.kitor.click/banners/little-misfortune/he/test.png"}});
    game.artwork = Some(artwork.clone());
    let payload = json!({"schema_version": 1, "revision": 2, "registry": {
        "metadata": source.metadata, "games": [game]
    }})
    .to_string();
    let key = Ed25519KeyPair::from_seed_unchecked(&[1; 32]).unwrap();
    let public = STANDARD.encode(key.public_key().as_ref());
    let signature = STANDARD.encode(key.sign(payload.as_bytes()).as_ref());
    let signed = json!({"payload": payload, "signature": signature});
    let dir = tempfile::tempdir().unwrap();
    let cache = dir.path().join("games.json");
    assert!(load_from(&cache, &public, &bundled).is_none());
    std::fs::write(&cache, signed.to_string()).unwrap();
    let loaded = load_from(&cache, &public, &bundled).unwrap();
    let game = &loaded.games[0];
    assert_eq!(game.scummvm_id, "little-misfortune");
    assert_eq!(game.artwork.as_ref(), Some(&artwork));

    for layout in game
        .behavior
        .detection
        .layouts
        .iter()
        .filter(|layout| layout.ancestor > 0)
    {
        let root = tempfile::tempdir().unwrap();
        for file in &layout.required_files {
            let path = root.path().join(file);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(path, []).unwrap();
        }
        let selected = if layout.ancestor == 3 {
            root.path().join("Contents/Resources/Data")
        } else {
            root.path().join("Little Misfortune_Data")
        };
        assert_eq!(
            detect(game, &selected),
            Some(root.path().canonicalize().unwrap())
        );
    }

    let older_payload = payload.replace("\"revision\":2", "\"revision\":1");
    assert_ne!(older_payload, payload);
    let older = json!({
        "payload": older_payload,
        "signature": STANDARD.encode(key.sign(older_payload.as_bytes()).as_ref()),
    });
    assert!(validate_update(&cache, older.to_string().as_bytes(), &public).is_err());
    assert!(validate_update(&cache, signed.to_string().as_bytes(), &public).is_ok());

    let mut tampered = signed;
    tampered["payload"] = json!(payload.replace("little-misfortune", "tampered"));
    std::fs::write(&cache, tampered.to_string()).unwrap();
    assert!(load_from(&cache, &public, &bundled).is_none());
}

#[test]
fn signed_store_recipes_are_verified_and_backward_compatible() {
    let bundled: Registry = serde_json::from_str(include_str!("../../../../patches/registry.json")).unwrap();
    let mut registry = serde_json::to_value(&bundled).unwrap();
    let products: serde_json::Value = serde_json::from_str(include_str!("../../../data/steam_products.json")).unwrap();
    registry["steam_products"] = products.clone();
    let key = Ed25519KeyPair::from_seed_unchecked(&[2; 32]).unwrap();
    let public = STANDARD.encode(key.public_key().as_ref());
    let envelope = |registry: &serde_json::Value| {
        let payload = json!({"schema_version": 1, "revision": 3, "registry": registry}).to_string();
        json!({"signature": STANDARD.encode(key.sign(payload.as_bytes()).as_ref()), "payload": payload}).to_string()
    };
    let (_, loaded) = verify(envelope(&registry).as_bytes(), &public, &bundled).unwrap();
    assert_eq!(loaded.steam_products.unwrap().len(), products.as_array().unwrap().len());
    assert!(loaded.games.iter().find(|game| game.scummvm_id == "sky").unwrap().gog.as_ref().unwrap().direct_install.is_some());
    registry["steam_products"][0]["cache_key"] = json!("../outside");
    assert!(verify(envelope(&registry).as_bytes(), &public, &bundled).is_err());
    registry["steam_products"] = json!([]);
    assert!(verify(envelope(&registry).as_bytes(), &public, &bundled).unwrap().1.steam_products.unwrap().is_empty());
    registry.as_object_mut().unwrap().remove("steam_products");
    assert!(verify(envelope(&registry).as_bytes(), &public, &bundled).unwrap().1.steam_products.is_none());
}
