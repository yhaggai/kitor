import json
import unittest
from pathlib import Path
from commentary import translations,replace_cues

root=Path(__file__).resolve().parent

class LocalizationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.he={}
        for path in root.glob('he-*.tsv'):
            for line in path.read_text(encoding='utf-8-sig').splitlines():
                key,value=line.split('\t')
                cls.he[int(key)]=value

    def test_inventory(self):
        inventory=json.loads((root/'inventory.json').read_text(encoding='utf8'))
        self.assertEqual(len(self.he),len(inventory))
        self.assertEqual(set(self.he),set(map(int,inventory)))

    def test_puzzles(self):
        for key in (287,454):
            self.assertIn("R!dx5pF2z",self.he[key])
        for label in range(6818,6824):
            self.assertIn(self.he[label],self.he[7104])
        for key,labels in [(7115,[6843,6863,6864,6846,6847,6421,6849]),
                           (7116,[6871,6872,6873,6874,6875,6709,6877]),
                           (7117,[6852,6881,6882,6855,6856,6853,6858])]:
            self.assertEqual(self.he[key].split('<br>')[2:],[self.he[i] for i in labels])
        for key,start in [(7126,6568),(7128,6828),(7129,6834)]:
            for offset,value in enumerate(self.he[key].split('<br>')):
                self.assertEqual(value.strip(),self.he[start+offset])

    def test_subtitle_timing(self):
        line="Dialogue: 0,0:00:04.00,0:00:06.00,Default,,0,0,0,,"
        source='[Events]\r\n'+line+'ABK: Original, with a comma\r\n'
        self.assertEqual(replace_cues(source,493,{'493.1':'ABK: שָׁלוֹם, נֶלִי'}),
                         '[Events]\r\n'+line+'ABK: שָׁלוֹם, נֶלִי\r\n')

    def test_commentary(self):
        self.assertEqual(len(translations()),885)

    def test_fonts(self):
        from fonts import mapping,stage
        self.assertEqual(json.loads((stage/'clusters.json').read_text(encoding='utf8')),mapping())

    def test_pointing(self):
        for line in [*self.he.values(),*translations().values()]:
            self.assertNotRegex(line,r'(?<![א-תְ-ֽׁׂ])[ְ-ֽׁׂ]')
            self.assertNotRegex(line,r'[א-ת][ְ-ֻ][ּׁׂ]*[ְ-ֻ]')

    def test_glyphs(self):
        from fonts import digits,stage,faces
        from fontTools.ttLib import TTFont
        import re
        table=json.loads((stage/'clusters.json').read_text(encoding='utf8'))
        text=' '.join([*self.he.values(),*translations().values(),
                       *(line.split('\t')[1] for line in (root/'static.tsv').read_text(encoding='utf8').splitlines())])
        text=re.sub(r'<[^<>]+>','',text)
        text=digits.sub(lambda m:table[m[0]],text)
        text=''.join(table.get(c,c) for c in text)
        for idx in faces:
            cmap=TTFont(stage/f'{idx}.ttf').getBestCmap()
            self.assertEqual(set(text)-set(map(chr,cmap)),set(),idx)
