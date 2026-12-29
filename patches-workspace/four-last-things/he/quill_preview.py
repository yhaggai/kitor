"""Offline font proof. Original fonts are read from local game assets."""
from pathlib import Path
import sys, re
import freetype
import uharfbuzz as hb
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
work = Path(sys.argv[1])
canvas = Image.new("RGB", (1550, 556), "#fbf5e5")
draw = ImageDraw.Draw(canvas)
small = ImageFont.truetype("arial.ttf", 19)
title = ImageFont.truetype("arialbd.ttf", 24)


def line(path, text, x, baseline, size, rtl=False):
    font = hb.Font(hb.Face(path.read_bytes()))
    font.scale = (size * 64, size * 64)
    face = freetype.Face(str(path))
    face.set_pixel_sizes(0, size)
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    if rtl: buf.direction="rtl"
    hb.shape(font, buf)
    if rtl:
        x -= sum(p.x_advance for p in buf.glyph_positions) / 64
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        if not info.codepoint:
            raise ValueError(text)
        face.load_glyph(info.codepoint, freetype.FT_LOAD_RENDER)
        g = face.glyph
        bitmap = g.bitmap
        if bitmap.width:
            mask = Image.frombytes("L", (bitmap.width, bitmap.rows), bytes(bitmap.buffer))
            left = round(x + pos.x_offset / 64) + g.bitmap_left
            top = baseline - round(pos.y_offset / 64) - g.bitmap_top
            canvas.paste("#271e16", (left, top, left+bitmap.width, top+bitmap.rows), mask)
        x += pos.x_advance / 64


draw.text((32, 18), "FOUR LAST THINGS   /   OFFLINE FONT PREVIEW", "#824522", title)
draw.text((32, 65), "Original game fonts", "#453625", title)
draw.text((570, 65), "Earlier Hebrew", "#453625", title)
draw.text((1050, 65), "Kitor Four   /   Quill", "#453625", title)
mapping=dict(row.split("\t") for row in (work/"clusters.tsv").read_text(encoding="utf8").splitlines())
draw.line((540, 65, 540, 475), "#cdbb97")
for i, (num, name, en, he) in enumerate([
    (1614, "Kingthings Petrock", "New Game", "מִשְׂחָק חָדָשׁ"),
    (1634, "Kingthings Petrock Light", "The Pie King", "מֶלֶךְ הַפַּשְׁטִידוֹת"),
    (1614, "Kingthings Petrock", "What are the rules?", "מָה הַכְּלָלִים?"),
    (1609, "Augusta", "Congratulations!", "מַזָּל טוֹב!"),
]):
    y = 175 + 96*i
    draw.text((32,y-66),name+"  /  42 px","#825e43",small)
    draw.text((570,y-66),"42 px","#825e43",small)
    draw.line((32,y,1510,y),"#dbc9ac")
    line(work/f"{num}-sharedassets0.ttf", en, 32,y,42)
    line(root/"fonts/DavidLibre-Bold.ttf",he,990,y,42,True)
    encoded=re.sub(r"[א-ת][\u05b0-\u05c7]+",lambda m:mapping[m[0]],he)
    line(work/"KitorFour.ttf",encoded,1510,y,42,True)
draw.text((32,496),"HarfBuzz + FreeType    /    Shared baselines    /    Italic, bold italic and ornamental initials pending", "#634b36",small)
canvas.save(root/"quill-preview.jpg",quality=95)
