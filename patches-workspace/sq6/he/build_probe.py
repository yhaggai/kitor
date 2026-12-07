"""Build the local Hebrew font and opening-caption probe for Space Quest 6."""
import argparse
import csv
import hashlib
import json
import struct
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from sci import messages, resources

ROOT = Path(__file__).resolve().parent
FONT = ROOT / "fonts/NotoSansHebrew.ttf"
SOURCE_HASHES = {
    "RESOURCE.MAP": "7ec15cbf5501af2b09e62f7a1f34d6a49d2978bf9a7b6f8c1c86c18e41a997b7",
    "RESOURCE.000": "74244198781207a1943409a6d4aea65731dc862b594c2c21a2659a1f3fe3e391",
}


def glyphs(data):
    _, count, _ = struct.unpack_from("<HHH", data)
    for index in range(count):
        offset = struct.unpack_from("<H", data, 6 + 2 * index)[0]
        width, height = data[offset:offset + 2]
        yield data[offset:offset + 2 + (width + 7) // 8 * height]


def font_patch(number, data):
    _, _, height = struct.unpack_from("<HHH", data)
    original = list(glyphs(data))
    face = ImageFont.truetype(str(FONT), max(12, height), layout_engine=ImageFont.Layout.BASIC)
    face.set_variation_by_name("Bold" if number in (0, 7, 60, 210) else "Medium")
    # SCI places every bitmap at the line top, with no per-glyph y bearing.
    latin = original[ord("x")]
    _, body_top, _, baseline = Image.frombytes("1", tuple(latin[:2]), latin[2:]).getbbox()
    letters = {code: bytes([code]).decode("cp1255") for code in range(0xe0, 0xfb)}
    bounds = {code: face.getbbox(char, anchor="ls") for code, char in letters.items()}
    body_height = -face.getbbox("מ", anchor="ls")[1]
    ascent = -min(top for _, top, _, _ in bounds.values())
    descent = max(bottom for _, _, _, bottom in bounds.values())
    scale = min((baseline - body_top) / body_height, baseline / ascent,
                (height - baseline) / descent)
    replacement = original + [b"\0\0"] * (251 - len(original))
    for letter, char in letters.items():
        left, top, right, bottom = bounds[letter]
        glyph = Image.new("L", (right - left, bottom - top))
        ImageDraw.Draw(glyph).text((-left, -top), char, font=face, anchor="ls", fill=255)
        scaled_top = round(top * scale)
        scaled_bottom = round(bottom * scale)
        glyph = glyph.resize((max(1, round(glyph.width * scale)),
                              max(1, scaled_bottom - scaled_top)),
                             Image.Resampling.LANCZOS)
        width = glyph.width + 1
        image = Image.new("1", (width, height))
        y = baseline + scaled_top
        image.paste(glyph.point(lambda pixel: 255 if pixel >= 64 else 0, "1"), (0, y))
        if not image.getbbox():
            raise ValueError(f"Empty glyph for {char}")
        replacement[letter] = bytes((width, height)) + image.tobytes()
    rebuilt = bytearray(struct.pack("<HHH", 0, len(replacement), height))
    rebuilt.extend(bytes(2 * len(replacement)))
    for index, glyph in enumerate(replacement):
        struct.pack_into("<H", rebuilt, 6 + index * 2, len(rebuilt))
        rebuilt.extend(glyph)
    assert list(glyphs(rebuilt))[:len(original)] == original
    return bytes(rebuilt)


def visual_hebrew(text):
    result = subprocess.run(
        ["fribidi", "--rtl", "--nopad", "--nobreak"],
        input=text + "\n", text=True, capture_output=True, check=True,
    )
    return result.stdout.removesuffix("\n").encode("cp1255")


def message_patch(module, data, translations):
    result = bytearray(data)
    for key, _, english, position in messages(module, data):
        if key in translations:
            row = translations.pop(key)
            if row["english"] != english:
                raise ValueError(f"Source changed for {key}")
            struct.pack_into("<H", result, position + 5, len(result))
            result.extend(visual_hebrew(row["hebrew"]) + b"\0")
    return bytes(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    for name, expected in SOURCE_HASHES.items():
        with (args.game / name).open("rb") as source:
            if hashlib.file_digest(source, "sha256").hexdigest() != expected:
                raise ValueError(f"Unsupported Space Quest 6 source: {name}")
    with args.catalog.open(encoding="utf-8", newline="") as file:
        translations = {row["key"]: row for row in csv.DictReader(file) if row["hebrew"]}
    payloads = {}
    for module, data in resources(args.game, 15):
        if any(key.startswith(f"{module}:") for key in translations):
            payloads[f"{module}.msg"] = b"\x0f\0" + message_patch(module, data, translations)
    if translations or not payloads:
        raise ValueError(f"Missing or unmapped translations: {list(translations)}")
    for number, data in resources(args.game, 7):
        payloads[f"{number}.fon"] = b"\x87\0" + font_patch(number, data)
    files = []
    for name, data in sorted(payloads.items()):
        path = f"patches/{name}"
        destination = args.output / "payload" / path
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
        digest = hashlib.sha256(data).hexdigest()
        files.append({"path": path, "operation": "install",
                      "source": {"kind": "copy", "path": f"payload/{path}", "sha256": digest}})
    manifest = {"schema_version": 1, "scummvm_id": "sq6", "language": "he",
                "version": "0.1.0-probe", "filename": "sq6-he-probe.zip",
                "platforms": {"windows": {}, "osx": {}}, "files": files}
    (args.output / "patch.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
