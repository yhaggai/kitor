"""Convert the release payload into a Kitor lifecycle plan."""
from pathlib import Path
import zipfile,sys,json,hashlib

def build(archive):
    here=Path(__file__).resolve().parent
    changes=[]
    with zipfile.ZipFile(archive) as z:
        meta=json.loads(z.read("manifest.json"))
        for name in ["delta",*meta["files"]]:
            raw=z.read(name)
            digest=hashlib.sha256(raw).hexdigest()
            delta=name=="delta"
            target="Four Last Things_Data/"+("Managed/Assembly-CSharp.dll" if delta else name)
            path="payload/"+("assembly.bsdiff" if delta else name)
            dst=here/path
            if not dst.resolve().is_relative_to((here/"payload").resolve()):
                raise ValueError(path)
            dst.parent.mkdir(parents=True,exist_ok=True)
            dst.write_bytes(raw)
            source=dict(kind="bsdiff" if delta else "copy",path=path,sha256=digest)
            change=dict(path=target,operation="modify" if delta else "create",installed_sha256=meta["patched"] if delta else meta["files"][name],source=source)
            if delta:
                change["original_sha256"]=meta["stock"]
                source["input"]=target
            elif digest!=meta["files"][name]:
                raise ValueError(name)
            changes.append(change)
    plan=dict(scummvm_id="four-last-things",language="he",version="0.1.0",release_revision=1,filename="four-last-things-he-0.1.0-windows.zip",schema_version=1,platforms={"windows":{"files":changes}})
    (here/"patch.windows.candidate.json").write_text(json.dumps(plan,indent=2)+"\n",encoding="utf8")

if __name__=="__main__":
    build(sys.argv[1])
