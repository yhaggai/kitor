import io, json, re
from pathlib import Path
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.qu2cuPen import Qu2CuPen
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
stage = root/'stage'
source = root.parents[1]/'day-of-the-tentacle-remastered/he/prototype/fonts/NotoSansHebrew.ttf'
body = 'אבגדהוזחטיכלמנסעפצקרשתךםןףץ'
digits = re.compile(r'[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]*')
samples = [('New Adventure','הַרְפַּתְקָה חֲדָשָׁה'),("What's the Baron up to?",'מָה הַבָּרוֹן זוֹמֵם?'),('Go Nelly!', 'לְכִי, נֶלִי!'),('Continue','הֶמְשֵׁךְ')]
faces = {115:'Vinque',116:'OpenDyslexic',117:'Fell Roman',118:'Fell Roman CFF',10497:'Risque',10498:'Cartoonist Bold Italic',10499:'Komika Display',10500:'Komika Title',10501:'Chunkfive',10502:'Goodfish',10503:'Fell Italic',10504:'Fell Italic CFF'}

def mapping():
    text = (stage/'Dialogues4.tsv').read_text(encoding='utf8') + ''.join(h for _,h in samples)
    from commentary import translations
    text += ' '.join(translations(False).values())
    text += (root/'static.tsv').read_text(encoding='utf8')
    clusters = sorted(set(digits.findall(text)) | set(body+'־״׳'))
    return {s:chr(0xe000+i) for i,s in enumerate(clusters)}

def face(weight):
    f=instantiateVariableFont(TTFont(source),{'wght':weight,'wdth':100})
    buf=io.BytesIO()
    f.save(buf)
    return f.getGlyphSet(), hb.Font(hb.Face(buf.getvalue())), f

def build(data,idx,table,cache):
    font=TTFont(io.BytesIO(data))
    weight=700 if idx in (10501,10500,10499,10498) else 550
    if weight not in cache: cache[weight]=face(weight)
    glyphs,shaper,base=cache[weight]
    scale=font['head'].unitsPerEm/1000
    italic=idx in (10503,10504,10498)
    tt='glyf' in font
    if not tt:
        top=font['CFF '].cff.topDictIndex[0]
        cs=top.CharStrings
    supplement = {s:s for s in '¡°' if ord(s) not in font.getBestCmap()}
    for sub in font['cmap'].tables:
        if sub.isUnicode() and sub.format in (4,12) and 32 in sub.cmap:
            sub.cmap.setdefault(160,sub.cmap[32])
    for s,c in {**table,**supplement}.items():
        buf=hb.Buffer()
        buf.add_str(s)
        buf.guess_segment_properties()
        hb.shape(shaper,buf)
        assert all(g.codepoint for g in buf.glyph_infos),s
        width=round(scale*sum(p.x_advance for p in buf.glyph_positions))
        pen=TTGlyphPen(None) if tt else T2CharStringPen(width-top.Private.nominalWidthX,None)
        bounds=BoundsPen(glyphs)
        x=0
        for g,p in zip(buf.glyph_infos,buf.glyph_positions):
            glyph=glyphs[base.getGlyphName(g.codepoint)]
            shear=.17 if italic else 0
            matrix=(scale,0,shear*scale,scale,(x+p.x_offset+shear*p.y_offset)*scale,p.y_offset*scale)
            from fontTools.pens.recordingPen import DecomposingRecordingPen
            rec=DecomposingRecordingPen(glyphs)
            glyph.draw(rec)
            rec.replay(TransformPen(pen if tt else Qu2CuPen(pen,1,all_cubic=True),matrix))
            rec.replay(TransformPen(bounds,matrix))
            x+=p.x_advance
        name='heb%04X'%ord(c)
        if tt: font['glyf'][name]=pen.glyph()
        else:
            cs.charStrings[name]=len(cs.charStringsIndex)
            cs.charStringsIndex.append(pen.getCharString(top.Private,top.GlobalSubrs))
            top.charset.append(name)
        font['hmtx'][name]=(width,round(bounds.bounds[0]))
        for sub in font['cmap'].tables:
            if sub.isUnicode() and sub.format in (4,12): sub.cmap[ord(c)]=name
    if not tt: font.setGlyphOrder(top.charset)
    font['maxp'].numGlyphs=len(font.getGlyphOrder())
    buf=io.BytesIO()
    font.save(buf)
    buf.seek(0)
    assert set(map(ord,table.values()))<=set(TTFont(buf).getBestCmap())
    return buf.getvalue()

def preview(table):
    im=Image.new('RGB',(1100,110+len(faces)*80),'white')
    draw=ImageDraw.Draw(im)
    label=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',16)
    draw.text((12,12),'Offline comparison    /    32 px                       Original                                                     Hebrew (Noto Sans Hebrew)',font=label,fill='black')
    for n,(idx,name) in enumerate(faces.items()):
        y=100+n*80
        original=ImageFont.truetype(str(stage/f'{idx}.orig'),32)
        built=ImageFont.truetype(str(stage/f'{idx}.ttf'),32)
        draw.line((200,y,1090,y),fill='#c2d3de')
        draw.text((10,y-15),name,font=label,fill='black')
        en,he=samples[n%4]
        visual=digits.sub(lambda m:table[m[0]],he)[::-1]
        draw.text((205,y),en,font=original,anchor='ls',fill='black')
        draw.text((1080,y),visual,font=built,anchor='rs',fill='black')
    draw.text((12,1020),'Hebrew italic and bold italic faces pending. Slanted prototypes shown for layout only.',font=label,fill='black')
    im.save(root/'preview.jpg',quality=95)

if __name__=='__main__':
    table=mapping()
    cache={}
    (stage/'clusters.json').write_text(json.dumps(table,ensure_ascii=False),encoding='utf8')
    for idx in faces:
        print(idx,flush=True)
        (stage/f'{idx}.ttf').write_bytes(build((stage/f'{idx}.orig').read_bytes(),idx,table,cache))
    preview(table)
