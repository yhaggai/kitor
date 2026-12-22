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
    for name, enabled in classify(sys.argv[1]).items():
        print(f"{name}={str(enabled).lower()}")
