use super::{number, rawbsd, vpat};
use bzip2::read::BzDecoder;
use std::io::Read;

fn patch_sections(patch: &[u8]) -> (Vec<u8>, Vec<u8>, Vec<u8>) {
    let c = u64::from_le_bytes(patch[8..16].try_into().unwrap()) as usize;
    let d = u64::from_le_bytes(patch[16..24].try_into().unwrap()) as usize;
    let decompress = |data: &[u8]| {
        let mut result = Vec::new();
        BzDecoder::new(data).read_to_end(&mut result).unwrap();
        result
    };
    (
        decompress(&patch[32..32 + c]),
        decompress(&patch[32 + c..32 + c + d]),
        decompress(&patch[32 + c + d..]),
    )
}
#[test]
fn converts_graft_interleaved_negative_seek() {
    let mut raw = Vec::new();
    for (x, y, z, body) in [
        (3, 2, -2, b"\x01\x02\x03XY".as_slice()),
        (2, 1, 0, b"\x04\x05!".as_slice()),
    ] {
        raw.extend(number(x));
        raw.extend(number(y));
        raw.extend(number(z));
        raw.extend(body);
    }
    let patch = rawbsd(&raw).unwrap();
    assert!(patch.starts_with(b"BSDIFF40"));
    let (control, diff, extra) = patch_sections(&patch);
    assert_eq!(control.len(), 48);
    assert_eq!(diff, [1, 2, 3, 4, 5]);
    assert_eq!(extra, b"XY!");
}
#[test]
fn converts_vpatch_copy_literal_and_timestamp() {
    let mut operations = vec![5, 2, b'X', b'Y', 1, 3];
    operations.extend(5u32.to_le_bytes());
    operations.extend([1, 2]);
    operations.extend(1u32.to_le_bytes());
    operations.push(255);
    operations.extend([0u8; 8]);
    let mut raw = b"VPAT".to_vec();
    raw.extend(0x8000_0001u32.to_le_bytes());
    raw.extend(4u32.to_le_bytes());
    raw.extend([1u8; 16]);
    raw.extend([2u8; 16]);
    raw.extend((operations.len() as u32).to_le_bytes());
    raw.extend(operations);
    let variants = vpat(&raw).unwrap();
    assert_eq!(variants.len(), 1);
    assert_eq!(variants[0].0, "01".repeat(16));
    assert_eq!(variants[0].1, "02".repeat(16));
    let (_, diff, extra) = patch_sections(&variants[0].2);
    assert_eq!(diff, [0u8; 5]);
    assert_eq!(extra, b"XY");
}
#[test]
fn preserves_initial_seek_only_control() {
    let mut raw = Vec::new();
    let mut expected_control = Vec::new();
    for value in [0, 0, 4, 3, 0, 0] {
        let encoded = number(value);
        raw.extend(encoded);
        expected_control.extend(encoded);
    }
    raw.extend([0u8; 3]);
    let (control, diff, extra) = patch_sections(&rawbsd(&raw).unwrap());
    assert_eq!(control, expected_control);
    assert_eq!(diff, [0u8; 3]);
    assert!(extra.is_empty());
}
#[test]
fn rejects_truncated_data() {
    assert!(rawbsd(&[0u8; 23]).is_err());
    let mut short_diff = Vec::new();
    for value in [4, 0, 0] {
        short_diff.extend(number(value));
    }
    short_diff.push(b'X');
    assert!(rawbsd(&short_diff).is_err());
    assert!(vpat(b"VPAT\x01\x00\x00\x80").is_err());
}
