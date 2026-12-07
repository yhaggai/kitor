"""Render installed-font glyphs and authored clusters; never generate niqqud."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'font-audit'
OUT.mkdir(exist_ok=True)
font = TTFont(ROOT / 'HikeHebrewProbe.ttf')
cmap = font.getBestCmap()
upem = font['head'].unitsPerEm
size = 112
face = ImageFont.truetype(str(ROOT / 'HikeHebrewProbe.ttf'), size)
mapping = json.loads((ROOT / 'clusters.json').read_text(encoding='utf8'))
records = []

def sheet(entries, name, columns=8):
    rows = (len(entries) + columns - 1) // columns
    im = Image.new('RGB', (columns * 170, 90 + rows * 150), '#fff1f1')
    draw = ImageDraw.Draw(im)
    draw.text((20, 12), 'OFFLINE FONT AUDIT - regular bitmap outlines, 112 px/em', fill='black')
    draw.text((20, 32), 'Blue: baseline | Grey: body top | Code labels: logical Unicode order', fill='black')
    draw.text((20, 52), 'Actual precomposed glyphs used by runtime; other styles / Unity atlas unverified', fill='black')
    for i, (text, symbol) in enumerate(entries):
        x, y = (i % columns)*170, 90 + (i // columns)*150
        baseline = y + 88
        draw.line((x+5, baseline, x+165, baseline), fill='#548bc0')
        draw.line((x+5, baseline-56, x+165, baseline-56), fill='#bbbbbb')
        draw.text((x+47, baseline), symbol, font=face, anchor='ls', fill='#842a48')
        codes = ' '.join('%04X' % ord(c) for c in text)
        draw.text((x+7, y+122), codes, fill='black')
        glyph = font['glyf'][cmap[ord(symbol)]]
        glyph.recalcBounds(font['glyf'])
        records.append(dict(text=text, symbol=symbol, bounds=[glyph.xMin,glyph.yMin,glyph.xMax,glyph.yMax]))
    im.save(OUT / (name+'.jpg'), quality=95)

sheet([(chr(cp),chr(cp)) for cp in range(0x5d0,0x5eb)], 'alphabet', 9)
entries=list(mapping.items())
for start in range(0,len(entries),112):
    sheet(entries[start:start+112], 'niqqud-%02d' % (start//112+1))
issues=[]
for record in records[:27]:
    cp=ord(record['text'])
    expected_bottom = -200 if cp in (0x5da,0x5df,0x5e3,0x5e5,0x5e7) else 300 if cp==0x5d9 else 0
    expected_top = 600 if cp==0x5dc else 500
    actual=record['bounds']
    if abs(actual[1]-expected_bottom*upem/1000)>1 or abs(actual[3]-expected_top*upem/1000)>1:
        issues.append(record)
(OUT/'metrics.json').write_text(json.dumps(dict(units_per_em=upem,baseline_issues=issues,glyphs=records),ensure_ascii=False,indent=2),encoding='utf8')
print('Rendered',len(records),'glyphs;',len(issues),'unexpected alphabet bounds;',OUT)
