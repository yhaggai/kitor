//! Repack inspected Graft and VPatch deltas as BSDIFF40 without executing installers.
use bzip2::write::BzEncoder;
use bzip2::Compression;
use std::env;
use std::fs;
use std::io::{self, Write};

fn invalid(message: &str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message)
}
fn number(value: i64) -> [u8; 8] {
    let bits = value.unsigned_abs() | if value < 0 { 1 << 63 } else { 0 };
    bits.to_le_bytes()
}
fn decode_number(bytes: &[u8]) -> io::Result<i64> {
    let bits = u64::from_le_bytes(bytes.try_into().map_err(|_| invalid("Truncated number"))?);
    let magnitude = (bits & !(1 << 63)) as i64;
    Ok(if bits >> 63 != 0 {
        -magnitude
    } else {
        magnitude
    })
}
fn u32_at(bytes: &[u8], position: usize) -> io::Result<u32> {
    Ok(u32::from_le_bytes(
        bytes
            .get(position..position + 4)
            .ok_or_else(|| invalid("Truncated number"))?
            .try_into()
            .map_err(|_| invalid("Truncated number"))?,
    ))
}
fn compressed(data: &[u8]) -> io::Result<Vec<u8>> {
    let mut encoder = BzEncoder::new(Vec::new(), Compression::best());
    encoder.write_all(data)?;
    encoder.finish()
}
fn emit(control: &[u8], diff: &[u8], extra: &[u8], size: u64) -> io::Result<Vec<u8>> {
    if !control.len().is_multiple_of(24) {
        return Err(invalid("Truncated control record"));
    }
    let mut normalized = Vec::new();
    for record in control.chunks_exact(24) {
        let x = u64::from_le_bytes(record[..8].try_into().unwrap());
        let y = u64::from_le_bytes(record[8..16].try_into().unwrap());
        let z = decode_number(&record[16..24])?;
        if x + y == 0 {
            if let Some(previous) = normalized.len().checked_sub(8) {
                let old = decode_number(&normalized[previous..])?;
                normalized[previous..].copy_from_slice(&number(
                    old.checked_add(z).ok_or_else(|| invalid("Seek overflow"))?,
                ));
            } else if z != 0 {
                normalized.extend_from_slice(record);
            }
        } else {
            normalized.extend_from_slice(record);
        }
    }
    let c = compressed(&normalized)?;
    let d = compressed(diff)?;
    let e = compressed(extra)?;
    let mut result = b"BSDIFF40".to_vec();
    result.extend_from_slice(&number(c.len() as i64));
    result.extend_from_slice(&number(d.len() as i64));
    result.extend_from_slice(&number(size as i64));
    result.extend(c);
    result.extend(d);
    result.extend(e);
    Ok(result)
}
pub fn rawbsd(raw: &[u8]) -> io::Result<Vec<u8>> {
    let (mut control, mut diff, mut extra) = (Vec::new(), Vec::new(), Vec::new());
    let (mut position, mut size) = (0usize, 0u64);
    while position < raw.len() {
        let head = raw
            .get(position..position + 24)
            .ok_or_else(|| invalid("Truncated Graft header"))?;
        let x = u64::from_le_bytes(head[..8].try_into().unwrap());
        let y = u64::from_le_bytes(head[8..16].try_into().unwrap());
        if x >= 1 << 63 || y >= 1 << 63 {
            return Err(invalid("Invalid Graft length"));
        }
        position += 24;
        let end = position
            .checked_add(x as usize)
            .and_then(|p| p.checked_add(y as usize))
            .ok_or_else(|| invalid("Graft length overflow"))?;
        let body = raw
            .get(position..end)
            .ok_or_else(|| invalid("Truncated Graft data"))?;
        control.extend_from_slice(head);
        diff.extend_from_slice(&body[..x as usize]);
        extra.extend_from_slice(&body[x as usize..]);
        position = end;
        size += x + y;
    }
    emit(&control, &diff, &extra, size)
}
pub fn vpat(raw: &[u8]) -> io::Result<Vec<(String, String, Vec<u8>)>> {
    if raw.get(..4) != Some(b"VPAT") {
        return Err(invalid("Invalid VPatch signature"));
    }
    let count = u32_at(raw, 4)?;
    if count & 0x8000_0000 == 0 {
        return Err(invalid("Unsupported VPatch format"));
    }
    let mut position = 8usize;
    let mut variants = Vec::new();
    for _ in 0..count & 0x00ff_ffff {
        let header = raw
            .get(position..position + 40)
            .ok_or_else(|| invalid("Truncated VPatch header"))?;
        let operations = u32_at(header, 0)?;
        let original = header[4..20]
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        let installed = header[20..36]
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect();
        let length = u32_at(header, 36)? as usize;
        position += 40;
        let end = position
            .checked_add(length)
            .ok_or_else(|| invalid("VPatch length overflow"))?;
        if end > raw.len() {
            return Err(invalid("Truncated VPatch body"));
        }
        let (mut control, mut diff, mut extra) = (Vec::new(), Vec::new(), Vec::new());
        let (mut old, mut size) = (0i64, 0u64);
        for _ in 0..operations {
            let op = *raw
                .get(position)
                .ok_or_else(|| invalid("Truncated VPatch operation"))?;
            position += 1;
            if op == 255 {
                position += 8;
                if position > end {
                    return Err(invalid("Truncated timestamp"));
                }
                continue;
            }
            let width = match op {
                1 | 5 => 1,
                2 | 6 => 2,
                3 | 7 => 4,
                _ => return Err(invalid("Unsupported VPatch operation")),
            };
            let bytes = raw
                .get(position..position + width)
                .ok_or_else(|| invalid("Truncated VPatch length"))?;
            let mut padded = [0u8; 4];
            padded[..width].copy_from_slice(bytes);
            let length = u32::from_le_bytes(padded) as usize;
            if length == 0 {
                return Err(invalid("Empty VPatch operation"));
            }
            position += width;
            if op <= 3 {
                let offset = u32_at(raw, position)? as i64;
                position += 4;
                control.extend_from_slice(&number(0));
                control.extend_from_slice(&number(0));
                control.extend_from_slice(&number(offset - old));
                control.extend_from_slice(&number(length as i64));
                control.extend_from_slice(&number(0));
                control.extend_from_slice(&number(0));
                diff.resize(diff.len() + length, 0);
                old = offset + length as i64;
            } else {
                let literal = raw
                    .get(position..position + length)
                    .ok_or_else(|| invalid("Truncated VPatch literal"))?;
                control.extend_from_slice(&number(0));
                control.extend_from_slice(&number(length as i64));
                control.extend_from_slice(&number(0));
                extra.extend_from_slice(literal);
                position += length;
            }
            size += length as u64;
        }
        if position != end {
            return Err(invalid("VPatch operation count mismatch"));
        }
        variants.push((original, installed, emit(&control, &diff, &extra, size)?));
    }
    if position != raw.len() {
        return Err(invalid("Unexpected VPatch data"));
    }
    Ok(variants)
}

fn main() -> io::Result<()> {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.len() < 3 {
        return Err(invalid(
            "Usage: convert_legacy_delta graft|vpatch INPUT OUTPUT [--variant N]",
        ));
    }
    let raw = fs::read(&args[1])?;
    let output = match args[0].as_str() {
        "graft" => rawbsd(&raw)?,
        "vpatch" => {
            let variant = if args.len() > 3 && args[3] == "--variant" {
                args.get(4)
                    .ok_or_else(|| invalid("Missing variant index"))?
                    .parse::<usize>()
                    .map_err(|_| invalid("Invalid variant index"))?
            } else {
                0
            };
            let (original, installed, output) = vpat(&raw)?
                .into_iter()
                .nth(variant)
                .ok_or_else(|| invalid("Variant out of range"))?;
            println!(
                "{}",
                serde_json::json!({"original_md5":original,"installed_md5":installed,"variant":variant})
            );
            output
        }
        _ => return Err(invalid("Expected graft or vpatch")),
    };
    fs::write(&args[2], output)
}

#[cfg(test)]
#[path = "convert_legacy_delta/tests.rs"]
mod convert_legacy_delta_tests;
