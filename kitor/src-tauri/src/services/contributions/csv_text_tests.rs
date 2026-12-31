use super::*;
const SOURCE: &str =
    include_str!("../../../../../patches-workspace/drifter/he/payload/translation.csv");
use std::path::Path;

#[test]
fn beta_catalog_csv_matches_worker_fixtures() {
    #[derive(Deserialize)]
    struct Fixture {
        catalog: String,
        source: String,
        expected: String,
        edits: BTreeMap<String, String>,
        rejected: BTreeMap<String, String>,
    }
    let fixtures: Vec<Fixture> =
        serde_json::from_str(include_str!("../../../../testdata/contribution-csv.json")).unwrap();
    for fixture in fixtures {
        let config = catalog(&fixture.catalog).unwrap();
        let rows = rows(config, &fixture.source).unwrap();
        assert!(fixture
            .edits
            .keys()
            .all(|key| rows.iter().any(|row| &row.key == key)));
        assert_eq!(
            apply(config, &fixture.source, &fixture.edits, true).unwrap(),
            fixture.expected,
            "{}",
            fixture.catalog
        );
        assert_eq!(
            imported_edits(config, &fixture.source, &fixture.expected).unwrap(),
            fixture.edits
        );
        assert!(apply(config, &fixture.source, &fixture.rejected, true).is_err());
    }
}

#[test]
fn nelly_subtitle_catalog_preserves_control_tokens_and_read_only_fields() {
    let config = catalog("nelly-cootalot").unwrap();
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..").join(&config.path);
    let source = std::fs::read_to_string(path).unwrap();
    let entries = rows(config, &source).unwrap();
    assert_eq!(entries.len(), 6964);
    for key in ["2:277", "2:commentary-493.24", "2:static-1"] {
        assert!(entries.iter().any(|row| row.key == key && !row.context.is_empty()));
    }
    for (key, value) in [
        ("1:277", "Different source"),
        ("3:277", "Different context"),
        ("2:454", "Password"),
        ("2:7124", "123"),
        ("2:277", "אֲנָחָה"),
        ("2:commentary-493.24", "RS: מָה?"),
        ("2:static-1", "שׁוּרָה\nחֲדָשָׁה"),
    ] {
        let edits = BTreeMap::from([(key.to_owned(), value.to_owned())]);
        assert!(apply(config, &source, &edits, true).is_err(), "{key}");
    }
    let edits = BTreeMap::from([("2:277".into(), "<i>אֲנָחָה כְּבֵדָה</i>".into())]);
    let preview = apply(config, &source, &edits, true).unwrap();
    let edited = rows(config, &preview).unwrap();
    assert_eq!(entries.len(), edited.len());
    for (before, after) in entries.iter().zip(edited) {
        assert_eq!(before.key, after.key);
        assert_eq!(before.english, after.english);
        assert_eq!(before.context, after.context);
        assert_eq!(after.hebrew, edits.get(&before.key).unwrap_or(&before.hebrew).as_str());
    }
    println!("Nelly preview SHA-256 {}", hash(preview.as_bytes()));
}

#[test]
fn desktop_loads_all_beta_sources() {
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    for config in CATALOGS.iter().filter(|c| c.id != "drifter") {
        let source = std::fs::read_to_string(root.join(&config.path)).unwrap();
        assert!(source.len() <= super::super::MAX_CATALOG_BYTES);
        let rows = rows(config, &source).unwrap();
        assert!(!rows.is_empty());
        assert!(rows.iter().all(|row| row.key.len() <= 2048));
    }
}

#[test]
fn full_roundtrip_and_single_change() {
    let rows = rows(catalog("drifter").unwrap(), SOURCE).unwrap();
    assert_eq!(rows.len(), 9799);
    assert_eq!(
        apply(catalog("drifter").unwrap(), SOURCE, &BTreeMap::new(), true).unwrap(),
        SOURCE
    );
    let row = rows
        .iter()
        .find(|r| r.english == "Ok" && r.context == "Room- Title / ContinueGame")
        .unwrap();
    let edits = BTreeMap::from([(row.key.clone(), "רדסב".into())]);
    let actual = apply(catalog("drifter").unwrap(), SOURCE, &edits, true).unwrap();
    let expected = SOURCE.replacen(
        ",1,Room- Title,ContinueGame,Ok,רושיא",
        ",1,Room- Title,ContinueGame,Ok,רדסב",
        1,
    );
    let first = actual
        .bytes()
        .zip(expected.bytes())
        .position(|(a, b)| a != b);
    assert!(
        actual == expected,
        "byte mismatch {:?}; lengths {} / {}; nearby {:?} / {:?}",
        first,
        actual.len(),
        expected.len(),
        first.map(|p| &actual.as_bytes()[p.saturating_sub(15)..(p + 20).min(actual.len())]),
        first.map(|p| &expected.as_bytes()[p.saturating_sub(15)..(p + 20).min(expected.len())])
    );
}
#[test]
fn invalid_edits_and_quoted_newlines() {
    assert!(apply(
        catalog("drifter").unwrap(),
        SOURCE,
        &BTreeMap::from([("missing".into(), "x".into())]),
        true
    )
    .is_err());
    let row = &rows(catalog("drifter").unwrap(), SOURCE).unwrap()[0];
    assert!(apply(
        catalog("drifter").unwrap(),
        SOURCE,
        &BTreeMap::from([(row.key.clone(), "".into())]),
        true
    )
    .is_err());
    let value = "שורה, \"אחת\"\nושנייה";
    let output = apply(
        catalog("drifter").unwrap(),
        SOURCE,
        &BTreeMap::from([(row.key.clone(), value.into())]),
        true,
    )
    .unwrap();
    assert_eq!(
        rows(catalog("drifter").unwrap(), &output).unwrap()[0].hebrew,
        value
    );
}


