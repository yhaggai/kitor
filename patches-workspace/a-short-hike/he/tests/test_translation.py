"""Exporter regressions; fixtures deliberately include both newline forms."""
import contextlib
import csv
import hashlib
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('hike_translation', ROOT / 'build_translation.py')
exporter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exporter)


class ExportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'source').mkdir()
        (self.root / 'drafts').mkdir()
        self.rows = [dict(LineCode='line:a', LineText='<color=red>{{JumpButton}}</color>\\nGo!\r\nNow',
                          OriginalText='Untouched source', Comment='note', Speaker='Player', StoryNode='Intro'),
                     dict(LineCode='line:b', LineText='Hi', OriginalText='Hi', Comment='',
                          Speaker='Original', StoryNode='Intro')]
        with (self.root / 'source/english.yarn_lines.csv').open('w', encoding='utf-8', newline='') as handle:
            writer = csv.DictWriter(handle, fieldnames=self.rows[0].keys())
            writer.writeheader()
            writer.writerows(self.rows)
        self.target = {'line:a': '<color=red>{{JumpButton}}</color>\\nקָדִימָה!\r\nעַכְשָׁו', 'line:b': 'הֵיי'}
        self.write_master(self.target)
        self.addCleanup(patch.stopall)
        patch.object(exporter, 'ROOT', self.root).start()

    def write_master(self, data):
        (self.root / 'translation.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')

    def build(self, **kwargs):
        with contextlib.redirect_stdout(io.StringIO()):
            exporter.build(**kwargs)

    def test_export_preserves_authored_marks_metadata_and_source_bytes(self):
        source = self.root / 'source/english.yarn_lines.csv'
        before = source.read_bytes()
        self.build()
        self.assertEqual(before, source.read_bytes())
        with (self.root / 'build/LANG_Hebrew.yarn_lines.csv').open(encoding='utf-8', newline='') as handle:
            actual = list(csv.DictReader(handle))
        for original, target in zip(self.rows, actual):
            self.assertEqual(target['LineText'], self.target[original['LineCode']])
            self.assertEqual({k:v for k,v in target.items() if k != 'LineText'},
                             {k:v for k,v in original.items() if k != 'LineText'})

    def test_missing_translation_requires_explicit_draft(self):
        self.write_master({'line:a': self.target['line:a']})
        with self.assertRaisesRegex(ValueError, 'refusing a release export'):
            self.build()
        self.assertFalse((self.root / 'build/LANG_Hebrew.yarn_lines.csv').exists())
        self.build(allow_incomplete=True)
        report = json.loads((self.root / 'build/coverage.json').read_text())
        self.assertEqual(report['pending_ids'], ['line:b'])
        self.assertFalse(report['renderer_verified'])
        with (self.root / 'build/LANG_HebrewDraft.yarn_lines.csv').open(encoding='utf-8', newline='') as handle:
            self.assertEqual(list(csv.DictReader(handle))[1], self.rows[1])

    def test_duplicate_ids_in_file_and_across_files_fail(self):
        (self.root / 'translation.json').write_text('{"line:a":"x","line:a":"y"}', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Duplicate translation ID'):
            self.build()
        self.write_master(self.target)
        (self.root / 'drafts/overlap.json').write_text('{"line:b":"הֵיי"}', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'Duplicate IDs across masters'):
            self.build()

    def test_changed_placeholder_markup_or_linebreak_fails(self):
        original = self.target['line:a']
        for changed in [original.replace('JumpButton','OtherButton'),
                        original.replace('<color=red>',''),
                        original.replace('\\n',' '), original.replace('\r\n',' ')]:
            with self.subTest(target=changed):
                self.write_master({**self.target, 'line:a': changed})
                with self.assertRaises(ValueError):
                    self.build()

    def test_unknown_empty_and_unpointed_entries_fail(self):
        for data in [{**self.target, 'unknown':'הֵיי'}, {**self.target,'line:b':''},
                     {**self.target,'line:b':'שלום'}]:
            with self.subTest(master=data):
                self.write_master(data)
                with self.assertRaises(ValueError):
                    self.build()


class CatalogTests(unittest.TestCase):
    def test_complete_catalog_has_pristine_source_and_preserved_export(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            import shutil
            shutil.copytree(ROOT / 'source', root / 'source')
            shutil.copytree(ROOT / 'drafts', root / 'drafts')
            shutil.copyfile(ROOT / 'translation.json', root / 'translation.json')
            with patch.object(exporter, 'ROOT', root), contextlib.redirect_stdout(io.StringIO()):
                exporter.build()
            source = root / 'source/english.yarn_lines.csv'
            self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(),
                             '001fde82fad2bd4a2123c06327cca4d955e9fbcf6d91f165c82387e39b766787')
            report = json.loads((root / 'build/coverage.json').read_text())
            self.assertEqual((report['source_entries'],report['translated_entries'],report['pending_entries']),
                             (3918,3918,0))
            with source.open(encoding='utf-8-sig', newline='') as handle:
                original = list(csv.DictReader(handle))
            with (root / 'build/LANG_Hebrew.yarn_lines.csv').open(encoding='utf-8', newline='') as handle:
                output = list(csv.DictReader(handle))
            for left,right in zip(original,output):
                self.assertEqual({k:v for k,v in left.items() if k != 'LineText'},
                                 {k:v for k,v in right.items() if k != 'LineText'})


if __name__ == '__main__':
    unittest.main()
