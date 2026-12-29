"""Publish unmodified Unity captures alongside selected standalone art previews."""
from pathlib import Path
import shutil, zipfile, html
dist=Path(__file__).resolve().parents[3]/"dist"
gallery=dist/"Four-Last-Things-Gallery"
gallery.mkdir(exist_ok=True)
stage=dist/"four-stage"
art=stage/"Four Last Things_Data/FourArt"
shots=[
("menu","The angel banner and five carved initials"),
("scene19","Outside the church • Asking to confess"),
("scene24","Market day • The jester"),
("scene22","The tower • Waiting for a sign"),
("scene11","The doctor’s house • A peculiar security system"),
("scene18","The landscape • Hebrew wayfinding signs"),
("ToDoList","The seven sins • The illustrated checklist"),
("subtitle","The riverside • Contest rules"),
("full","The riverside • A thousand hectares"),
("mixed","The riverside • A German title within Hebrew dialogue"),
("icon","The riverside • Right stick prompt"),
]
images=[]
def add(src,title):
    dst=gallery/src.name
    shutil.copyfile(src,dst)
    images.append(dst)
    return f'<figure><a href="{dst.name}"><img loading="lazy" src="{dst.name}" alt="{html.escape(title)}"></a><figcaption>{title}</figcaption></figure>'
page="""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>Four Last Things · Hebrew edition</title>
<style>body{background:#f6efd9;color:#233938;margin:5vw auto;max-width:1080px;padding:0 4vw;font:18px/1.5 Georgia,serif}
h1{font-size:clamp(32px,5vw,68px);margin:0}h2{margin-top:2em}p{max-width:68ch}
figure{margin:2em 0}img{display:block;width:100%;height:auto}figcaption{color:#78502a;margin:.5em 0}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:1.6em}section figure{margin:0}section img{height:250px;object-fit:contain;background:#ded6bd}</style>
<h1 lang=he dir=rtl>אַרְבַּעַת הַדְּבָרִים הָאַחֲרוֹנִים</h1>
<p>Four Last Things · Hebrew edition &nbsp; / &nbsp; Windows · 1280 × 720</p>
<p>Captured in Unity from a staged copy. The test opened scenes directly and triggered sample lines using the player. These views demonstrate the typography and artwork. The dialogue may appear outside its normal story sequence. Open any image at full size.</p>"""
for key,title in shots:
    page+=add(stage/(key+".png"),title)
page+="<h2>Illustrated assets</h2><p>Standalone patch artwork, separate from the game captures.</p><section>"
for key,title in [("sign0000","Contest pennant"),("FLT_dongle","Pause medallion"),("ITM_toDoList2","To-do list"),("Loading","Loading screen"),("cred5","Credits")]:
    page+=add(art/(key+".png"),title)
index=gallery/"index.html"
index.write_text(page+"</section>",encoding="utf8")
with zipfile.ZipFile(gallery.with_suffix(".zip"),"w") as z:
    for p in [index,*images]:
        z.write(p,p.name)