#[test]
fn source_sync_drops_applied_edits_and_preserves_pending_ones() {
    let config = catalog("undertale").unwrap();
    let source = "key,english,hebrew,status,translator_note\ndemo,Hi,שלום,draft,\nother,Hi,שלום,draft,";
    let edits = BTreeMap::from([
        ("2:demo".into(), "היי".into()),
        ("2:other".into(), "להתראות".into()),
    ]);
    let merged = source.replace("demo,Hi,שלום", "demo,Hi,היי");
    assert_eq!(
        reconcile_edits(config, source, &merged, &edits).unwrap(),
        Some(BTreeMap::from([("2:other".into(), "להתראות".into())]))
    );
    let all_merged = merged.replace("other,Hi,שלום", "other,Hi,להתראות");
    assert_eq!(
        reconcile_edits(config, source, &all_merged, &edits).unwrap(),
        Some(BTreeMap::new())
    );
    let changed = merged.replace("other,Hi", "other,Hello");
    let removed = merged.replace("\nother,Hi,שלום,draft,", "");
    assert_eq!(reconcile_edits(config, source, &changed, &edits).unwrap(), None);
    assert_eq!(reconcile_edits(config, source, &removed, &edits).unwrap(), None);
}

#[test]
fn satinav_catalog_accepts_pointed_hebrew_and_protects_controls_and_cipher() {
    let config = catalog("chains-of-satinav").unwrap();
    let source = include_str!("../../../../../patches-workspace/chains-of-satinav/he/translation-catalog.csv");
    let entries = rows(config, source).unwrap();
    let key = "2:choice/1/D102/MC1/01/D102_m01_t01";
    assert!(entries.iter().any(|row| row.key == key));
    let changes = BTreeMap::from([(key.to_owned(), "לְתַקֵּן אֶת הַכְּלוּב הַזֶּה".to_owned())]);
    assert!(apply(config, source, &changes, true).unwrap().contains("הַכְּלוּב הַזֶּה"));
    let invalid = BTreeMap::from([(key.to_owned(), "כְּלוּב<pa>".to_owned())]);
    assert!(apply(config, source, &invalid, true).is_err());
    let cipher = BTreeMap::from([("2:text/18729".to_owned(), "מִלָּה".to_owned())]);
    assert!(apply(config, source, &cipher, true).is_err());
    let unpointed = BTreeMap::from([(key.to_owned(), "לתקן את הכלוב".to_owned())]);
    assert!(apply(config, source, &unpointed, true).is_err());
    let video = "2:video.vv004/eng/7";
    assert!(entries.iter().any(|row| row.key == video));
    let dropped_break = BTreeMap::from([(
        video.to_owned(),
        "לִקְרַאת הַמְּאֹרָע הַמְשַׂמֵּחַ קָרָא הַמֶּלֶךְ לְנַעֲרֵי אַנְדֶּרְגַסְט לְהִשְׁתַּתֵּף בְּתַחֲרוּת עַלִּיזָה.".to_owned(),
    )]);
    assert!(apply(config, source, &dropped_break, true).is_err());
    let numbered = "2:text/25684";
    let original = entries.iter().find(|row| row.key == numbered).unwrap().hebrew.clone();
    let swapped = original.replacen("1.", "TMP.", 1).replacen("2.", "1.", 1).replacen("TMP.", "2.", 1);
    assert_ne!(original, swapped);
    let reordered = BTreeMap::from([(numbered.to_owned(), swapped)]);
    assert!(apply(config, source, &reordered, true).is_err());
    let newline = BTreeMap::from([("2:video.vv004/eng/1".to_owned(), "כָּךְ\nנִרְאֶה".to_owned())]);
    assert!(apply(config, source, &newline, true).is_err());
}
