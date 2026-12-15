"""Make a Windows candidate from a clean Steam build and isolated Hebrew stage."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from struct import unpack_from

import lz4.block


ROOT = Path(__file__).resolve().parent
VERSION = "0.1.0-beta.1"
ORIGINALS = {
    "data.unity3d": "a712dd5baeb452282dad7fcf7370e01ef54805a2c7eb9732b350468e43e0eb19",
    "Managed/UnityEngine.UI.dll": "953348760573e70c5d04783bcaa91c64f08374171e406905fa3b506f756d195e",
    "Managed/Assembly-CSharp.dll": "7a60c75b762534320e048ac6ed152fde3b031cb0c3583be3619c16ca1b1d8cad",
}


def blocks(data):
    """Yield compressed block boundaries, excluding the UnityFS directory."""
    total, size, raw_size, flags = unpack_from(">QIII", data, 30)
    if total != len(data) or flags != 0x243:
        raise ValueError("Unexpected UnityFS format")
    table = lz4.block.decompress(data[64:64+size], raw_size)
    offset = 64 + size + (-size % 16)
    for i in range(unpack_from(">I", table, 16)[0]):
        length = unpack_from(">I", table, 24+10*i)[0]
        yield offset, data[offset:offset+length]
        offset += length
    if offset != total:
        raise ValueError("UnityFS block sizes do not match")


def bundle_matches(original, installed):
    offsets = {sha256(block).digest(): pos for pos, block in blocks(original)}
    for pos, block in blocks(installed):
        old = offsets.get(sha256(block).digest())
        if old is not None:
            yield pos, old, len(block)


def assembly_matches(original, installed):
    # Cecil rewrites the metadata tables, shifting unchanged IL ranges.
    stride = 16
    offsets = {original[i:i+stride]: i for i in range(0, len(original)-stride, stride)}
    pos = 0
    while pos + stride <= len(installed):
        old = offsets.get(installed[pos:pos+stride])
        if old is None:
            pos += 1
            continue
        length = stride
        while (old+length < len(original) and pos+length < len(installed)
               and original[old+length] == installed[pos+length]):
            length += 1
        yield pos, old, length
        pos += length


def recipe(original, installed, matches):
    operations = []
    end = 0
    for pos, offset, length in matches(original, installed):
        if pos > end:
            operations.append({"hex": installed[end:pos].hex()})
        prev = operations[-1] if operations else {}
        if "offset" in prev and prev["offset"] + prev["length"] == offset:
            prev["length"] += length
        else:
            operations.append({"offset": offset, "length": length})
        end = pos + length
    if end < len(installed):
        operations.append({"hex": installed[end:].hex()})
    result = dict(schema_version=1, input_sha256=sha256(original).hexdigest(),
                  output_size=len(installed), operations=operations)
    data = (json.dumps(result, separators=(",", ":")) + "\n").encode()
    if len(data) > 16 * 1024**2 or len(operations) > 200_000:
        raise ValueError("Recipe exceeds native reconstruction limits")
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", type=Path)
    parser.add_argument("stage", type=Path)
    parser.add_argument('--bundle', type=Path)
    args = parser.parse_args()
    base = args.game / "Nelly_Data"
    stage = args.stage / "Nelly_Data"
    subs = sorted((stage / "HebrewCommentary").glob("*.ass"))
    if len(subs) != 43:
        raise ValueError("Expected 43 Hebrew commentary tracks")
    additions = ["Managed/NellyHebrew.dll", "clusters.tsv", "labels.tsv"]
    additions.extend(path.relative_to(stage).as_posix() for path in subs)
    changes = []
    for name in [*ORIGINALS, *additions]:
        path = "Nelly_Data/" + name
        installed = (args.bundle if args.bundle and name == "data.unity3d" else stage / name).read_bytes()
        change = dict(path=path, installed_sha256=sha256(installed).hexdigest())
        if name in ORIGINALS:
            original = (base / name).read_bytes()
            if sha256(original).hexdigest() != ORIGINALS[name]:
                raise ValueError(f"Expected Steam build 20382796 for {path}")
            change.update(operation="modify", original_sha256=ORIGINALS[name])
            asset = "recipes/" + Path(name).name + ".json"
            data = recipe(original, installed, bundle_matches if name == "data.unity3d" else assembly_matches)
            del original
            source = dict(kind="reconstruct", input=path)
        else:
            if (base / name).exists():
                raise ValueError(f"Expected pristine game without {path}")
            change.update(operation="create")
            asset = "payload/" + name
            data = installed
            source = dict(kind="copy")
        destination = ROOT / asset
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
        source.update(path=asset, sha256=sha256(data).hexdigest())
        changes.append(dict(change, source=source))
        del installed
    manifest = dict(schema_version=1, scummvm_id="nelly-cootalot", language="he",
                    version=VERSION, release_revision=1,
                    filename=f"nelly-cootalot-he-{VERSION}-windows.zip",
                    platforms={"windows": {"files": changes}})
    (ROOT / "patch.windows.candidate.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf8", newline="\n")


if __name__ == "__main__":
    main()
