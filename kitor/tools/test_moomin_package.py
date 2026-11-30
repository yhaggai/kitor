import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from build_patch_packages import validate

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / 'patches-workspace/moomin-midsummer-madness/he'
spec = importlib.util.spec_from_file_location('moomin_builder', PACKAGE / 'build_moomin_package.py')
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


class MoominPackageTests(unittest.TestCase):
    def test_catalog_updates_both_crcs_without_changing_other_bytes(self):
        catalog = b'prefix' + (123).to_bytes(4, 'little') + b'middle' + (456).to_bytes(4, 'little') + b'suffix'
        with patch.object(builder, 'bundle_crc', side_effect=[123, 789, 456, 1011]):
            actual = builder.update_catalog(catalog, [(b'old-db', b'new-db'), (b'old-font', b'new-font')])
        self.assertEqual(actual, b'prefix' + (789).to_bytes(4, 'little') + b'middle' + (1011).to_bytes(4, 'little') + b'suffix')

    def test_catalog_rejects_missing_duplicate_and_zero_crc(self):
        for catalog, crc in [(b'absent', 123), ((123).to_bytes(4, 'little') * 2, 123), (b'\0' * 4, 0)]:
            with self.subTest(crc=crc, catalog=catalog):
                with patch.object(builder, 'bundle_crc', side_effect=[crc, 789]):
                    with self.assertRaises(ValueError):
                        builder.update_catalog(catalog, [(b'old', b'new')])

    def test_current_build_metadata_and_download_package_agree(self):
        registry = json.loads((ROOT / 'kitor/patches/registry.json').read_text(encoding='utf8'))
        game = next(g for g in registry['games'] if g['scummvm_id'] == 'moomin-midsummer-madness')
        release = game['patches'][0]
        manifest, assets = validate(PACKAGE / 'patch.windows.candidate.json', 'windows')
        self.assertEqual(release['version'], manifest['version'] + '-download1')
        self.assertEqual(release['release_revision'], manifest['release_revision'] + 1)
        self.assertEqual(release['source_type'], 'github')
        self.assertTrue(release['download_url'].startswith('https://github.com/yhaggai/kitor/releases/download/'))
        self.assertEqual(len(release['checksum']), 64)
        self.assertNotIn('bundled_resource', game['behavior'])
        compatibility = json.loads((PACKAGE / 'compatibility.json').read_text(encoding='utf8'))
        expected = [{key:file[key] for key in ('path','original_sha256','installed_sha256')}
                    for file in manifest['platforms']['windows']['files']]
        self.assertEqual(compatibility['files'], expected)
        self.assertEqual(release['supported_builds'][0]['build_id'], '26887812')
        database = builder.FILES[0]
        self.assertEqual(manifest['platforms']['windows']['files'][0]['path'], database)
        self.assertIn(database, game['behavior']['detection']['layouts'][0]['required_files'])
        catalog = 'Summer/Adventure_UE5_Data/StreamingAssets/aa/catalog.bin'
        for edition in ('original', 'patched'):
            self.assertIn(catalog, game['behavior']['launch'][edition]['commands']['windows']['required_files'])
        products = json.loads((ROOT / 'kitor/src-tauri/data/steam_products.json').read_text(encoding='utf8'))
        product = next(p for p in products if p['app_id'] == 4463520)
        self.assertIn(database, product['required_files'])
        self.assertIn('26887812', product['cache_key'])
        bundled = json.loads((ROOT / 'kitor/patches/bundled-assets.json').read_text(encoding='utf8'))
        self.assertEqual(bundled, {})
        index = json.loads((ROOT / 'kitor/patches/download-packages.json').read_text(encoding='utf8'))
        self.assertEqual(index['moomin-midsummer-madness']['windows']['default'],
                         'patches-workspace/moomin-midsummer-madness/he/patch.windows.candidate.json')


if __name__ == '__main__':
    unittest.main()
