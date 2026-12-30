"""Run from repo root with Python + bsdiff4, .NET 9 and Bun."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile

import bsdiff4


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def verify(path, expected):
    if digest(path) != expected:
        raise ValueError(f"Unexpected content in {path}")


def run(*args):
    subprocess.run(args, check=True)


def main(windows, osx, audio):
    source = Path(__file__).resolve().parent
    out = Path("output/moomin-dub-patch").resolve()
    stage = out / "stage"
    (stage / "payload").mkdir(parents=True, exist_ok=True)
    verify(audio, "1e24b567774c0538586cacae06458bb1964e7c6bae9aeb2d96e9c5a770c6f8f2")
    with zipfile.ZipFile(audio) as bank:
        if bank.testzip() or len(set(bank.namelist())) != 3847:
            raise ValueError("Invalid voice archive")
    shutil.copyfile(audio, stage / "payload/KitorVoice.zip")
    run("dotnet", "build", source / "hook.csproj", "-p:NuGetAudit=false", "-o", out / "hook")
    sdk = subprocess.check_output(["dotnet", "--list-sdks"], text=True)
    version, root = next(row.split(" [") for row in sdk.splitlines() if row.startswith("9."))
    compiler = Path(root.rstrip("]")) / version / "Roslyn/bincore/csc.dll"
    patch = dict(schema_version=1, release_revision=13, scummvm_id="moomin-midsummer-madness",
                 language="he-x-dub", version="0.2.0", filename="moomin-midsummer-madness-he-x-dub-0.2.0.zip",
                 platforms={})
    for platform, game in [("windows", windows), ("osx", osx)]:
        base = source.parent / "he" / f"patch.{platform}.candidate.json"
        spec = json.loads(base.read_text())["platforms"][platform]
        patch["platforms"][platform] = spec
        files = spec["files"]
        for f in files:
            delta = f["source"]
            path = stage / delta["path"]
            path.parent.mkdir(parents=True, exist_ok=True)
            verify(game / f["path"], f["original_sha256"])
            verify(source.parent / "he" / delta["path"], delta["sha256"])
            shutil.copyfile(source.parent / "he" / delta["path"], path)
        assembly = next(f for f in files if f["path"].endswith("/Assembly-CSharp.dll"))
        original = game / assembly["path"]
        delta = assembly["source"]
        path = stage / delta["path"]
        hebrew = out / "Hebrew.dll"
        hebrew.write_bytes(bsdiff4.patch(original.read_bytes(), path.read_bytes()))
        verify(hebrew, assembly["installed_sha256"])
        helper = stage / "payload" / platform / "KitorVoice.dll"
        helper.parent.mkdir(exist_ok=True)
        refs = "mscorlib System System.Core System.IO.Compression netstandard UnityEngine.CoreModule FMODUnity Assembly-CSharp"
        run("dotnet", compiler, "-nologo", "-deterministic", "-nostdlib", "-target:library",
            f"-out:{helper}", *(f"-r:{original.parent}/{r}.dll" for r in refs.split()), source / "Voice.cs")
        patched = out / "Dubbed.dll"
        run("dotnet", out / "hook/hook.dll", original.parent, hebrew, helper, patched)
        path.write_bytes(bsdiff4.diff(original.read_bytes(), patched.read_bytes()))
        delta["sha256"] = digest(path)
        assembly["installed_sha256"] = digest(patched)
        for asset, target in [(helper, Path(assembly["path"]).with_name(helper.name)),
                              (stage / "payload/KitorVoice.zip", Path("KitorVoice.zip"))]:
            sha = digest(asset)
            files.append(dict(path=target.as_posix(), operation="install", installed_sha256=sha,
                              source=dict(kind="copy", path=asset.relative_to(stage).as_posix(), sha256=sha)))
    manifest = stage / "patch.json"
    manifest.write_text(json.dumps(patch, indent=2) + "\n")
    for flags in [[], ["--universal"]]:
        run("bun", "kitor/tools/build_patch_packages.ts", "--output", out, *flags, manifest)

    dist = source / "dist"
    dist.mkdir(exist_ok=True)
    archive = out / patch["filename"]
    shutil.copyfile(archive, dist / archive.name)
    print(archive.stat().st_size, digest(archive))


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
