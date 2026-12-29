"""Install or remove the local Four Last Things Hebrew patch with the game closed."""
import hashlib, json, sys, zipfile
from pathlib import Path

def sha(data):
    return hashlib.sha256(data).hexdigest()

def apply(game, remove=False):
    data=(Path(game)/"Four Last Things_Data").resolve(strict=True)
    dll=data/"Managed/Assembly-CSharp.dll"
    backup=dll.with_suffix(".four-original")
    with zipfile.ZipFile(Path(__file__).with_name("payload.zip")) as z:
        meta=json.loads(z.read("manifest.json"))
        files={}
        for name,digest in meta["files"].items():
            p=data/name
            if p.resolve()!=p or not p.is_relative_to(data) or ".." in p.parts:
                raise ValueError(name)
            raw=z.read(name)
            if sha(raw)!=digest:
                raise ValueError(name)
            files[p]=raw
        original=dll.read_bytes()
        if dll.resolve()!=dll or backup.is_symlink() or sha(original)!=meta["patched" if remove else "stock"]:
            raise ValueError("Unexpected game build or installation state")
        if remove:
            if sha(backup.read_bytes())!=meta["stock"] or any(p.read_bytes()!=v for p,v in files.items()):
                raise ValueError("Modified files detected. Keeping the backup.")
            backup.replace(dll)
            for p in files:
                p.unlink()
            (data/"FourArt").rmdir()
        else:
            import bsdiff4
            patched=bsdiff4.patch(original,z.read("delta"))
            if sha(patched)!=meta["patched"] or backup.exists() or any(p.exists() for p in files):
                raise ValueError("Patch mismatch or existing files")
            created=[]
            art=data/"FourArt"
            art.mkdir()
            temp=dll.with_suffix(".four-temp")
            try:
                for p,v in [(backup,original),*files.items(),(temp,patched)]:
                    with p.open("xb") as f:
                        created.append(p)
                        f.write(v)
                    if p.read_bytes()!=v:
                        raise IOError(str(p))
                temp.replace(dll)
            except BaseException:
                if dll.read_bytes()==original:
                    for p in created:
                        p.unlink()
                    art.rmdir()
                raise
    print("Restored original" if remove else "Installed Hebrew in English slot")

if __name__=="__main__":
    if len(sys.argv)!=3 or sys.argv[1] not in ("install","remove"):
        sys.exit('python install.py install|remove "path to Four Last Things"')
    apply(sys.argv[2],sys.argv[1]=="remove")
