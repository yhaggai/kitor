
use super::*;
use crate::wire::Message;

#[test]
fn empty_file_manifest_digest_matches_empty_content() {
    let marker = Message::default().bytes(1, "data2.tag").bytes(5, [0; 20]);
    let chunk = Message::default().bytes(1, [1; 20]).number(4, 1);
    let nonempty = Message::default()
        .bytes(1, "game.exe")
        .number(2, 1)
        .bytes(5, [0; 20])
        .bytes(6, chunk.0);
    let payload = Message::default().bytes(1, marker.0).bytes(1, nonempty.0);
    let metadata = Message::default().number(1, 6311).number(2, 1);
    let mut manifest = Vec::new();
    for (magic, section) in [(0x71F617D0_u32, payload.0), (0x1F4812BE, metadata.0)] {
        manifest.extend(magic.to_le_bytes());
        manifest.extend((section.len() as u32).to_le_bytes());
        manifest.extend(section);
    }
    manifest.extend(0x32C415AB_u32.to_le_bytes());

    let files = parse(&manifest, &[], 6311, 1, false).unwrap();
    assert_eq!(files[0].sha, Sha1::digest([]).to_vec());
    assert_eq!(files[1].sha, [0; 20]);
}

#[test]
fn deponia_skips_only_optional_settings_bundle_links() {
    let path = "Deponia.app/Contents/Applications/visconfig.app/Contents/Frameworks/QtCore";
    for (depot, name, ok) in [
        (214352, path, true),
        (214351, path, false),
        (214352, "Deponia.app/Contents/MacOS/link", false),
        (
            214352,
            "Deponia.app/Contents/Applications/visconfig.app/../link",
            false,
        ),
    ] {
        let link = Message::default()
            .bytes(1, name)
            .number(3, 512)
            .bytes(7, "target");
        let marker = Message::default().bytes(1, "game").bytes(5, [0; 20]);
        let payload = Message::default().bytes(1, marker.0).bytes(1, link.0);
        let metadata = Message::default().number(1, depot as u64).number(2, 1);
        let mut manifest = Vec::new();
        for (magic, section) in [(0x71F617D0_u32, payload.0), (0x1F4812BE, metadata.0)] {
            manifest.extend(magic.to_le_bytes());
            manifest.extend((section.len() as u32).to_le_bytes());
            manifest.extend(section);
        }
        manifest.extend(0x32C415AB_u32.to_le_bytes());
        let result = parse(&manifest, &[], depot, 1, false);
        assert_eq!(result.is_ok(), ok);
        if ok {
            assert_eq!(result.unwrap().len(), 1);
        }
    }
}
