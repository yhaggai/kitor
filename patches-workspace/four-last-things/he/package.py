from pathlib import Path
import bsdiff4, json, shutil, sys, zipfile
from install import sha

here=Path(__file__).resolve().parent
dist=here.parents[2]/"dist"
out=dist/"four-he"
if (out/"mode").read_text().strip()!="release":
    sys.exit("Run stage.ps1 without -Probe")
stage=dist/"four-stage/Four Last Things_Data"
pkg=dist/"Four-Last-Things-HE"
pkg.mkdir(exist_ok=True)
dll="Managed/Assembly-CSharp.dll"
stock=(Path(sys.argv[1])/"Four Last Things_Data"/dll).read_bytes()
patched=(stage/dll).read_bytes()
if sha(stock)!="71281181f296593ac9a45b6dce4919a84e3e7ab031fb79588f5d0214ddf1f557" or b"FourPreview" in (stage/"Managed/FourHebrew.dll").read_bytes():
    sys.exit("Invalid source or probe present")
files=["FourHebrew.csv","KitorFour.ttf","DavidLibre-OFL.txt","Managed/FourHebrew.dll"]
files+=sorted(p.relative_to(stage).as_posix() for p in (stage/"FourArt").glob("*.png"))
assert len(files)==25
meta=dict(stock=sha(stock),patched=sha(patched),files={})
with zipfile.ZipFile(pkg/"payload.zip","w",zipfile.ZIP_DEFLATED) as z:
    z.writestr("delta",bsdiff4.diff(stock,patched))
    for name in files:
        content=(stage/name).read_bytes()
        meta["files"][name]=sha(content)
        z.writestr(name,content)
    z.writestr("manifest.json",json.dumps(meta,indent=2))
for name in ("install.py","README.md"):
    shutil.copy(here/name,pkg)
with zipfile.ZipFile(pkg.with_suffix(".zip"),"w",zipfile.ZIP_DEFLATED) as z:
    for name in ("install.py","README.md","payload.zip"):
        z.write(pkg/name,name)
