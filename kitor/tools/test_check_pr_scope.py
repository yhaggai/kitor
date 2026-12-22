"""PR routing coverage independent of GitHub runner execution."""

import json
import unittest
from unittest.mock import patch

import check_pr_scope as scope


class PrScopeTests(unittest.TestCase):
    def classify(self, paths, translation_only=False):
        with patch.object(scope, 'git', return_value=('\0'.join(paths) + '\0').encode()), \
             patch.object(scope, 'translation_only', return_value=translation_only):
            return scope.classify('base')

    def test_translation_only_is_shared_with_both_build_routes(self):
        result = self.classify(['patches-workspace/game/he/catalog.csv'], True)
        self.assertEqual(result, {'translation_only': True, 'installers': False, 'packages': True,
                                  'workflow_or_docs_only': False})

    def test_frontend_change_only_routes_installers(self):
        self.assertEqual(self.classify(['kitor/src/App.tsx']),
                         {'translation_only': False, 'installers': True, 'packages': False,
                          'workflow_or_docs_only': False})

    def test_backend_change_routes_both_builds(self):
        result = self.classify(['kitor/src-tauri/src/lib.rs'])
        self.assertTrue(result['installers'])
        self.assertTrue(result['packages'])

    def test_downloadable_patch_changes_route_packages_only(self):
        for path in [
            'patches-workspace/game/he/deleted.bin',
            'patches-workspace/moomin-midsummer-madness/he/native/rtl/helper/Art.cs',
            'kitor/patches/registry.json',
            'kitor/patches/download-packages.json',
        ]:
            with self.subTest(path=path):
                result = self.classify([path])
                self.assertFalse(result['installers'])
                self.assertTrue(result['packages'])

    def test_app_patch_tables_and_direct_decoder_changes_route_both(self):
        for path in ['kitor/patches/bundled-assets.json',
                     'kitor/patches/compat-downloads.json',
                     scope.WINDOWS_DECODER]:
            with self.subTest(path=path):
                result = self.classify([path])
                self.assertTrue(result['installers'])
                self.assertTrue(result['packages'])

    def test_r2_manifest_routes_installers_only_if_decoder_bytes_change(self):
        def manifest(digest, other):
            return json.dumps({'assets': [
                {'destination': scope.WINDOWS_DECODER, 'sha256': digest},
                {'destination': 'patches-workspace/game/he/patch.bin', 'sha256': other},
            ]}).encode()

        before = manifest('a', 'x')
        for after, installers in [(manifest('a', 'y'), False),
                                  (manifest('b', 'x'), True)]:
            with self.subTest(installers=installers):
                with patch.object(scope, 'git', side_effect=[
                    (scope.PATCH_INPUTS + '\0').encode(), before, after,
                ]), patch.object(scope, 'translation_only', return_value=False):
                    result = scope.classify('base')
                self.assertEqual(result['installers'], installers)
                self.assertTrue(result['packages'])

    def test_package_scope_for_patch_paths_and_shared_changes(self):
        self.assertEqual(scope.package_games('base', [
            '.gitignore',
            'patches-workspace/moomin-midsummer-madness/he/native/rtl/helper/Art.cs',
            'patches-workspace/undertale/he/patch.json',
        ]), 'moomin-midsummer-madness,undertale')
        for shared in ['kitor/tools/build_download_packages.ts',
                       'kitor/src-tauri/src/lib.rs', 'bun.lock',
                       scope.WINDOWS_DECODER]:
            with self.subTest(shared=shared):
                self.assertEqual(scope.package_games('base', [
                    'patches-workspace/game/he/patch.json', shared,
                ]), '*')

    def test_package_scope_for_r2_asset_updates_and_removals(self):
        def assets(*entries):
            return json.dumps({'assets': [
                {'destination': path, 'sha256': checksum} for path, checksum in entries
            ]}).encode()
        before = assets(('patches-workspace/game/he/old.png', 'old'),
                        ('patches-workspace/other/he/unchanged.png', 'same'))
        after = assets(('patches-workspace/game/he/new.png', 'new'),
                       ('patches-workspace/other/he/unchanged.png', 'same'))
        with patch.object(scope, 'git', side_effect=[before, after]):
            self.assertEqual(scope.package_games('base', [scope.PATCH_INPUTS]), 'game')

    def test_package_scope_for_registry_and_download_plan_changes(self):
        before = json.dumps({'games': [{'scummvm_id': 'game', 'patches': []},
                                       {'scummvm_id': 'other', 'patches': []}]}).encode()
        after = json.dumps({'games': [{'scummvm_id': 'game', 'patches': [{'version': '2'}]},
                                      {'scummvm_id': 'other', 'patches': []}]}).encode()
        with patch.object(scope, 'git', side_effect=[before, after]):
            self.assertEqual(scope.package_games('base', [scope.REGISTRY]), 'game')
        plans = json.dumps({'game': {'windows': {'default':
                           'patches-workspace/source/he/patch.json'}}}).encode()
        with patch.object(scope, 'git', side_effect=[b'{}', plans]):
            self.assertEqual(scope.package_games('base', [scope.DOWNLOAD_INDEX]), 'game,source')

    def test_unrelated_docs_do_not_route_builds(self):
        result = self.classify(['README.md'])
        self.assertFalse(result['installers'])
        self.assertFalse(result['packages'])

    def test_workflow_and_markdown_changes_can_skip_codeql(self):
        result = self.classify(['docs/README.md', '.github/workflows/check.yaml'])
        self.assertTrue(result['workflow_or_docs_only'])

    def test_empty_or_mixed_changes_cannot_skip_codeql(self):
        self.assertFalse(self.classify([])['workflow_or_docs_only'])
        result = self.classify(['.github/workflows/check.yml', 'kitor/src/App.tsx'])
        self.assertFalse(result['workflow_or_docs_only'])

    def test_mixed_changes_cannot_skip_full_checks(self):
        result = self.classify(['patches-workspace/game/he/catalog.csv', 'kitor/src/App.tsx'])
        self.assertFalse(result['translation_only'])
        self.assertTrue(result['installers'])
        self.assertTrue(result['packages'])

    def test_scope_infrastructure_routes_both_builds(self):
        for path in ['.github/workflows/classify-translation-pr.yml',
                     'kitor/tools/check_translation_pr.ts', 'kitor/tools/check_pr_scope.py']:
            with self.subTest(path=path):
                result = self.classify([path])
                self.assertTrue(result['installers'])
                self.assertTrue(result['packages'])

    def test_globs_respect_directory_boundaries(self):
        self.assertTrue(scope.paths_match(['kitor/tsconfig.app.json'], ['kitor/tsconfig*.json']))
        self.assertFalse(scope.paths_match(['kitor/tsconfig/nested.json'], ['kitor/tsconfig*.json']))
        self.assertTrue(scope.paths_match(['kitor/src/deep/file.ts'], ['kitor/src/**']))


if __name__ == '__main__':
    unittest.main()
