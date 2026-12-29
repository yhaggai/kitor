"""Exercise the extracted distribution against a disposable game tree."""
import csv, io, subprocess, tempfile, sys, zipfile
from pathlib import Path

dist=Path(__file__).resolve().parents[4]/"dist"
dll=Path("Four Last Things_Data/Managed/Assembly-CSharp.dll")
stock=(Path(sys.argv[1])/dll).read_bytes()
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    with zipfile.ZipFile(dist/"Four-Last-Things-HE.zip") as z:
        z.extractall(root)
    game=root/"game"
    (game/dll).parent.mkdir(parents=True)
    (game/dll).write_bytes(stock)
    def run(action,ok=True):
        p=subprocess.run([sys.executable,root/"install.py",action,game],capture_output=True)
        assert (p.returncode==0)==ok,p.stderr
    run("install")
    run("install",False)
    data=game/dll.parent.parent
    for p in data.rglob("*"):
        if p.is_file() and p.suffix!=".four-original":
            assert p.read_bytes()==(dist/"four-stage"/p.relative_to(game)).read_bytes()
    rows=list(csv.reader(io.StringIO((data/"FourHebrew.csv").read_text(encoding="utf8"))))
    assert len(set(k for k,v in rows[1:]))==2098 and len(rows)==2099
    assert len(list((data/"FourArt").glob("*.png")))==21
    run("remove")
    assert (game/dll).read_bytes()==stock
    assert [p for p in game.rglob("*") if p.is_file()]==[game/dll]
    print("ZIP installation, duplicate refusal, payload, 2098 IDs and clean rollback verified")
