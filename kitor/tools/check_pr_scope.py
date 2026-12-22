"""Route PR checks using the same shallow comparison as translation validation."""

import json
import re
import subprocess
import sys

INSTALLERS_PATHS = (
    '.github/workflows/classify-translation-pr.yml',
    'kitor/tools/check_translation_pr.ts',
    'kitor/src/**',
    'kitor/src-tauri/**',
    'kitor/native-steam/**',
    'kitor/public/**',
    'packages/ui/**',
    # Downloadable patch data and catalog release metadata are validated by
    # package CI. Keep the trusted Windows decoder and app-specific tables.
    'kitor/patches/bundled-assets.json',
    'kitor/patches/compat-downloads.json',
    'patches-workspace/pajama/he/payload/xdelta3.exe',
    'kitor/tests/**',
    'kitor/tools/app_release.ts',
    'kitor/tools/app_release.test.ts',
    'kitor/tools/app_release_matrix.ts',
    'kitor/tools/app_release_matrix.test.ts',
    'kitor/package.json',
    'kitor/index.html',
    'kitor/postcss.config.js',
    'kitor/tailwind.config.js',
    'kitor/tsconfig*.json',
    'kitor/vite.config.ts',
    'package.json',
    'bun.lock',
    '.github/workflows/build-installers.yml',
    '.github/workflows/release-app.yml',
    'kitor/tools/check_pr_scope.py',
    'kitor/tools/test_check_pr_scope.py',
)

PACKAGES_PATHS = (
    '.github/workflows/classify-translation-pr.yml',
    'kitor/tools/check_translation_pr.ts',
    'patches-workspace/**',
    'kitor/tools/**',
    'kitor/src-tauri/**',
    'kitor/patches/**',
    '.github/workflows/validate-patch-packages.yml',
    '.github/workflows/deploy-patches.yml',
    'kitor/tools/check_pr_scope.py',
    'kitor/tools/test_check_pr_scope.py',
    'package.json',
    'bun.lock',
)


def git(*args):
    return subprocess.check_output(["git", *args])


def paths_match(paths, patterns):
    # These filters use only * (one path component) and ** (any depth).
    expressions = [re.escape(pattern).replace(r"\*\*", ".*").replace(r"\*", "[^/]*")
                   for pattern in patterns]
    return any(re.fullmatch(expression, path) for path in paths for expression in expressions)


def translation_only(base):
    output = subprocess.check_output(
        ["bun", "kitor/tools/check_translation_pr.ts", base], text=True
    )
    return output.strip() == "true"


PATCH_INPUTS = "kitor/tools/patch-build-inputs.json"
WINDOWS_DECODER = "patches-workspace/pajama/he/payload/xdelta3.exe"


def decoder_changed(base):
    """The trusted decoder is embedded in the Windows installer via R2."""
    def decoder_at(revision):
        manifest = json.loads(git("show", f"{revision}:{PATCH_INPUTS}"))
        return next(
            (asset["sha256"] for asset in manifest["assets"]
             if asset["destination"] == WINDOWS_DECODER),
            None,
        )

    return decoder_at(base) != decoder_at("HEAD")


REGISTRY = "kitor/patches/registry.json"
DOWNLOAD_INDEX = "kitor/patches/download-packages.json"


def changed_entries(before, after):
    return {key for key in before.keys() | after.keys()
            if before.get(key) != after.get(key)}


def package_games(base, paths):
    """Return comma-separated game directories, or '*' for shared changes."""
    games = set()
    for path in paths:
        if path.startswith("patches-workspace/"):
            parts = path.split("/")
            if len(parts) < 3 or path == WINDOWS_DECODER:
                return "*"
            games.add(parts[1])
        elif path in (PATCH_INPUTS, REGISTRY, DOWNLOAD_INDEX):
            before = json.loads(git("show", f"{base}:{path}"))
            after = json.loads(git("show", f"HEAD:{path}"))
            if path == PATCH_INPUTS:
                old_assets = {a["destination"]: a for a in before["assets"]}
                new_assets = {a["destination"]: a for a in after["assets"]}
                affected = changed_entries(old_assets, new_assets)
                for destination in affected:
                    if destination == WINDOWS_DECODER or not destination.startswith("patches-workspace/"):
                        return "*"
                    games.add(destination.split("/")[1])
            elif path == REGISTRY:
                old_games = {g["scummvm_id"]: g for g in before.pop("games")}
                new_games = {g["scummvm_id"]: g for g in after.pop("games")}
                if before != after:
                    return "*"
                games.update(changed_entries(old_games, new_games))
            else:
                for identity in changed_entries(before, after):
                    games.add(identity)
                    for plans in (before.get(identity, {}), after.get(identity, {})):
                        for editions in plans.values():
                            for source in editions.values():
                                if not source.startswith("patches-workspace/"):
                                    return "*"
                                games.add(source.split("/")[1])
        elif paths_match([path], PACKAGES_PATHS):
            return "*"
    if any(not re.fullmatch(r"[a-zA-Z0-9_-]+", game) for game in games):
        return "*"
    return ",".join(sorted(games)) or "*"


def classify(base):
    changed = git("diff", "--name-only", "--no-renames", "-z", base, "HEAD")
    paths = changed.decode().split("\0")[:-1]
    return {
        "translation_only": translation_only(base),
        "installers": (
            paths_match(paths, INSTALLERS_PATHS)
            or (PATCH_INPUTS in paths and decoder_changed(base))
        ),
        "packages": paths_match(paths, PACKAGES_PATHS),
        "workflow_or_docs_only": bool(paths) and all(
            path.endswith(".md")
            or (path.startswith(".github/workflows/") and path.endswith((".yml", ".yaml")))
            for path in paths
        ),
    }


if __name__ == "__main__":
    base = sys.argv[1]
    for name, enabled in classify(base).items():
        print(f"{name}={str(enabled).lower()}")
    changed = git("diff", "--name-only", "--no-renames", "-z", base, "HEAD")
    print(f"package_games={package_games(base, changed.decode().split(chr(0))[:-1])}")
