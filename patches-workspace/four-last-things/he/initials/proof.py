"""Build offline proofs from the actual KitorFour.ttf and game TTF files."""
from pathlib import Path
import json, re, sys
from fontTools.ttLib import TTFont
from PIL import Image, ImageFont, ImageDraw
from ornament import INITIALS, ROOT, add_initials

d=Path(sys.argv[1]).resolve()
out=d.parent/"four-initials"
out.mkdir(parents=True,exist_ok=True)
m=dict(l.split("\t") for l in (d/'clusters.tsv').read_text(encoding='utf8').splitlines())
t=TTFont(d/'KitorFour.ttf')
if ord(m[INITIALS[0]])+1024 not in t.getBestCmap():
    add_initials(t,m)
t.save(out/'proof.ttf')
face=TTFont(out/'proof.ttf')
size=42
he=ImageFont.truetype(str(out/'proof.ttf'),size)
cap=ImageFont.truetype(str(out/'proof.ttf'),50)
oldcap=ImageFont.truetype(str(out/'previous.ttf'),65)
oldhe=ImageFont.truetype(str(out/'previous.ttf'),42)
ad=ImageFont.truetype(str(d/'40-resources.ttf'),84)
en=ImageFont.truetype(str(d/'1614-sharedassets0.ttf'),size)
head=ImageFont.truetype("arialbd.ttf",22)
note=ImageFont.truetype("arial.ttf",17)
ivory="#fcf4e0"
dark="#183537"
rust="#845131"
im=Image.new("RGB",(1420,725),ivory)
draw=ImageDraw.Draw(im)
draw.text((28,22),"FOUR LAST THINGS    /    OFFLINE TYPE PROOF",rust,head)
for x,label in zip([28,510,964],["Antoine Drop Caps + Petrock","Previous Hebrew","Kitor Four   /   carved initials"]):
    draw.text((x,70),label,dark,head)
rows=[s.split("\t")[1] for s in (ROOT.parent/"he.tsv").read_text(encoding="utf-8-sig").splitlines() if '<font="AD">' in s or s.startswith('4605\t')]
eng=[r["english"] for r in json.loads((ROOT.parent/'source.json').read_text(encoding='utf8')) if r["id"] in [5259,5260,5261,5262,5263,4605]]
rows.sort(key=lambda s:'AD' not in s)
eng.sort(key=lambda s:'AD' not in s)
assert len(rows)==len(eng)==6
for i,(original,translation) in enumerate(zip(eng,rows)):
    y=173+i*88
    draw.line((28,y,1390,y),"#d2c6ac")
    original=re.sub('<[^>]+>','',original)
    s=re.sub('[א-ת][\u05b0-\u05c7]+',lambda a:m[a[0]],re.sub('<[^>]+>','',translation))
    x=28
    if i<5:
        draw.text((x,y),original[0],dark,ad,anchor="ls")
        x+=ad.getlength(original[0])
        original=original[1:]
    draw.text((x,y),original,dark,en,anchor="ls")
    for x,delta in [(904,0),(1390,1024)]:
        rest=s
        if i<5:
            letter=chr(ord(s[0])+delta)
            initial=cap if delta else oldcap
            draw.text((x,y),letter,dark,initial,anchor="rs")
            x-=initial.getlength(letter)
            rest=s[1:]
        draw.text((x,y),rest[::-1],dark,he if delta else oldhe,anchor="rs")
draw.text((28,655),"Body 42 px   /   English initials 84 px   /   Hebrew initials 65 px (155%) to 50 px (120%)   /   HarfBuzz precomposed Hebrew",rust,note)
draw.text((28,684),"Menu and dialogue   /   Shared baselines   /   Light, italic and bold italic variants pending",rust,note)
im.save(ROOT/'comparison.jpg',quality=96)
im=Image.new("RGB",(1100,300),ivory)
draw=ImageDraw.Draw(im)
font=ImageFont.truetype(str(out/'proof.ttf'),154)
bounds={}
for i,cluster in enumerate(INITIALS):
    x=110+220*i
    c=chr(ord(m[cluster])+1024)
    assert ord(c) in face.getBestCmap()
    b=font.getbbox(c,anchor='ms')
    assert -108<=b[0] and b[2]<=108 and b[1]>=-148 and b[3]<68
    bounds[cluster]={'code':hex(ord(c)),'bounds':b}
    for guide in (0,font.getbbox("ח",anchor="ms")[1]):
        draw.line((x-108,148+guide,x+108,148+guide),"#7eb7bf")
    draw.text((x,148),c,dark,font,anchor="ms")
    draw.text((x,224)," ".join(f"U+{ord(ch):04X}" for ch in cluster),rust,note,anchor="mt")
    draw.text((x,254),f"U+{ord(c):04X}",rust,note,anchor="mt")
im.save(ROOT/'initials.png')
(ROOT/'bounds.json').write_text(json.dumps(bounds,ensure_ascii=False,indent=2),encoding='utf8')
