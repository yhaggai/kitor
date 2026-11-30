#!/usr/bin/env python3
"""Publish immutable reviewed packages, then advertise them in patch-registry."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile
from build_patch_packages import build, require
from build_download_packages import build_all as build_downloads, compatibility_downloads


def gh(*args, input=None):
    result = subprocess.run(['gh', *args], input=input, capture_output=True, text=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result.stdout


def optional_api(endpoint):
    result = subprocess.run(['gh', 'api', endpoint], capture_output=True, text=True)
    if result.returncode:
        if '(HTTP 404)' in result.stderr:
            return None
        raise RuntimeError(result.stderr.strip())
    return json.loads(result.stdout)


def validate_revision(manifest, previous):
    revision = manifest.get('release_revision')
    require(type(revision) is int and 0 < revision <= 9007199254740991,
            'Published patches need a positive release_revision')
    for key in ('scummvm_id', 'language', 'version', 'filename'):
        require(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,159}', manifest[key]), f'Invalid release {key}')
    require(manifest['filename'].endswith('.zip'), 'Release filename must end in .zip')
    if previous:
        require(revision >= previous['release_revision'], 'Release revision moved backwards')
        if revision > previous['release_revision']:
            require(manifest['version'] != previous['version'], 'A new revision needs a new immutable version')
        else:
            require(manifest['version'] == previous['version'], 'Version changed without a revision bump')


def release_identity(release):
    build = release.get('steam_build')
    return (release['scummvm_id'], release['language'],
            release['platforms'][0] if build else '', build['build_id'] if build else 0)


def merge_release(catalog, release):
    key = release_identity(release)
    old = next((p for p in catalog['patches'] if release_identity(p) == key), None)
    validate_revision(release, old)
    if old and release['release_revision'] == old['release_revision']:
        require(release == old, 'Published metadata or bytes changed; bump version and revision')
        return False
    catalog['patches'] = [p for p in catalog['patches'] if release_identity(p) != key] + [release]
    catalog['patches'].sort(key=release_identity)
    return True


def digest(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest()


def find_release(repo, tag):
    release = optional_api(f'repos/{repo}/releases/tags/{tag}')
    if release is not None:
        return release
    # GitHub's by-tag endpoint does not expose unpublished drafts. Search all
    # pages so an interrupted publication resumes its draft instead of creating
    # another release with the same tag.
    pages = json.loads(gh('api', '--paginate', '--slurp', f'repos/{repo}/releases?per_page=100'))
    matches = [item for page in pages for item in page if item['tag_name'] == tag]
    require(len(matches) <= 1, f'Multiple releases found for {tag}; resolve duplicates before publishing')
    return matches[0] if matches else None


def publish_asset(repo, commit, tag, artifact, notes):
    release = find_release(repo, tag)
    if release is None:
        # Retain the creation response and ID; a new draft cannot be read by tag.
        release = json.loads(gh('api', f'repos/{repo}/releases', '--method', 'POST', '--input', '-',
                                input=json.dumps({'tag_name': tag, 'target_commitish': commit,
                                                  'draft': True, 'name': tag, 'body': notes})))
    require(not release['prerelease'], 'Stable registry cannot reference a prerelease')
    if artifact.name in {a['name'] for a in release['assets']}:
        with tempfile.TemporaryDirectory() as temp:
            gh('release', 'download', tag, '--repo', repo, '--pattern', artifact.name, '--dir', temp)
            require(digest(Path(temp) / artifact.name) == digest(artifact),
                    f'Immutable release {tag} differs; bump version and release_revision')
    else:
        require(release['draft'], f'Published release {tag} is incomplete; do not mutate it')
        gh('release', 'upload', tag, str(artifact), '--repo', repo)
    if release['draft']:
        gh('api', f"repos/{repo}/releases/{release['id']}", '--method', 'PATCH', '--input', '-',
           input=json.dumps({'draft': False}))
    published = json.loads(gh('api', f"repos/{repo}/releases/{release['id']}"))
    require(not published['draft'] and any(a['name'] == artifact.name and a['size'] == artifact.stat().st_size
                                         for a in published['assets']), 'Release publication failed')


def build_release(artifact, game, patch):
    """Publish only explicitly file-matched Steam packages from the download index."""
    fingerprints = patch.get('match_files')
    if not fingerprints:
        return None
    builds = patch.get('supported_builds', [])
    require(len(builds) == 1 and builds[0]['store'] == 'steam' and game.get('steam_app_id'),
            'Build updates require a single Steam build and app ID')
    build, = builds
    platform = build['platform']
    require(platform in ('windows', 'osx'), 'Unsupported build update platform')
    with zipfile.ZipFile(artifact) as archive:
        manifest = json.loads(archive.read(f'_platforms/{platform}/default/patch.json'))
    require(all(manifest[key] == patch[key] for key in ('language', 'version', 'release_revision', 'filename'))
            and manifest['scummvm_id'] == game['scummvm_id'], 'Package identity differs from registry')
    files = manifest['platforms'][platform]['files']
    originals = {item['path']: item['original_sha256'] for item in files if item['operation'] == 'modify'}
    require(len(files) == len(originals) and originals == fingerprints,
            'Build detection fingerprints must match every original file in the package')
    require(1 <= len(fingerprints) <= 32 and len({path.lower() for path in fingerprints}) == len(fingerprints)
            and all(len(path) <= 240 and all(re.fullmatch(r'[a-zA-Z0-9_.-]{1,160}', part)
                                            and part not in ('.', '..') for part in path.split('/'))
                    and re.fullmatch(r'[a-fA-F0-9]{64}', checksum) for path, checksum in fingerprints.items()),
            'Invalid build detection fingerprints')
    identifiers = {key: int(build[key]) for key in ('build_id', 'depot_id', 'manifest_id')}
    require(0 < game['steam_app_id'] < 2**32 and 0 < identifiers['depot_id'] < 2**32
            and all(0 < value < 2**64 for value in identifiers.values()), 'Invalid Steam build identifiers')
    return dict(
        {key: patch[key] for key in ('language', 'version', 'release_revision', 'download_url', 'filename',
                                     'checksum', 'file_size', 'author', 'description')},
        scummvm_id=game['scummvm_id'], platforms=[platform],
        steam_build=dict(app_id=game['steam_app_id'], **identifiers, match_files=fingerprints),
    )


def read_catalog(repo, branch, filename):
    existing = optional_api(f'repos/{repo}/contents/{filename}?ref={branch}')
    catalog = json.loads(base64.b64decode(existing['content'])) if existing else {
        'schema_version': 1, 'catalog_revision': 0, 'patches': []}
    require(catalog['schema_version'] == 1, 'Unsupported registry schema')
    return catalog, existing


def write_catalog(repo, branch, filename, catalog, existing):
    catalog['catalog_revision'] += 1
    body = {'message': f"Publish {filename} revision {catalog['catalog_revision']}",
            'branch': branch, 'content': base64.b64encode((json.dumps(catalog, indent=2) + '\n').encode()).decode()}
    if existing:
        body['sha'] = existing['sha']
    gh('api', f'repos/{repo}/contents/{filename}', '--method', 'PUT', '--input', '-', input=json.dumps(body))
    print(f"Published {filename} revision {catalog['catalog_revision']}")


def main():
    repo = os.environ['GITHUB_REPOSITORY']
    require(repo == 'yhaggai/kitor', 'Publisher is configured for yhaggai/kitor')
    commit = os.environ['PATCH_SOURCE_SHA']
    require(re.fullmatch('[0-9a-f]{40}', commit), 'Exact validated source commit required')
    destination = json.loads(gh('api', f'repos/{repo}'))
    require(not destination['private'], 'Public update distribution starts when yhaggai/kitor is made public')
    branch = 'patch-registry'
    catalog, existing = read_catalog(repo, branch, 'registry.json')
    build_catalog, existing_builds = read_catalog(repo, branch, 'builds.json')
    builds_changed = False
    # These packages replace payloads previously distributed in the app. Keep
    # their existing candidate/platform status; do not promote them into the
    # stable update catalog merely because their transport changed.
    with tempfile.TemporaryDirectory() as temp:
        for artifact, metadata in compatibility_downloads(Path(temp)):
            tag = metadata['download_url'].split('/download/', 1)[1].split('/', 1)[0]
            publish_asset(repo, commit, tag, artifact,
                          f'Hash-pinned Owlboy Steam compatibility package.\nSource: {repo}@{commit}')
        for artifact, game, metadata in build_downloads(Path(temp)):
            scoped = build_release(artifact, game, metadata)
            if scoped:
                builds_changed = merge_release(build_catalog, scoped) or builds_changed
            tag = metadata['download_url'].split('/download/', 1)[1].split('/', 1)[0]
            publish_asset(repo, commit, tag, artifact,
                          metadata['description'] + f'\n\nOn-demand package; platform support and validation status are unchanged.\nSource: {repo}@{commit}')
    registry = json.loads(Path('kitor/patches/registry.json').read_text(encoding='utf-8'))
    changed = False
    for path in sorted(Path('patches-workspace').glob('*/*/patch.json')):
        provenance = path.parent / 'provenance.json'
        if not provenance.exists() or json.loads(provenance.read_text()).get('release_ready') is not True:
            continue
        manifest = json.loads(path.read_text())
        old = next((p for p in catalog['patches'] if p['scummvm_id'] == manifest['scummvm_id'] and p['language'] == manifest['language']), None)
        validate_revision(manifest, old)
        game = next(g for g in registry['games'] if g['scummvm_id'] == manifest['scummvm_id'])
        metadata = next(p for p in game['patches'] if p['language'] == manifest['language'])
        if metadata['version'] == manifest['version']:
            require(metadata.get('release_revision', 0) == manifest['release_revision'],
                    'Bundled registry entry must use the same release_revision as its package')
        notes_path = path.parent / 'release-notes.md'
        require(notes_path.is_file(), f'Missing release notes: {notes_path}')
        notes = notes_path.read_text(encoding='utf-8').strip()
        require(bool(notes), 'Release notes are empty')
        with tempfile.TemporaryDirectory() as temp:
            artifact, = build(path, Path(temp), universal=True)
            tag = f"patch-{manifest['scummvm_id']}-{manifest['language']}-v{manifest['version']}"
            release = {
                'scummvm_id': manifest['scummvm_id'], 'language': manifest['language'],
                'version': manifest['version'], 'release_revision': manifest['release_revision'],
                'download_url': f'https://github.com/{repo}/releases/download/{tag}/{artifact.name}',
                'filename': artifact.name, 'checksum': digest(artifact), 'file_size': artifact.stat().st_size,
                'author': metadata['author'], 'description': notes, 'platforms': ['windows', 'osx'],
            }
            did_change = merge_release(catalog, release)
            publish_asset(repo, commit, tag, artifact, notes + f'\n\nSource: {repo}@{commit}')
            changed = changed or did_change
    if not changed and not builds_changed:
        print('No new reviewed releases. Registry unchanged.')
        return
    if optional_api(f'repos/{repo}/git/ref/heads/{branch}') is None:
        gh('api', f'repos/{repo}/git/refs', '--method', 'POST', '--input', '-', input=json.dumps({
            'ref': f'refs/heads/{branch}', 'sha': commit}))
    if changed:
        write_catalog(repo, branch, 'registry.json', catalog, existing)
    if builds_changed:
        write_catalog(repo, branch, 'builds.json', build_catalog, existing_builds)


if __name__ == '__main__':
    main()
