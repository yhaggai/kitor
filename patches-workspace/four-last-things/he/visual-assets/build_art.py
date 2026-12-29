"""Compile logical Hebrew to glyph coverage masks and validate the original Unity streams."""
from pathlib import Path
import csv
import hashlib
import json
import sys
import freetype
import uharfbuzz as hb
from PIL import Image, ImageChops
import UnityPy

ROOT = Path(__file__).resolve().parent
FONT = ROOT.parent / 'fonts/DavidLibre-Bold.ttf'
face = freetype.Face(str(FONT))
font = hb.Font(hb.Face(FONT.read_bytes()))


def run(text, size):
    # Shape at double resolution and retain each glyph offset, including marks.
    face.set_pixel_sizes(0, size*2)
    font.scale = (size*128, size*128)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf)
    width = sum(n.x_advance for n in buf.glyph_positions) // 64
    mask = Image.new('L', (width + 4*size, 6*size))
    x = size*2
    for g, n in zip(buf.glyph_infos, buf.glyph_positions):
        if not g.codepoint:
            raise ValueError(text)
        face.load_glyph(g.codepoint, freetype.FT_LOAD_RENDER)
        ft = face.glyph
        b = ft.bitmap
        if b.width:
            a = round(x + n.x_offset / 64) + ft.bitmap_left
            y = 3*size - round(n.y_offset / 64) - ft.bitmap_top
            box = (a, y, a+b.width, y+b.rows)
            glyph = Image.frombytes('L', (b.width, b.rows), bytes(b.buffer))
            mask.paste(ImageChops.lighter(mask.crop(box), glyph), box)
        x += n.x_advance / 64
    return mask.crop(mask.getbbox())


def emit(scratch, name, text, width, height, size):
    m = run(text, size)
    scale = min(.5, width/m.width, height/m.height)
    dims = tuple(max(1, round(v*scale)) for v in m.size)
    m = m.resize(dims, Image.Resampling.LANCZOS)
    (scratch/(name+'.mask')).write_bytes(
        m.width.to_bytes(4,'little') + m.height.to_bytes(4,'little') + m.tobytes())


def build(data, scratch):
    scratch.mkdir(parents=True, exist_ok=True)
    with (ROOT/'copy.tsv').open(encoding='utf-8-sig') as f:
        copy = {r['key']:r['hebrew'] for r in csv.DictReader(f,delimiter='\t')}
    with (ROOT.parent/'he.tsv').open(encoding='utf-8-sig') as f:
        he = {int(i):s for i,s in csv.reader(f,delimiter='\t',quoting=csv.QUOTE_NONE)}
    def add(name,text,w,h,sz):
        emit(scratch,name,text,w,h,sz)

    add('title',copy['title'],915,114,124)
    add('creditTitle',copy['title'],1250,116,155)
    add('subtitle',copy['subtitle'],1200,54,57)
    add('byline',copy['byline'],880,36,40)
    add('loading',copy['loading'],187,47,63)
    add('medTitle',copy['title'],186,29,25)
    add('medSub',copy['subtitle'],186,14,14)
    for j,word in enumerate(copy['contest'].split(r'\n')):
        add('flag'+str(j),word,105,34,36)
    add('artistTail',copy['artistTail'],432,40,45)
    add('shortTail',copy['artistTail'],385,32,38)
    # Name runs stay in the original Latin letterforms on the source parchment.
    add('backers','לְכָל תּוֹמְכֵי הַמֵּיזָם בְּקִיקְסְטַארְטֶר, וּבִמְיֻחָד לַתּוֹמְכִים הָאֵלֶּה',1200,36,40)
    add('generous','עַל נְדִיבוּת יוֹצֵאת דֹּפֶן וְ/אוֹ עֶזְרָה רַבָּה',890,34,39)
    add('lute','עַל כָּל קִטְעֵי הַמּוּזִיקָה לַלָּאוּטָה שֶׁסִּפֵּק',720,35,38)
    add('studio',copy['visionaire'],1250,38,41)
    add('studioAll',copy['visionaireExtended'],1480,30,35)
    for i in range(5284,5288):
        add('header'+str(i),he[i].replace('<size=0.7>','').replace('</size>',''),1120,
            53 if i==5284 else 30,60 if i==5284 else 36)
    # Retain Latin credit spelling and the printed attribution URL as independent LTR runs.
    add('patrons1','Mark Adams, Camilo Arredondo, Margaret Barbier, Jan Bradtka, David Dew, Thomas Fuchs,',1530,31,34)
    add('patrons2','Lake Kubilius, Anne McKillop, Jack Richardson, Selby Richardson',1400,31,34)
    add('jon','Jon Sayles (www.jsayles.com/familypages/earlymusic.htm)',870,30,32)
    add('todo',he[5170],40,9,11)
    for i in range(5276,5283):
        add('sin'+str(i),he[i],30,6,8)

    records = json.loads((ROOT/'manifest.json').read_text())['textures']
    with (scratch/'textures.tsv').open('w', encoding='utf8') as f:
        for t in records:
            with (data/t['stream']).open('rb') as stream:
                stream.seek(t['offset'])
                raw = stream.read(t['size'])
            if hashlib.sha256(raw).hexdigest()!=t['sha256']:
                raise ValueError('Unexpected original texture '+t['name'])
            if t['role'] in ('blank','keepTransparent','keepCloth','composerNames'):
                continue
            tag = str(t['texturePathId'])
            # Full unmodified source frames in native top-to-bottom RGBA layout.
            if t['format']=='DXT5':
                asset=UnityPy.load(str(data/t['asset'])).file
                raw=asset.objects[int(tag)].read().image.convert('RGBA').tobytes()
            elif t['format']=='RGBA32':
                stride=t['width']*4
                raw=b''.join(raw[i:i+stride] for i in range(len(raw)-stride,-1,-stride))
            else:
                raise ValueError(t['format'])
            if len(raw)!=t['width']*t['height']*4:
                raise ValueError(t['name'])
            key=t['asset'].split('.')[0].replace('sharedassets','')+'-'+tag
            (scratch/(key+'.rgba')).write_bytes(raw)
            print(key,t['name'],t['width'],t['height'],sep='\t',file=f)


if __name__=='__main__':
    build(Path(sys.argv[1]),Path(sys.argv[2]))
