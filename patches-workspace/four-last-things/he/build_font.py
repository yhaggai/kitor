"""Compile directly authored clusters into single glyphs for Unity's text reveal."""
from pathlib import Path
import json, re, sys
from export import catalog_rows
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
import uharfbuzz as hb
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
proof = root / "glyphs"
proof.mkdir(exist_ok=True)
source = root / "fonts/DavidLibre-Bold.ttf"
tt = TTFont(source)
face = hb.Font(hb.Face(source.read_bytes()))
glyphs = tt.getGlyphSet()
text = "\n".join(text for _, _, text in catalog_rows())
text += "עִבְרִית אַרְבַּעַת הַדְּבָרִים הָאַחֲרוֹנִים טוֹעֵן..."
clusters = sorted(set(re.findall(r"[א-ת][\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]+",text)))
mapping = {}
for i, cluster in enumerate(clusters):
    buf = hb.Buffer()
    buf.add_str(cluster)
    buf.guess_segment_properties()
    hb.shape(face, buf)
    pen = TTGlyphPen(None)
    advance = 0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        if not info.codepoint:
            raise ValueError(cluster)
        draw = DecomposingRecordingPen(glyphs)
        glyphs[tt.getGlyphName(info.codepoint)].draw(draw)
        draw.replay(TransformPen(pen,(1,0,0,1,advance+pos.x_offset,pos.y_offset)))
        advance += pos.x_advance
    code = 0xe100 + i
    name = f"uni{code:04X}"
    g = pen.glyph()
    tt["glyf"][name] = g
    g.recalcBounds(tt["glyf"])
    tt["hmtx"][name] = advance, g.xMin
    for table in tt["cmap"].tables:
        if table.isUnicode() and table.format in (4,12):
            if code in table.cmap and table.cmap[code] != name:
                raise ValueError(name)
            table.cmap[code] = name
    mapping[cluster] = chr(code)

from quill import cut
cut(tt, mapping)
from initials.ornament import add_initials
add_initials(tt,mapping)
for record in tt["name"].names:
    if record.nameID in (1,3,4,6,16):
        record.string = ("KitorFour-Bold" if record.nameID == 6 else "Kitor Four").encode(record.getEncoding())
fontfile = out / "KitorFour.ttf"
tt.save(fontfile)
(out / "clusters.tsv").write_text("".join(k+"\t"+v+"\n" for k,v in mapping.items()),encoding="utf8")
built = TTFont(fontfile)
font = ImageFont.truetype(str(fontfile),48)
label = ImageFont.truetype("consola.ttf",10)
items = [(chr(i),chr(i)) for i in range(0x5d0,0x5eb)]+list(mapping.items())
bounds = {}
for index,(original,encoded) in enumerate(items):
    cell = index % 80
    if cell == 0:
        page = Image.new("RGB",(1200,880),"#fffffb")
        d = ImageDraw.Draw(page)
    x,y = cell%10*120,cell//10*110
    left,top,right,bottom = font.getbbox(encoded,anchor="ms")
    bounds[original] = {"code":f"{ord(encoded):04X}","bounds":[left,top,right,bottom]}
    if top < -57 or bottom > 28 or left < -59 or right > 59:
        raise ValueError((original,bounds[original]))
    for guide in [0,font.getbbox("ח",anchor="ms")[1]]:
        d.line((x+3,y+57+guide,x+116,y+57+guide),"#b9dce0")
    d.text((x+60,y+57),encoded,font=font,anchor="ms",fill="#171412")
    if built.getBestCmap().get(ord(encoded)) is None:
        raise ValueError(original)
    d.text((x+60,y+84)," ".join(f"{ord(c):04X}" for c in original),fill="#423937",font=label,anchor="mt")
    d.text((x+60,y+98),f"{ord(encoded):04X}",fill="#885433",font=label,anchor="mt")
    if cell==79 or index==len(items)-1:
        page.save(proof/f"sheet-{index//80}.png")
(proof/"bounds.json").write_text(json.dumps(bounds,ensure_ascii=False,indent=1),encoding="utf8")
print(len(items), "glyphs verified in", fontfile)
