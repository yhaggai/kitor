import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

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


if __name__ == '__main__':
    unittest.main()
