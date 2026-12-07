"""Regression checks against the actual built font used by the staged game."""
import json
import unittest
from pathlib import Path
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless((ROOT / 'render-probe/HikeHebrewProbe.ttf').exists(), 'Build staged font from owned game assets first')
class FontRenderingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.font = TTFont(ROOT / 'render-probe/HikeHebrewProbe.ttf')
        cls.cmap = cls.font.getBestCmap()
        cls.mapping = json.loads((ROOT / 'render-probe/clusters.json').read_text(encoding='utf8'))

    def test_maqaf_is_visible(self):
        glyph = self.font['glyf'][self.cmap[0x05BE]]
        self.assertGreater(glyph.numberOfContours, 0)

    def test_lamed_has_ascender_not_descender(self):
        glyph = self.font['glyf'][self.cmap[0x05DC]]
        self.assertEqual(glyph.yMin, 0)
        self.assertGreater(glyph.yMax, self.font['glyf'][self.cmap[0x05DB]].yMax)

    def test_composites_preserve_base_outlines(self):
        for cluster, symbol in self.mapping.items():
            base = self.font['glyf'][self.cmap[ord(cluster[0])]]
            combined = self.font['glyf'][self.cmap[ord(symbol)]]
            # Base outlines precede marks; adding marks must not shift the body.
            self.assertEqual(list(base.coordinates), list(combined.coordinates[:len(base.coordinates)]), cluster)

    def test_marks_do_not_overlap_letter_strokes(self):
        def rectangles(glyph):
            start = 0
            result = []
            for end in glyph.endPtsOfContours:
                points = glyph.coordinates[start:end+1]
                self.assertEqual(len(points), 4)  # This pixel font uses rectangles.
                result.append((min(x for x,y in points), min(y for x,y in points),
                               max(x for x,y in points), max(y for x,y in points)))
                start = end+1
            return result
        for cluster, symbol in self.mapping.items():
            base = rectangles(self.font['glyf'][self.cmap[ord(cluster[0])]])
            marks = rectangles(self.font['glyf'][self.cmap[ord(symbol)]])[len(base):]
            for a in base:
                for b in marks:
                    overlap = min(a[2],b[2]) > max(a[0],b[0]) and min(a[3],b[3]) > max(a[1],b[1])
                    self.assertFalse(overlap, cluster)


if __name__ == '__main__':
    unittest.main()
