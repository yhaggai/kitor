"""Build the Windows player and package the verified Steam text patch and recordings."""
import csv
import hashlib
import json
import os
import re
from pathlib import Path
import shutil
import subprocess

text = Path("../he")
stage = Path("stage/windows")
stage.mkdir(parents=True, exist_ok=True)
depot = Path(os.environ["FROG_WINDOWS_ROOT"])
exe = "The_Haunted_Island.exe"
voices = {name: (Path("dub") / name).read_bytes() for name in ("voices0.bin", "voices1.bin")}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def literal(value):
    # The rendered Hebrew uses private-use glyphs from the patched font atlas.
    untagged = re.sub(r"<[^>]*>", "", value).lower()
    normalized = re.sub(r"[^a-z0-9א-ת\ue000-\uf8ff]", "", untagged)
    return "L" + json.dumps(normalized, ensure_ascii=True)


def generate_cues():
    rendered = json.loads((text / "stage/windows/rendered.json").read_text())
    with (text / "Dubbing.csv").open(encoding="utf-8-sig") as source:
        rows = {int(row["i"]): row for row in csv.DictReader(source)}
    dialogue = json.loads(Path("dub/dialogue.json").read_text())
    count = 0
    with (stage / "cues.inc").open("w") as output:
        for index, _, _, _, clip, _ in dialogue:
            row = rows[index]
            speaker = rendered["_character/" + row["speaker"]]
            line = rendered[row["key"]].split(": ", 1)[1]
            part = offset = length = 0
            if clip:
                if literal(speaker) == 'L""' or literal(line) == 'L""':
                    raise ValueError(row["key"])
                name, offset, length = clip
                part = int(name == "voices1.bin")
                data = voices[name][offset:offset + length]
                if len(data) != length or sha(data) != row["sha256"] or data[:4] != b"RIFF":
                    raise ValueError(row["key"])
                count += 1
            elif row["file"]:
                raise ValueError(row["key"])
            print(f"{{{index}, {literal(speaker)}, {literal(line)}, {part}, {offset}, {length}}},", file=output)
    if count != 948:
        raise ValueError(f"Expected 948 recordings, got {count}")


def package():
    plan = json.loads((text / "patch.windows.candidate.json").read_text())
    plan.update(language="he-x-dub", version="0.2.1",
                filename="frog-detective-1-he-x-dub-0.2.1-windows.zip")
    files = plan["platforms"]["windows"]["files"]
    for change in files:
        path = Path(change["source"]["path"])
        path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(text / path, path)
    for target, source in [(exe, Path("dub/windows") / exe), *[
        ("FrogHebrew/" + name, Path("dub") / name) for name in voices
    ]]:
        digest = sha(source.read_bytes())
        change = dict(path=target, operation="create", installed_sha256=digest,
                      source=dict(kind="copy", path=str(source), sha256=digest))
        if target == exe:
            change.update(operation="modify", original_sha256=sha((depot / exe).read_bytes()))
        files.append(change)
    Path("patch.windows.candidate.json").write_text(json.dumps(plan, indent=2) + "\n")
    subprocess.run(["bun", "../../../kitor/tools/build_patch_packages.ts", "--platform", "windows",
                    "--output", "dist", "patch.windows.candidate.json"], check=True)


generate_cues()
subprocess.run([os.getenv("ZIG", "zig"), "c++", "-target", "x86_64-windows-gnu", "-std=c++17",
                "-O2", "-s", "-Wl,--subsystem,windows", "windows.cpp", "-lwinmm",
                "-o", str(stage / exe)], check=True)
Path("dub/windows").mkdir(exist_ok=True)
shutil.copyfile(stage / exe, Path("dub/windows") / exe)
package()
