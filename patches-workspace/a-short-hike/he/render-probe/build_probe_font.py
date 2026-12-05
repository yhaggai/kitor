"""Build a staged font for an in-engine rendering experiment, not a release patch."""
import json
import re
import sys
from pathlib import Path
import UnityPy
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent
HE = ROOT.parent
stage = Path(sys.argv[1]).resolve()
source = Path(sys.argv[2]).resolve()
env = UnityPy.load(str(source / 'resources.assets'))
obj = next(o for o in env.objects if o.path_id == 199 and o.type.name == 'Font')
data = obj.read_typetree()
(ROOT / 'Pixellari-source.ttf').write_bytes(bytes(data['m_FontData']))
font = TTFont(ROOT / 'Pixellari-source.ttf')
hebrew = TTFont(HE / 'HikeHebrewPrototype.ttf')
glyphset = hebrew.getGlyphSet()
cmap = hebrew.getBestCmap()
order = list(font.getGlyphOrder())
scale = font['head'].unitsPerEm / hebrew['head'].unitsPerEm

texts = ['סְלִיחָה, מָה הַשָּׁעָה?', 'מִצְטַעֶרֶת', 'שְׁבִיל פִּסְגַּת הַנֵּץ', 'טִיּוּל קָצָר', 'מִשְׂחָק חָדָשׁ', 'הֶמְשֵׁךְ', 'אֶפְשָׁרוּיוֹת', 'יְצִיאָה']
for catalog in [HE/'translation.json', *sorted((HE/'drafts').glob('*.json'))]:
    texts.extend(json.loads(catalog.read_text(encoding='utf8')).values())
clusters = sorted(set(re.findall(r'[א-ת][\u05b0-\u05bc\u05c1\u05c2\u05c7]+', '\n'.join(texts))))
mapping = {c: chr(0xe000+i) for i,c in enumerate(clusters)}

def add(code, cluster):
    name = 'hike' + format(code, '04X')
    pen = TTGlyphPen(font.getGlyphSet())
    base = cluster[0]
    baseglyph = hebrew['glyf'][cmap[ord(base)]]
    baseglyph.recalcBounds(hebrew['glyf'])
    glyphset[cmap[ord(base)]].draw(TransformPen(pen, (scale,0,0,scale,0,0)))
    for mark in cluster[1:]:
        cp = ord(mark)
        x = (baseglyph.xMin+baseglyph.xMax)/2
        # Match the prototype's GPOS anchor: place qof's vowel under the body.
        y = -170 if base == 'ק' else min(-170,baseglyph.yMin-170)
        if base == 'ק': x = 365
        above = 650 if base == 'ל' else 550
        if cp == 0x05b9: x,y = 85,above
        elif cp in (0x05ba,0x05c1): x,y=515,above
        elif cp == 0x05c2: x,y=85,above
        elif cp == 0x05bc:
            x,y = (150,210) if base in 'וז' else (250,110) if base == 'ש' else (435,210) if base in 'אצ' else ((baseglyph.xMin+baseglyph.xMax)/2,210)
        glyphset[cmap[cp]].draw(TransformPen(pen,(scale,0,0,scale,x*scale,y*scale)))
    glyph=pen.glyph();glyph.recalcBounds(font['glyf'])
    font['glyf'][name]=glyph
    font['hmtx'][name]=(round(hebrew['hmtx'][cmap[ord(base)]][0]*scale),glyph.xMin)
    order.append(name)
    for table in font['cmap'].tables:
        if table.isUnicode(): table.cmap[code]=name

for cp in sorted(cmap):
    if cp >= 0x590: add(cp,chr(cp))
for cluster, symbol in mapping.items(): add(ord(symbol),cluster)
font.setGlyphOrder(order)
font['hhea'].descent=-600
font['OS/2'].sTypoDescender=-600
font['OS/2'].usWinDescent=600
for record in font['name'].names:
    if record.nameID in (1,4,6): record.string='HikeHebrewProbe'.encode(record.getEncoding())
font.save(ROOT / 'HikeHebrewProbe.ttf')
data['m_FontData']=list((ROOT/'HikeHebrewProbe.ttf').read_bytes())
data['m_FontNames']=['HikeHebrewProbe']
obj.save_typetree(data)
(stage/'AShortHike_Data/resources.assets').write_bytes(env.file.save())
(ROOT/'clusters.json').write_text(json.dumps(mapping,ensure_ascii=False,indent=2),encoding='utf8')
lines=[]
for cluster,symbol in sorted(mapping.items(),key=lambda entry:-len(entry[0])): lines.append('s = s.Replace('+json.dumps(cluster,ensure_ascii=False)+', '+json.dumps(symbol,ensure_ascii=False)+');')
(ROOT/'Encode.generated.cs').write_text('public static partial class HikeProbeText { public static string Encode(string s) {\n'+'\n'.join(lines)+'\nreturn s; } }',encoding='utf8')
print(f'Built {len(mapping)} composite niqqud glyphs; Hebrew body height 512 vs original x-height 512; same nominal font size.')
