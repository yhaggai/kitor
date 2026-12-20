import hashlib
import json
import pathlib
import tempfile
import unittest
from unittest.mock import patch

import register_patch_inputs as registration


class RegisterPatchInputsTests(unittest.TestCase):
    def test_identical_assets_reuse_one_bundle_across_games_and_later_registrations(self):
        content = b'common decoder bytes'
        digest = hashlib.sha256(content).hexdigest()
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            manifest = root / 'manifest.json'
            manifest.write_text(json.dumps({'schema_version': 2, 'assets': [], 'bundles': {}}))
            ignore = root / '.gitignore'
            ignore.write_text('dist\n')
            output = root / 'bundles'
            paths = [pathlib.Path(f'patches-workspace/{game}/he/payload/xdelta3.exe') for game in ('one', 'two', 'three')]
            for path in paths:
                (root / path).parent.mkdir(parents=True)
                (root / path).write_bytes(content)
            with patch.multiple(registration, ROOT=root, MANIFEST=manifest, IGNORE=ignore):
                registration.register(set(paths[:2]), output)
                registration.register({paths[2]}, output)
                result = json.loads(manifest.read_text())
                self.assertEqual(list(result['bundles']), [digest])
                self.assertEqual(len(result['assets']), 3)
                self.assertTrue(all(asset['segments'] == result['assets'][0]['segments'] for asset in result['assets']))
                self.assertEqual(list(output.glob('*.bin')), [output / f'{digest}.bin'])
                (root / paths[2]).write_bytes(b'revised decoder')
                registration.register({paths[2]}, output)
                result = json.loads(manifest.read_text())
                self.assertEqual(len(result['bundles']), 2)
                self.assertEqual(result['assets'][0]['segments'], result['assets'][2]['segments'])


if __name__ == '__main__':
    unittest.main()
